import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getDemoDniList, lookupDemoDni } from '@/lib/demo-dni';
import { getServerSecret } from '@/lib/server-env';
import { validateDocumentByType } from '@/lib/validators';
import { isValidIsoDate } from '@/lib/peru-dates';
import { findGuestOverlap } from '@/lib/availability';

function toTitleCaseEs(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

interface ApisPeruDniResponse {
  success?: boolean;
  dni?: string;
  nombres?: string;
  apellidoPaterno?: string;
  apellidoMaterno?: string;
  fechaNacimiento?: string;
  fecha_nacimiento?: string;
  message?: string;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const rawDocNumber = (searchParams.get('dni') || searchParams.get('docNumber') || '').trim();
  const docType = (searchParams.get('docType') || 'DNI').trim().toUpperCase();
  const checkIn = (searchParams.get('checkIn') || '').trim();
  const checkOut = (searchParams.get('checkOut') || '').trim();
  const forceDemo = searchParams.get('source') === 'demo';
  const token = getServerSecret('RENIEC_API_TOKEN');

  if (!rawDocNumber) {
    return NextResponse.json({
      records: getDemoDniList(),
      liveReniecEnabled: Boolean(token),
    });
  }

  const clean = rawDocNumber.toUpperCase();
  const docErr = validateDocumentByType(docType, clean);
  if (docErr) {
    return NextResponse.json({ error: docErr }, { status: 400 });
  }

  // Verificar proactivamente si este huésped ya tiene una reserva en cruce en las fechas elegidas
  const overlapWarning =
    isValidIsoDate(checkIn) && isValidIsoDate(checkOut) && checkOut > checkIn
      ? await findGuestOverlap({
          guests: [{ docType, docNumber: clean }],
          checkIn,
          checkOut,
        })
      : null;

  // 1. Si se pide explícitamente demo o coincide con los 3 DNIs del padrón QA (+18 / menor 17 años)
  const demoRecord = docType === 'DNI' ? lookupDemoDni(clean) : undefined;
  if (forceDemo && demoRecord) {
    return NextResponse.json({
      source: 'DEMO',
      overlapConflict: overlapWarning,
      record: {
        ...demoRecord,
        docType: 'DNI',
        docNumber: demoRecord.dni,
        birthDateProvided: true,
      },
    });
  }

  // 2. PRIMERO consultar nuestra base de datos local (tabla Customer) para NO volver a consumir API RENIEC
  try {
    const cached = await prisma.customer.findUnique({
      where: {
        docType_docNumber: { docType, docNumber: clean },
      },
    });

    if (cached) {
      return NextResponse.json({
        source: 'DB_CACHE',
        overlapConflict: overlapWarning,
        record: {
          dni: cached.docNumber,
          docType: cached.docType,
          docNumber: cached.docNumber,
          firstName: cached.firstName,
          lastName: cached.lastName,
          birthDate: cached.birthDate,
          nationality: cached.nationality || 'Perú',
          email: cached.email || null,
          phone: cached.phone || null,
          birthDateProvided: Boolean(cached.birthDate),
        },
      });
    }
  } catch (err) {
    console.error('Customer DB cache lookup error:', err);
  }

  // 3. Si es DNI y no existe aún en BD local, consultar RENIEC vía APIsPeru UNA SOLA VEZ y guardarlo en Customer
  if (docType === 'DNI' && token && !forceDemo) {
    try {
      const apiUrl = `https://dniruc.apisperu.com/api/v1/dni/${encodeURIComponent(clean)}?token=${encodeURIComponent(token)}`;
      const upstream = await fetch(apiUrl, {
        headers: { Accept: 'application/json' },
      });

      if (upstream.ok) {
        const data = (await upstream.json()) as ApisPeruDniResponse;
        if (data && data.success !== false && data.nombres) {
          const firstName = toTitleCaseEs(data.nombres);
          const lastName = toTitleCaseEs(
            `${data.apellidoPaterno || ''} ${data.apellidoMaterno || ''}`
          );
          const rawBirth = data.fechaNacimiento || data.fecha_nacimiento || '';
          const birthDate = isValidIsoDate(rawBirth) ? rawBirth : null;

          // Guardar inmediatamente en BD local para no volver a consultar RENIEC en el futuro
          try {
            await prisma.customer.upsert({
              where: { docType_docNumber: { docType: 'DNI', docNumber: clean } },
              create: {
                docType: 'DNI',
                docNumber: clean,
                firstName,
                lastName,
                birthDate,
                nationality: 'Perú',
                source: 'RENIEC',
              },
              update: {
                firstName,
                lastName,
                ...(birthDate ? { birthDate } : {}),
              },
            });
          } catch (cacheErr) {
            console.error('Customer DB cache save error:', cacheErr);
          }

          return NextResponse.json({
            source: 'RENIEC_LIVE',
            overlapConflict: overlapWarning,
            record: {
              dni: clean,
              docType: 'DNI',
              docNumber: clean,
              firstName,
              lastName,
              birthDate,
              nationality: 'Perú',
              email: null,
              phone: null,
              birthDateProvided: Boolean(birthDate),
            },
          });
        }
      }
    } catch (err) {
      console.error('RENIEC API lookup error:', err);
    }
  }

  // 4. Respaldo al padrón demo (3 DNIs simulados incluyendo menor de 17 años y 364 días)
  if (demoRecord) {
    return NextResponse.json({
      source: 'DEMO',
      overlapConflict: overlapWarning,
      record: {
        ...demoRecord,
        docType: 'DNI',
        docNumber: demoRecord.dni,
        birthDateProvided: true,
      },
    });
  }

  return NextResponse.json(
    {
      error:
        docType === 'DNI' && token
          ? `No se encontraron datos en la base local ni en RENIEC para el DNI ${clean}. Verifique los 8 dígitos o ingrese sus datos manualmente.`
          : `No se encontró un cliente previo registrado con ${docType} ${clean}. Ingresa tus datos para registrarlo automáticamente.`,
    },
    { status: 404 }
  );
}
