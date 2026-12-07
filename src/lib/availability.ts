import { prisma } from '@/lib/prisma';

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
