import { NextRequest, NextResponse } from 'next/server';
import { getDemoDniList, lookupDemoDni } from '@/lib/demo-dni';
import { getServerSecret } from '@/lib/server-env';
import { validateDni } from '@/lib/validators';
import { isValidIsoDate } from '@/lib/peru-dates';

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
  const dni = searchParams.get('dni');
  const forceDemo = searchParams.get('source') === 'demo';
  const token = getServerSecret('RENIEC_API_TOKEN');

  if (!dni) {
    return NextResponse.json({
      records: getDemoDniList(),
      liveReniecEnabled: Boolean(token),
    });
  }

  const clean = dni.trim();
  if (!validateDni(clean)) {
    return NextResponse.json(
      { error: 'El DNI debe contener exactamente 8 dígitos numéricos.' },
      { status: 400 }
    );
  }

  // 1. Si hay token real configurado (y no se pidió explícitamente demo), consultar RENIEC vía APIsPeru
  if (token && !forceDemo) {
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

          return NextResponse.json({
            source: 'RENIEC_LIVE',
            record: {
              dni: clean,
              firstName,
              lastName,
              birthDate,
              nationality: 'Perú',
              birthDateProvided: Boolean(birthDate),
            },
          });
        }
      }
    } catch (err) {
      console.error('RENIEC API lookup error:', err);
    }
  }

  // 2. Respaldo al padrón demo (3 DNIs simulados incluyendo menor de 17 años y 364 días)
  const demoRecord = lookupDemoDni(clean);
  if (demoRecord) {
    return NextResponse.json({
      source: 'DEMO',
      record: {
        ...demoRecord,
        birthDateProvided: true,
      },
    });
  }

  return NextResponse.json(
    {
      error: token
        ? `No se encontraron datos en RENIEC para el DNI ${clean}. Verifique los 8 dígitos o ingrese sus datos manualmente.`
        : 'DNI no encontrado en el padrón demo. Use 45821930, 71234568 (mayores) o 78901234 (menor de 17 años).',
    },
    { status: 404 }
  );
}
