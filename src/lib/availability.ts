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
