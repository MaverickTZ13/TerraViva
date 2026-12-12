import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  findGuestOverlap,
  generateNextVoucherNumber,
  hasRoomOverlap,
} from '@/lib/availability';
import { calculateReservationPricing, round2 } from '@/lib/pricing';
import {
  evaluateTaxRegime,
  SUNAT_BOLETA_ID_THRESHOLD_PEN,
  validateDocumentByType,
  validateStayDates,
  type TaxStatus,
} from '@/lib/validators';
import { getTodayLima } from '@/lib/peru-dates';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const cleanCode = code.trim().toUpperCase();

    const reservation = await prisma.reservation.findUnique({
      where: { code: cleanCode },
      include: {
        room: { include: { location: true } },
        guests: { orderBy: { isHolder: 'desc' } },
      },
    });

    if (!reservation) {
      return NextResponse.json({ error: 'Reserva no encontrada.' }, { status: 404 });
    }

    return NextResponse.json({ reservation });
  } catch (error) {
    console.error('GET /api/reservations/[code] error:', error);
    return NextResponse.json({ error: 'Error al obtener la reserva.' }, { status: 500 });
  }
}

/**
 * Modificación de fechas desde "Mi Reserva" con re-validación completa en backend:
 * fechas no pasadas, checkOut > checkIn, anti-overbooking, capacidad y regla de 60 días D.L. 919.
 */
