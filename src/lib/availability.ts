import { prisma } from '@/lib/prisma';
import { formatDatePE } from '@/lib/peru-dates';

/**
 * Dos rangos de fechas [checkInA, checkOutA) y [checkInB, checkOutB) se solapan si y solo si:
 * checkInA < checkOutB && checkOutA > checkInB
 * (El huésped que hace check-out el mismo día que otro hace check-in NO genera conflicto).
 */
export async function hasRoomOverlap(params: {
  roomId: string;
  checkIn: string;
  checkOut: string;
  excludeReservationId?: string;
}): Promise<boolean> {
  const overlapping = await prisma.reservation.findFirst({
    where: {
      roomId: params.roomId,
      status: { in: ['CONFIRMED', 'CHECKED_IN'] },
      ...(params.excludeReservationId
        ? { id: { not: params.excludeReservationId } }
        : {}),
      AND: [
        { checkIn: { lt: params.checkOut } },
        { checkOut: { gt: params.checkIn } },
      ],
    },
    select: { id: true, code: true },
  });

  return Boolean(overlapping);
}

export interface GuestOverlapConflict {
  guestName: string;
  docType: string;
  docNumber: string;
  reservationCode: string;
  roomNumber: string;
  roomName: string;
  checkIn: string;
  checkOut: string;
  message: string;
}

/**
 * Verifica si algún huésped (titular o acompañante) ya cuenta con otra reserva activa
 * (CONFIRMED o CHECKED_IN) cuyas fechas se cruzan con [checkIn, checkOut).
 * Impide que una misma persona registre o figure en dos habitaciones simultáneamente.
 */
export async function findGuestOverlap(params: {
  guests: Array<{ docType: string; docNumber: string; fullName?: string }>;
  holderEmail?: string;
  checkIn: string;
  checkOut: string;
  excludeReservationId?: string;
}): Promise<GuestOverlapConflict | null> {
  const docMap = new Map<string, { docType: string; docNumber: string; fullName?: string }>();
  for (const g of params.guests) {
    const cleanNum = (g.docNumber || '').trim().toUpperCase();
    const cleanType = (g.docType || 'DNI').trim().toUpperCase();
    if (!cleanNum || cleanNum === 'PENDIENTE_CHECKIN') continue;
    docMap.set(`${cleanType}:${cleanNum}`, {
      docType: cleanType,
      docNumber: cleanNum,
      fullName: g.fullName,
    });
  }

  const normalizedEmail = (params.holderEmail || '').trim().toLowerCase();
  if (docMap.size === 0 && !normalizedEmail) {
    return null;
  }

  const overlappingReservations = await prisma.reservation.findMany({
    where: {
      status: { in: ['CONFIRMED', 'CHECKED_IN'] },
      ...(params.excludeReservationId
        ? { id: { not: params.excludeReservationId } }
        : {}),
      AND: [
        { checkIn: { lt: params.checkOut } },
        { checkOut: { gt: params.checkIn } },
      ],
    },
    include: {
      room: { select: { roomNumber: true, name: true } },
      guests: {
        select: {
          firstName: true,
          lastName: true,
          docType: true,
          docNumber: true,
        },
      },
    },
  });

  for (const res of overlappingReservations) {
    // 1. Revisar coincidencia por documento en todos los ocupantes registrados (titular + acompañantes)
    for (const g of res.guests) {
      const gNum = (g.docNumber || '').trim().toUpperCase();
      const gType = (g.docType || 'DNI').trim().toUpperCase();
      if (!gNum || gNum === 'PENDIENTE_CHECKIN') continue;
      const key = `${gType}:${gNum}`;
      if (docMap.has(key)) {
        const guestName = `${g.firstName} ${g.lastName}`.trim();
        return {
          guestName,
          docType: gType,
          docNumber: gNum,
          reservationCode: res.code,
          roomNumber: res.room.roomNumber,
          roomName: res.room.name,
          checkIn: res.checkIn,
          checkOut: res.checkOut,
          message: `Reserva bloqueada por cruce de fechas: el huésped ${guestName} (${gType} ${gNum}) ya cuenta con la reserva activa ${res.code} (Hab. #${res.room.roomNumber}) del ${formatDatePE(res.checkIn)} al ${formatDatePE(res.checkOut)}. Un mismo huésped no puede reservar otra habitación en fechas superpuestas.`,
        };
      }
    }

    // 2. Revisar documento directo del titular (respaldo)
    const hNum = (res.holderDocNumber || '').trim().toUpperCase();
    const hType = (res.holderDocType || 'DNI').trim().toUpperCase();
    if (hNum && docMap.has(`${hType}:${hNum}`)) {
      const guestName = `${res.holderFirstName} ${res.holderLastName}`.trim();
      return {
        guestName,
        docType: hType,
        docNumber: hNum,
        reservationCode: res.code,
        roomNumber: res.room.roomNumber,
        roomName: res.room.name,
        checkIn: res.checkIn,
        checkOut: res.checkOut,
        message: `Reserva bloqueada por cruce de fechas: el titular ${guestName} (${hType} ${hNum}) ya cuenta con la reserva activa ${res.code} (Hab. #${res.room.roomNumber}) del ${formatDatePE(res.checkIn)} al ${formatDatePE(res.checkOut)}.`,
      };
    }

    // 3. Si es Boleta Simple sin documento, impedir doble reserva cruzada por el mismo correo
    if (
      docMap.size === 0 &&
      normalizedEmail &&
      res.holderEmail.trim().toLowerCase() === normalizedEmail
    ) {
      const guestName = `${res.holderFirstName} ${res.holderLastName}`.trim();
      return {
        guestName,
        docType: 'EMAIL',
        docNumber: normalizedEmail,
        reservationCode: res.code,
        roomNumber: res.room.roomNumber,
        roomName: res.room.name,
        checkIn: res.checkIn,
        checkOut: res.checkOut,
        message: `Reserva bloqueada por cruce de fechas: el correo ${normalizedEmail} ya registra la reserva activa ${res.code} (Hab. #${res.room.roomNumber}) del ${formatDatePE(res.checkIn)} al ${formatDatePE(res.checkOut)}.`,
      };
    }
  }

  return null;
}

