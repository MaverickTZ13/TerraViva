import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { addBusinessDays, getTodayLima } from '@/lib/peru-dates';
import {
  validateDocumentByType,
  validateMeaningfulText,
  validatePersonName,
} from '@/lib/validators';
import { getStaffSession } from '@/lib/auth';

export async function GET() {
  const session = await getStaffSession();
  if (!session) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
  }

  const complaints = await prisma.complaint.findMany({
    orderBy: { createdAt: 'desc' },
  });
  return NextResponse.json({ complaints });
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Record<string, unknown>;

    const type = body.type === 'QUEJA' ? 'QUEJA' : body.type === 'RECLAMO' ? 'RECLAMO' : '';
    if (!type) {
      return NextResponse.json(
        { error: 'Debe seleccionar explícitamente si registra un RECLAMO o una QUEJA.' },
        { status: 400 }
      );
    }

    const locationNameInput = String(body.locationName || '').trim();
    const fullName = String(body.fullName || '').trim();
    const docType = String(body.docType || 'DNI').trim().toUpperCase();
    const docNumber = String(body.docNumber || '').trim();
    const email = String(body.email || '').trim();
    const phone = String(body.phone || '').trim();
    const address = String(body.address || '').trim();
    const detail = String(body.detail || '').trim();
    const reqText = String(body.request || '').trim();
    const reservationCode = String(body.reservationCode || '').trim().toUpperCase();

    if (!reservationCode) {
      return NextResponse.json(
        {
          error:
            'El código de reserva es obligatorio para registrar una hoja en el Libro de Reclamaciones (ej. TV-8401).',
        },
        { status: 400 }
      );
    }

    const reservation = await prisma.reservation.findUnique({
      where: { code: reservationCode },
      include: {
        room: { include: { location: true } },
      },
    });

    if (!reservation) {
      return NextResponse.json(
        {
          error: `No se encontró ninguna reserva con el código "${reservationCode}". Verifica tu código de confirmación antes de registrar tu hoja de reclamación.`,
        },
        { status: 404 }
      );
    }

    const locationName = reservation.room.location.name || locationNameInput || 'Tierra Viva Trujillo';

    const fullNameErr = validatePersonName(
      fullName,
      'Nombres y Apellidos del Consumidor',
      { requireTwoWords: true }
    );
    if (fullNameErr) {
      return NextResponse.json({ error: fullNameErr }, { status: 400 });
    }
    const docErr = validateDocumentByType(docType, docNumber);
    if (docErr) {
      return NextResponse.json({ error: docErr }, { status: 400 });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Ingrese un correo electrónico válido.' }, { status: 400 });
    }
    if (!/^\d{7,15}$/.test(phone)) {
      return NextResponse.json(
        { error: 'El teléfono de contacto debe contener únicamente números (entre 7 y 15 dígitos).' },
        { status: 400 }
      );
    }
    const addressErr = validateMeaningfulText(address, 'El domicilio', {
      minChars: 8,
      minWords: 2,
    });
    if (addressErr) {
      return NextResponse.json({ error: addressErr }, { status: 400 });
    }
    const detailErr = validateMeaningfulText(detail, `El detalle del ${type.toLowerCase()}`, {
      minChars: 20,
      minWords: 3,
    });
    if (detailErr) {
      return NextResponse.json({ error: detailErr }, { status: 400 });
    }
    const reqErr = validateMeaningfulText(reqText, 'El pedido concreto del consumidor', {
      minChars: 10,
      minWords: 2,
    });
    if (reqErr) {
      return NextResponse.json({ error: reqErr }, { status: 400 });
    }

    const todayLima = getTodayLima();
    const year = todayLima.slice(0, 4);
    const prefix = `LR-${year}-`;

    const existing = await prisma.complaint.findMany({
      where: { code: { startsWith: prefix } },
      select: { code: true },
    });

    let maxSeq = 0;
    for (const row of existing) {
      const parsed = Number.parseInt(row.code.slice(prefix.length), 10);
      if (Number.isFinite(parsed) && parsed > maxSeq) {
        maxSeq = parsed;
      }
    }

    const nextSeq = String(maxSeq + 1).padStart(4, '0');
    const code = `${prefix}${nextSeq}`;
    const deadlineDate = addBusinessDays(todayLima, 15); // Ley N.° 31435: 15 días hábiles improrrogables

    const complaint = await prisma.complaint.create({
      data: {
        code,
        type,
        locationName,
        reservationCode,
        fullName,
        docType,
        docNumber,
        email,
        phone,
        address,
        detail,
        request: reqText,
        status: 'PENDIENTE',
        filedDate: todayLima,
        deadlineDate,
      },
    });

    return NextResponse.json({ complaint }, { status: 201 });
  } catch (error) {
    console.error('POST /api/complaints error:', error);
    return NextResponse.json(
      { error: 'Error al registrar en el Libro de Reclamaciones.' },
      { status: 500 }
    );
  }
}