export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const cleanCode = code.trim().toUpperCase();
    const body = (await request.json()) as Record<string, unknown>;

    const lastName = String(body.lastName || '').trim().toLowerCase();
    const newCheckIn = String(body.checkIn || '').trim();
    const newCheckOut = String(body.checkOut || '').trim();

    const reservation = await prisma.reservation.findUnique({
      where: { code: cleanCode },
      include: {
        room: { include: { location: true } },
        guests: true,
      },
    });

    if (!reservation) {
      return NextResponse.json({ error: 'Reserva no encontrada.' }, { status: 404 });
    }

    const storedLast = reservation.holderLastName.trim().toLowerCase();
    if (!lastName || (!storedLast.includes(lastName) && !lastName.includes(storedLast))) {
      return NextResponse.json(
        { error: 'El apellido del titular no coincide con la reserva.' },
        { status: 403 }
      );
    }

    if (reservation.status !== 'CONFIRMED') {
      return NextResponse.json(
        {
          error:
            'Solo se pueden modificar fechas de reservas en estado CONFIRMADA (antes del Check-in).',
        },
        { status: 400 }
      );
    }

    const todayLima = getTodayLima();
    if (todayLima >= reservation.checkOut) {
      return NextResponse.json(
        {
          error:
            'La fecha de estadía de esta reserva ya venció y no puede modificarse en línea. Contacte a Recepción.',
        },
        { status: 400 }
      );
    }

    if (newCheckIn === reservation.checkIn && newCheckOut === reservation.checkOut) {
      return NextResponse.json(
        { error: 'Las nuevas fechas ingresadas son iguales a las actuales de tu reserva.' },
        { status: 400 }
      );
    }

    const dateVal = validateStayDates(newCheckIn, newCheckOut, todayLima);
    if (!dateVal.valid) {
      return NextResponse.json({ error: dateVal.error }, { status: 400 });
    }

    // Revalidar capacidad
    if (reservation.adultsCount > reservation.room.maxCapacity) {
      return NextResponse.json(
        { error: 'La cantidad de huéspedes excede la capacidad de la habitación.' },
        { status: 400 }
      );
    }

    // Revalidar disponibilidad sin overbooking (excluyendo la propia reserva)
    const overlap = await hasRoomOverlap({
      roomId: reservation.roomId,
      checkIn: newCheckIn,
      checkOut: newCheckOut,
      excludeReservationId: reservation.id,
    });
    if (overlap) {
      return NextResponse.json(
        {
          error:
            'No hay disponibilidad para esta habitación en las nuevas fechas seleccionadas (conflicto de ocupación).',
        },
        { status: 409 }
      );
    }

    // Revalidar que ningún huésped de esta reserva tenga cruce con OTRA reserva activa en las nuevas fechas
    const guestConflict = await findGuestOverlap({
      guests: reservation.guests.map((g) => ({
        docType: g.docType,
        docNumber: g.docNumber,
        fullName: `${g.firstName} ${g.lastName}`,
      })),
      holderEmail: reservation.holderEmail,
      checkIn: newCheckIn,
      checkOut: newCheckOut,
      excludeReservationId: reservation.id,
    });
    if (guestConflict) {
      return NextResponse.json(
        { error: guestConflict.message },
        { status: 409 }
      );
    }

    // Precalcular total para validar regla SUNAT S/ 700 en Boleta Simple
    const residentPreview = calculateReservationPricing({
      pricePerNightPen: reservation.room.basePricePen,
      nights: dateVal.nights,
      igvExempt: false,
      addonAirportTransfer: reservation.addonAirportTransfer,
      addonLateCheckout: reservation.addonLateCheckout,
      promoCode: reservation.promoCode,
    });

    const suppliedDocType = String(body.docType || reservation.holderDocType || 'DNI')
      .trim()
      .toUpperCase();
    const suppliedDocNumber = String(body.docNumber ?? reservation.holderDocNumber ?? '').trim();

    let nextBoletaMode = reservation.boletaMode || 'CON_DOCUMENTO';
    if (
      reservation.taxStatus === 'RESIDENT' &&
      reservation.voucherType === 'BOLETA' &&
      nextBoletaMode === 'SIMPLE' &&
      residentPreview.totalAmountPen > SUNAT_BOLETA_ID_THRESHOLD_PEN
    ) {
      const docErr = validateDocumentByType(suppliedDocType, suppliedDocNumber);
      if (docErr) {
        return NextResponse.json(
          {
            error: `El nuevo total (S/ ${residentPreview.totalAmountPen.toFixed(2)}) supera los S/ ${SUNAT_BOLETA_ID_THRESHOLD_PEN.toFixed(2)}. Por normativa SUNAT debe ingresar un DNI, CE o Pasaporte válido para emitir Boleta con Documento.`,
            requiresDocument: true,
          },
          { status: 400 }
        );
      }
      nextBoletaMode = 'CON_DOCUMENTO';
    }

    // Revalidar regla de 60 días D.L. N.° 919 si es turista extranjero
    const taxEval = evaluateTaxRegime({
      taxStatus: reservation.taxStatus as TaxStatus,
      requestedVoucherType: reservation.voucherType,
      requestedBoletaMode: nextBoletaMode,
      totalAmountPen: residentPreview.totalAmountPen,
      ruc: reservation.ruc ?? undefined,
      businessName: reservation.businessName ?? undefined,
      fiscalAddress: reservation.fiscalAddress ?? undefined,
      nationality: reservation.holderNationality,
      docType: suppliedDocType,
      docNumber: suppliedDocNumber,
      notEnteredPeruYet: reservation.notEnteredPeruYet,
      peruEntryDate: reservation.peruEntryDate ?? undefined,
      tamCode: reservation.tamCode ?? undefined,
      checkIn: newCheckIn,
      checkOut: newCheckOut,
      todayLima,
    });

    if (!taxEval.valid) {
      return NextResponse.json({ error: taxEval.error }, { status: 400 });
    }

    // Si previamente fue re-liquidada, mantener IGV 18%
    const effectiveIgvExempt =
      reservation.taxExemptionStatus === 'RELIQUIDATED_IGV18'
        ? false
        : taxEval.igvExempt;

    const pricing = calculateReservationPricing({
      pricePerNightPen: reservation.room.basePricePen,
      nights: dateVal.nights,
      igvExempt: effectiveIgvExempt,
      addonAirportTransfer: reservation.addonAirportTransfer,
      addonLateCheckout: reservation.addonLateCheckout,
      promoCode: reservation.promoCode,
    });

    const newPendingBalance = round2(
      Math.max(0, pricing.totalAmountPen - reservation.amountPaidPen)
    );

    const newVoucherType = effectiveIgvExempt
      ? 'FACTURA_EXPORTACION'
      : reservation.voucherType === 'FACTURA'
        ? 'FACTURA'
        : 'BOLETA';

    const newVoucherNumber =
      newVoucherType !== reservation.voucherType || !reservation.voucherNumber
        ? await generateNextVoucherNumber(newVoucherType)
        : reservation.voucherNumber;

    const updated = await prisma.reservation.update({
      where: { id: reservation.id },
      data: {
        checkIn: newCheckIn,
        checkOut: newCheckOut,
        nights: dateVal.nights,
        daysInPeru: taxEval.daysInPeru,
        igvExempt: effectiveIgvExempt,
        taxExemptionStatus:
          reservation.taxExemptionStatus === 'RELIQUIDATED_IGV18'
            ? 'RELIQUIDATED_IGV18'
            : taxEval.taxExemptionStatus,
        voucherType: newVoucherType,
        voucherNumber: newVoucherNumber,
        boletaMode: newVoucherType === 'BOLETA' ? nextBoletaMode : 'CON_DOCUMENTO',
        holderDocType: suppliedDocType,
        holderDocNumber: suppliedDocNumber,
        lodgingGrossPen: pricing.lodgingGrossPen,
        discountAmountPen: pricing.discountAmountPen,
        lodgingSubtotalPen: pricing.lodgingSubtotalPen,
        lodgingIgvPen: pricing.lodgingIgvPen,
        addonsSubtotalPen: pricing.addonsSubtotalPen,
        addonsIgvPen: pricing.addonsIgvPen,
        totalSubtotalPen: pricing.totalSubtotalPen,
        totalIgvPen: pricing.totalIgvPen,
        totalAmountPen: pricing.totalAmountPen,
        pendingBalancePen: newPendingBalance,
      },
      include: {
        room: { include: { location: true } },
        guests: { orderBy: { isHolder: 'desc' } },
      },
    });

    // Sincronizar documento en registro de huésped titular si se agregó al superar S/ 700
    if (suppliedDocNumber && suppliedDocNumber !== reservation.holderDocNumber) {
      const holderGuest = reservation.guests.find((g) => g.isHolder);
      if (holderGuest) {
        await prisma.guest.update({
          where: { id: holderGuest.id },
          data: { docType: suppliedDocType, docNumber: suppliedDocNumber },
        });
      }
    }

    // Sincronizar estado operativo de habitación si cambia respecto al día de hoy
    if (reservation.checkIn === todayLima && newCheckIn !== todayLima && reservation.room.status === 'RESERVED') {
      await prisma.room.update({
        where: { id: reservation.roomId },
        data: { status: 'AVAILABLE' },
      });
    } else if (newCheckIn === todayLima && reservation.room.status === 'AVAILABLE') {
      await prisma.room.update({
        where: { id: reservation.roomId },
        data: { status: 'RESERVED' },
      });
    }

    return NextResponse.json({
      reservation: updated,
      message: 'Fechas actualizadas correctamente.',
      taxWarning: taxEval.warningMessage ?? null,
    });
  } catch (error) {
    console.error('PATCH /api/reservations/[code] error:', error);
    return NextResponse.json(
      { error: 'Error al modificar la reserva.' },
      { status: 500 }
    );
  }
}

