import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getStaffSession, isAdminSession } from '@/lib/auth';
import { calculateReservationPricing, round2 } from '@/lib/pricing';
import {
  daysBetween,
  evaluateCheckInWindow,
  getLimaNowParts,
  isValidIsoDate,
} from '@/lib/peru-dates';
import { generateNextVoucherNumber } from '@/lib/availability';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getStaffSession();
  if (!session) {
    return NextResponse.json({ error: 'Acceso no autorizado.' }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const body = (await request.json()) as Record<string, unknown>;
    const action = String(body.action || '').toUpperCase();

    const reservation = await prisma.reservation.findUnique({
      where: { id },
      include: { room: { include: { location: true } }, guests: true },
    });

    if (!reservation) {
      return NextResponse.json({ error: 'Reserva no encontrada.' }, { status: 404 });
    }

    // Aislamiento RBAC por sede: un recepcionista solo puede operar reservas de su propia sede
    if (!isAdminSession(session) && reservation.room.locationId !== session.locationId) {
      return NextResponse.json(
        {
          error:
            'Acceso denegado: esta reserva pertenece a otra sede. Solo el Administrador General o la recepción de esa sede pueden operarla.',
        },
        { status: 403 }
      );
    }

    const limaNow = getLimaNowParts();
    const todayLima = limaNow.dateStr;

    // 1. CHECK-IN con bloqueos estrictos de fecha/hora Lima (15:00 h), estado de habitación, ESNNA +18 y D.L. N.° 919 TAM
    if (action === 'CHECK_IN') {
      if (reservation.status !== 'CONFIRMED') {
        return NextResponse.json(
          { error: 'Solo se puede realizar Check-in a reservas en estado CONFIRMADA.' },
          { status: 400 }
        );
      }

      // 1A. Validación estricta de fecha y hora oficial de ingreso (15:00 h America/Lima)
      const windowCheck = evaluateCheckInWindow(
        reservation.checkIn,
        reservation.checkOut,
        limaNow
      );
      if (!windowCheck.allowed) {
        return NextResponse.json({ error: windowCheck.reason }, { status: 400 });
      }

      // 1B. Validación operativa de la habitación (no permitir ingreso si sigue Ocupada o En Limpieza)
      if (reservation.room.status === 'OCCUPIED' || reservation.room.status === 'CLEANING') {
        const roomLabel =
          reservation.room.status === 'OCCUPIED' ? 'Ocupada' : 'En Limpieza';
        return NextResponse.json(
          {
            error: `Check-in BLOQUEADO: la habitación #${reservation.room.roomNumber} se encuentra actualmente "${roomLabel}". Libere o marque la habitación como Disponible antes de dar ingreso.`,
          },
          { status: 400 }
        );
      }

      // 1C. Bloqueo obligatorio ESNNA / +18
      if (body.idVerifiedAllAdults !== true) {
        return NextResponse.json(
          {
            error:
              'Check-in BLOQUEADO: Debe confirmar el checklist obligatorio "Documento de identidad físico verificado para todos los huéspedes (todos mayores de 18 años)".',
          },
          { status: 400 }
        );
      }

      let finalTamCode = reservation.tamCode;
      let finalPeruEntryDate = reservation.peruEntryDate;
      let finalDaysInPeru = reservation.daysInPeru;
      let finalTaxExemptionStatus = reservation.taxExemptionStatus;
      let tamVerified = reservation.tamVerified;

      // 1D. Bloqueo obligatorio D.L. N.° 919 (si tiene exoneración de IGV 0%)
      if (reservation.igvExempt) {
        if (body.tamVerified !== true) {
          return NextResponse.json(
            {
              error:
                'Check-in BLOQUEADO (D.L. N.° 919): Para confirmar Check-in con IGV 0% debe verificar físicamente el Pasaporte y el código TAM (<= 60 días), o bien "Re-liquidar con IGV 18%".',
            },
            { status: 400 }
          );
        }

        const entryDate = String(body.peruEntryDate || reservation.peruEntryDate || '').trim();
        const tamCode = String(body.tamCode || reservation.tamCode || '').trim().toUpperCase();

        if (!isValidIsoDate(entryDate)) {
          return NextResponse.json(
            {
              error:
                'Debe registrar la Fecha de ingreso al Perú que figura en el sello de Migraciones / TAM.',
            },
            { status: 400 }
          );
        }

        if (entryDate > reservation.checkIn || entryDate > todayLima) {
          return NextResponse.json(
            {
              error:
                'La fecha de ingreso al Perú no puede ser posterior al Check-in ni una fecha futura.',
            },
            { status: 400 }
          );
        }

        if (!tamCode || tamCode.length < 4) {
          return NextResponse.json(
            { error: 'Debe ingresar el Código TAM verificado físicamente.' },
            { status: 400 }
          );
        }

        const days = daysBetween(entryDate, reservation.checkOut);
        if (days > 60) {
          return NextResponse.json(
            {
              error: `El huésped acumulará ${days} días calendario en el Perú (supera el límite de 60 días de SUNAT / D.L. N.° 919). No procede IGV 0%: utilice el botón "Re-liquidar con IGV 18%".`,
            },
            { status: 400 }
          );
        }

        finalPeruEntryDate = entryDate;
        finalTamCode = tamCode;
        finalDaysInPeru = days;
        finalTaxExemptionStatus = 'VERIFIED_EXEMPT';
        tamVerified = true;
      }

      const updated = await prisma.reservation.update({
        where: { id: reservation.id },
        data: {
          status: 'CHECKED_IN',
          idVerifiedAllAdults: true,
          idVerifiedAt: new Date(),
          tamVerified,
          tamVerifiedAt: tamVerified ? new Date() : null,
          peruEntryDate: finalPeruEntryDate,
          tamCode: finalTamCode,
          daysInPeru: finalDaysInPeru,
          taxExemptionStatus: finalTaxExemptionStatus,
          checkedInAt: new Date(),
        },
        include: { room: { include: { location: true } }, guests: true },
      });

      await prisma.room.update({
        where: { id: reservation.roomId },
        data: { status: 'OCCUPIED' },
      });

      return NextResponse.json({
        reservation: updated,
        message: 'Check-in confirmado y verificación documental registrada.',
      });
    }

    // 2. REGISTRAR COBRO DE SALDO PENDIENTE EN RECEPCIÓN (Flow S/ 1.00 o Re-liquidación IGV)
    if (action === 'SETTLE_BALANCE') {
      if (reservation.status !== 'CONFIRMED' && reservation.status !== 'CHECKED_IN') {
        return NextResponse.json(
          { error: 'Solo se puede cobrar saldo en reservas CONFIRMADAS o en estadía (CHECKED_IN).' },
          { status: 400 }
        );
      }

      if (reservation.pendingBalancePen <= 0.009) {
        return NextResponse.json(
          { error: 'Esta reserva no tiene saldo pendiente por cobrar.' },
          { status: 400 }
        );
      }

      const collectedAmount = round2(reservation.pendingBalancePen);
      const updatedRef = reservation.paymentReference.includes('SALDO COBRADO')
        ? reservation.paymentReference
        : `${reservation.paymentReference} + SALDO COBRADO RECEPCIÓN`;

      const updated = await prisma.reservation.update({
        where: { id: reservation.id },
        data: {
          amountPaidPen: round2(reservation.totalAmountPen),
          pendingBalancePen: 0,
          paymentReference: updatedRef,
        },
        include: { room: { include: { location: true } }, guests: true },
      });

      return NextResponse.json({
        reservation: updated,
        message: `Cobro en Recepción registrado por S/ ${collectedAmount.toFixed(2)}. Saldo pendiente: S/ 0.00.`,
      });
    }

    // 3. RE-LIQUIDAR CON IGV 18% (cuando turista no acredita TAM o supera 60 días)
    if (action === 'RELIQUIDATE_IGV18') {
      if (!reservation.igvExempt) {
        return NextResponse.json(
          { error: 'Esta reserva ya tiene el 18% de IGV aplicado.' },
          { status: 400 }
        );
      }

      if (reservation.status === 'CANCELLED' || reservation.status === 'CHECKED_OUT') {
        return NextResponse.json(
          { error: 'No se puede re-liquidar una reserva cancelada o finalizada.' },
          { status: 400 }
        );
      }

      const reason =
        String(body.reason || '').trim() ||
        'Huésped no acreditó TAM vigente o excede 60 días de permanencia en Perú (D.L. N.° 919).';

      const recalculated = calculateReservationPricing({
        pricePerNightPen: reservation.pricePerNightPen,
        nights: reservation.nights,
        igvExempt: false,
        addonAirportTransfer: reservation.addonAirportTransfer,
        addonLateCheckout: reservation.addonLateCheckout,
        promoCode: reservation.promoCode,
      });

      const pendingBalancePen = round2(
        Math.max(0, recalculated.totalAmountPen - reservation.amountPaidPen)
      );

      const nextBoletaNumber = await generateNextVoucherNumber('BOLETA');

      const updated = await prisma.reservation.update({
        where: { id: reservation.id },
        data: {
          igvExempt: false,
          taxExemptionStatus: 'RELIQUIDATED_IGV18',
          voucherType: 'BOLETA',
          voucherNumber: nextBoletaNumber,
          lodgingIgvPen: recalculated.lodgingIgvPen,
          addonsIgvPen: recalculated.addonsIgvPen,
          totalSubtotalPen: recalculated.totalSubtotalPen,
          totalIgvPen: recalculated.totalIgvPen,
          totalAmountPen: recalculated.totalAmountPen,
          pendingBalancePen,
          reliquidatedAt: new Date(),
          reliquidationNote: reason,
        },
        include: { room: { include: { location: true } }, guests: true },
      });

      return NextResponse.json({
        reservation: updated,
        message: `Reserva re-liquidada con 18% IGV (${nextBoletaNumber}). Saldo pendiente generado: S/ ${pendingBalancePen.toFixed(2)}.`,
      });
    }

    // 4. CHECK-OUT (requiere saldo pendiente en S/ 0.00)
    if (action === 'CHECK_OUT') {
      if (reservation.status !== 'CHECKED_IN') {
        return NextResponse.json(
          { error: 'Solo se puede hacer Check-out a reservas en estado CHECKED_IN.' },
          { status: 400 }
        );
      }

      if (reservation.pendingBalancePen > 0.009) {
        return NextResponse.json(
          {
            error: `Check-out BLOQUEADO: existe un saldo pendiente de S/ ${reservation.pendingBalancePen.toFixed(2)}. Registre primero el cobro del saldo en Recepción.`,
          },
          { status: 400 }
        );
      }

      const updated = await prisma.reservation.update({
        where: { id: reservation.id },
        data: {
          status: 'CHECKED_OUT',
          checkedOutAt: new Date(),
        },
        include: { room: { include: { location: true } }, guests: true },
      });

      await prisma.room.update({
        where: { id: reservation.roomId },
        data: { status: 'CLEANING' },
      });

      return NextResponse.json({
        reservation: updated,
        message: 'Check-out registrado. La habitación pasó a estado En Limpieza.',
      });
    }

    // 5. CANCELAR (sin alterar habitaciones de otras reservas del día)
    if (action === 'CANCEL') {
      if (reservation.status === 'CANCELLED' || reservation.status === 'CHECKED_OUT') {
        return NextResponse.json(
          { error: 'Esta reserva ya no puede ser cancelada.' },
          { status: 400 }
        );
      }

      const wasCheckedIn = reservation.status === 'CHECKED_IN';

      const updated = await prisma.reservation.update({
        where: { id: reservation.id },
        data: {
          status: 'CANCELLED',
          cancelledAt: new Date(),
        },
        include: { room: { include: { location: true } }, guests: true },
      });

      if (wasCheckedIn && reservation.room.status === 'OCCUPIED') {
        await prisma.room.update({
          where: { id: reservation.roomId },
          data: { status: 'CLEANING' },
        });
      } else if (
        reservation.checkIn === todayLima &&
        reservation.room.status === 'RESERVED'
      ) {
        const anotherToday = await prisma.reservation.findFirst({
          where: {
            roomId: reservation.roomId,
            id: { not: reservation.id },
            status: 'CONFIRMED',
            checkIn: todayLima,
          },
          select: { id: true },
        });
        if (!anotherToday) {
          await prisma.room.update({
            where: { id: reservation.roomId },
            data: { status: 'AVAILABLE' },
          });
        }
      }

      return NextResponse.json({
        reservation: updated,
        message: 'Reserva cancelada desde Recepción.',
      });
    }

    return NextResponse.json({ error: 'Acción no reconocida.' }, { status: 400 });
  } catch (error) {
    console.error('POST /api/reception/reservations/[id]/action error:', error);
    return NextResponse.json(
      { error: 'Error al ejecutar la acción sobre la reserva.' },
      { status: 500 }
    );
  }
}
