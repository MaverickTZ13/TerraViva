import { prisma } from '@/lib/prisma';
import { getFlowPaymentStatus } from '@/lib/flow';
import { getTodayLima } from '@/lib/peru-dates';
import { round2 } from '@/lib/pricing';

export type FlowSyncResult =
  | {
      ok: true;
      code: string;
      flowStatus: 'paid' | 'pending' | 'failed';
      flowOrder: number;
      amountPaidPen: number;
    }
  | {
      ok: false;
      code?: string;
      error: string;
    };

/**
 * Verifica un token directamente contra Flow (/payment/getStatus) y sincroniza
 * idempotentemente el estado de la reserva en la base de datos.
 */
export async function syncReservationWithFlowToken(token: string): Promise<FlowSyncResult> {
  const statusRes = await getFlowPaymentStatus(token);
  if (!statusRes.ok) {
    return { ok: false, error: statusRes.error };
  }

  const code = statusRes.commerceOrder;
  if (!code) {
    return { ok: false, error: 'La orden de Flow no contiene código de reserva.' };
  }

  const reservation = await prisma.reservation.findUnique({
    where: { code },
    include: { room: true },
  });

  if (!reservation) {
    return { ok: false, code, error: `No se encontró la reserva ${code}.` };
  }

  const mediaSuffix = statusRes.paymentMethodLabel
    ? ` (${statusRes.paymentMethodLabel})`
    : '';

  // Estado 2 = Pagada en Flow
  if (statusRes.status === 2) {
    const paidPen = round2(statusRes.amount > 0 ? statusRes.amount : 1);
    const pendingBalancePen = round2(Math.max(0, reservation.totalAmountPen - paidPen));

    if (reservation.status === 'PENDING_PAYMENT' || reservation.status === 'CANCELLED') {
      await prisma.reservation.update({
        where: { id: reservation.id },
        data: {
          status: 'CONFIRMED',
          amountPaidPen: paidPen,
          pendingBalancePen,
          paymentReference: `FLOW-PAGADO-#${statusRes.flowOrder}${mediaSuffix}`,
          cancelledAt: null,
        },
      });

      const todayLima = getTodayLima();
      if (reservation.checkIn === todayLima && reservation.room.status === 'AVAILABLE') {
        await prisma.room.update({
          where: { id: reservation.roomId },
          data: { status: 'RESERVED' },
        });
      }
    }

    return {
      ok: true,
      code: reservation.code,
      flowStatus: 'paid',
      flowOrder: statusRes.flowOrder,
      amountPaidPen: paidPen,
    };
  }

  // Estado 3 = Rechazada, 4 = Anulada
  if (statusRes.status === 3 || statusRes.status === 4) {
    if (reservation.status === 'PENDING_PAYMENT') {
      const tag = statusRes.status === 3 ? 'FLOW-RECHAZADO' : 'FLOW-ANULADO';
      await prisma.reservation.update({
        where: { id: reservation.id },
        data: {
          status: 'CANCELLED',
          cancelledAt: new Date(),
          paymentReference: `${tag}-#${statusRes.flowOrder}`,
        },
      });
    }

    return {
      ok: true,
      code: reservation.code,
      flowStatus: 'failed',
      flowOrder: statusRes.flowOrder,
      amountPaidPen: 0,
    };
  }

  // Estado 1 = Pendiente de pago
  return {
    ok: true,
    code: reservation.code,
    flowStatus: 'pending',
    flowOrder: statusRes.flowOrder,
    amountPaidPen: 0,
  };
}