/**
 * Cancelación desde "Mi Reserva".
 */
export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const cleanCode = code.trim().toUpperCase();
    const { searchParams } = new URL(request.url);
    const lastName = (searchParams.get('lastName') || '').trim().toLowerCase();
    const acknowledgeNoRefund = searchParams.get('acknowledgeNoRefund') === 'true';

    if (!acknowledgeNoRefund) {
      return NextResponse.json(
        {
          error:
            'Debe confirmar expresamente que comprende la Política de Tarifa No Reembolsable (sin devolución del importe abonado — Ley N.° 29571) antes de cancelar la reserva.',
        },
        { status: 400 }
      );
    }

    const reservation = await prisma.reservation.findUnique({
      where: { code: cleanCode },
      include: { room: true },
    });

    if (!reservation) {
      return NextResponse.json({ error: 'Reserva no encontrada.' }, { status: 404 });
    }

    const storedLast = reservation.holderLastName.trim().toLowerCase();
    if (!lastName || (!storedLast.includes(lastName) && !lastName.includes(storedLast))) {
      return NextResponse.json(
        { error: 'El apellido del titular no coincide con la reserva.' },
        { status: 403 }
      );
    }

    if (reservation.status !== 'CONFIRMED') {
      return NextResponse.json(
        {
          error:
            'Solo se pueden cancelar reservas en estado CONFIRMADA.',
        },
        { status: 400 }
      );
    }

    const todayLima = getTodayLima();
    if (todayLima >= reservation.checkOut) {
      return NextResponse.json(
        {
          error:
            'La fecha de estadía de esta reserva ya venció y no puede cancelarse en línea. Contacte a Recepción.',
        },
        { status: 400 }
      );
    }

    const cancelAuditNote = `Cancelada voluntariamente por el titular en Mi Reserva el ${todayLima}. Política de Tarifa No Reembolsable aceptada al reservar: sin devolución del importe abonado (Ley N.° 29571 — INDECOPI).`;

    const updated = await prisma.reservation.update({
      where: { id: reservation.id },
      data: {
        status: 'CANCELLED',
        cancelledAt: new Date(),
        reliquidationNote: reservation.reliquidationNote
          ? `${reservation.reliquidationNote} | ${cancelAuditNote}`
          : cancelAuditNote,
      },
      include: {
        room: { include: { location: true } },
        guests: { orderBy: { isHolder: 'desc' } },
      },
    });

    const anotherActiveStay = await prisma.reservation.findFirst({
      where: {
        roomId: reservation.roomId,
        id: { not: reservation.id },
        status: 'CHECKED_IN',
      },
      select: { id: true },
    });

    if (!anotherActiveStay) {
      await prisma.room.update({
        where: { id: reservation.roomId },
        data: { status: 'AVAILABLE' },
      });
    }

    return NextResponse.json({
      reservation: updated,
      refundPolicy: 'NON_REFUNDABLE',
      refundAmountPen: 0,
      message:
        'Tu reserva ha sido cancelada correctamente y la habitación quedó liberada. Conforme a la Tarifa No Reembolsable aceptada al reservar (Ley N.° 29571), no procede devolución del monto abonado.',
    });
  } catch (error) {
    console.error('DELETE /api/reservations/[code] error:', error);
    return NextResponse.json(
      { error: 'Error al cancelar la reserva.' },
      { status: 500 }
    );
  }
}