/**
 * Genera un código único de reserva estilo TV-8492 verificando que no exista en BD.
 */
export async function generateReservationCode(): Promise<string> {
  for (let attempt = 0; attempt < 20; attempt++) {
    const num = Math.floor(1000 + Math.random() * 9000);
    const code = `TV-${num}`;
    const existing = await prisma.reservation.findUnique({
      where: { code },
      select: { id: true },
    });
    if (!existing) return code;
  }
  return `TV-${Date.now().toString().slice(-6)}`;
}

/**
 * Devuelve la serie SUNAT oficial según tipo de comprobante.
 */
export function getVoucherSeries(voucherType: string): 'B001' | 'F001' | 'FE01' {
  if (voucherType === 'FACTURA_EXPORTACION') return 'FE01';
  if (voucherType === 'FACTURA') return 'F001';
  return 'B001';
}

/**
 * Genera el siguiente número correlativo SUNAT ascendente por serie (8 dígitos):
 * - Boleta: B001-00000001, B001-00000002, B001-00000003...
 * - Factura: F001-00000001, F001-00000002...
 * - Factura de Exportación (D.L. 919): FE01-00000001, FE01-00000002...
 */
export async function generateNextVoucherNumber(voucherType: string): Promise<string> {
  const series = getVoucherSeries(voucherType);
  const prefix = `${series}-`;

  const existing = await prisma.reservation.findMany({
    where: {
      voucherNumber: { startsWith: prefix },
    },
    select: { voucherNumber: true },
  });

  let maxNum = 0;
  for (const row of existing) {
    if (!row.voucherNumber) continue;
    const raw = row.voucherNumber.slice(prefix.length);
    const parsed = Number.parseInt(raw, 10);
    if (Number.isFinite(parsed) && parsed > maxNum) {
      maxNum = parsed;
    }
  }

  return `${prefix}${String(maxNum + 1).padStart(8, '0')}`;
}
