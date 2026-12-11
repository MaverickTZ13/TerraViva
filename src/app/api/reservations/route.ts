import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  evaluateTaxRegime,
  validateAdultBirthDate,
  validateDocumentByType,
  validateStayDates,
  type DocType,
  type TaxStatus,
} from '@/lib/validators';
import { calculateReservationPricing } from '@/lib/pricing';
import {
  findGuestOverlap,
  generateNextVoucherNumber,
  generateReservationCode,
  hasRoomOverlap,
} from '@/lib/availability';
import { getTodayLima } from '@/lib/peru-dates';
import {
  createFlowPayment,
  getFlowConfig,
  resolvePublicOrigin,
} from '@/lib/flow';

interface CompanionPayload {
  firstName?: string;
  lastName?: string;
  docType?: string;
  docNumber?: string;
  nationality?: string;
  birthDate?: string;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Record<string, any>;
    const todayLima = getTodayLima();

    // 1. Validar aceptación obligatoria de términos y protección de datos (Ley N.° 29733)
    if (body.acceptedTermsAndPrivacy !== true) {
      return NextResponse.json(
        {
          error:
            'Debe aceptar obligatoriamente los Términos y Condiciones (Política Solo Adultos +18 y Sin Mascotas) y la Política de Protección de Datos Personales (Ley N.° 29733).',
        },
        { status: 400 }
      );
    }

    // 2. Validar habitación y existencia en BD
    const roomId = typeof body.roomId === 'string' ? body.roomId.trim() : '';
    if (!roomId) {
      return NextResponse.json({ error: 'Debe seleccionar una habitación.' }, { status: 400 });
    }

    const room = await prisma.room.findUnique({
      where: { id: roomId },
      include: { location: true },
    });

    if (!room) {
      return NextResponse.json({ error: 'La habitación seleccionada no existe.' }, { status: 404 });
    }

    // 3. Validar cantidad de huéspedes adultos (+18) y capacidad máxima
    const adultsCount = Number(body.adultsCount);
    if (!Number.isInteger(adultsCount) || adultsCount < 1) {
      return NextResponse.json(
        { error: 'Debe indicar al menos 1 huésped adulto (+18). No se admiten menores de edad.' },
        { status: 400 }
      );
    }

    if (adultsCount > room.maxCapacity) {
      return NextResponse.json(
        {
          error: `La habitación "${room.name}" soporta máximo ${room.maxCapacity} adulto(s). Solicitó ${adultsCount}.`,
        },
        { status: 400 }
      );
    }

    // 4. Validar fechas en America/Lima
    const checkIn = typeof body.checkIn === 'string' ? body.checkIn.trim() : '';
    const checkOut = typeof body.checkOut === 'string' ? body.checkOut.trim() : '';
    const dateVal = validateStayDates(checkIn, checkOut, todayLima);
    if (!dateVal.valid) {
      return NextResponse.json({ error: dateVal.error }, { status: 400 });
    }

    // 5. Validar datos básicos del titular
    const holderFirstName = String(body.holderFirstName || '').trim();
    const holderLastName = String(body.holderLastName || '').trim();
    const holderEmail = String(body.holderEmail || '').trim();
    const holderPhone = String(body.holderPhone || '').trim();
    const holderBirthDate = String(body.holderBirthDate || '').trim();
    const holderDocType = String(body.holderDocType || 'DNI').trim().toUpperCase() as DocType;
    const holderDocNumber = String(body.holderDocNumber || '').trim();
    const holderNationality = String(body.holderNationality || 'Perú').trim();

    if (holderFirstName.length < 2 || holderLastName.length < 2) {
      return NextResponse.json(
        { error: 'Los nombres y apellidos del titular son obligatorios.' },
        { status: 400 }
      );
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(holderEmail)) {
      return NextResponse.json(
        { error: 'Debe ingresar un correo electrónico válido para el titular.' },
        { status: 400 }
      );
    }
    if (holderPhone.length < 7) {
      return NextResponse.json(
        { error: 'Debe ingresar un teléfono de contacto válido.' },
        { status: 400 }
      );
    }

    // 6. Validación ESTRICTA +18 del titular (Ley N.° 30802 / ESNNA)
    const holderAgeCheck = validateAdultBirthDate(
      holderBirthDate,
      `el titular (${holderFirstName} ${holderLastName})`,
      todayLima
    );
    if (!holderAgeCheck.valid) {
      return NextResponse.json({ error: holderAgeCheck.error }, { status: 400 });
    }

    // 7. Validación ESTRICTA +18 y documentos de TODOS los acompañantes (cuando adultsCount >= 2)
    const companionsRaw: CompanionPayload[] = Array.isArray(body.companions)
      ? body.companions
      : [];

    if (companionsRaw.length !== adultsCount - 1) {
      return NextResponse.json(
        {
          error: `Para ${adultsCount} huéspedes debe registrar obligatoriamente los datos y fecha de nacimiento de los ${adultsCount - 1} acompañante(s) adulto(s) (+18).`,
        },
        { status: 400 }
      );
    }

    const validatedCompanions: Array<{
      firstName: string;
      lastName: string;
      docType: DocType;
      docNumber: string;
      nationality: string;
      birthDate: string;
    }> = [];

    for (let i = 0; i < companionsRaw.length; i++) {
      const comp = companionsRaw[i];
      const idx = i + 2;
      const cFirst = String(comp.firstName || '').trim();
      const cLast = String(comp.lastName || '').trim();
      const cDocType = String(comp.docType || 'DNI').trim().toUpperCase() as DocType;
      const cDocNum = String(comp.docNumber || '').trim();
      const cNat = String(comp.nationality || 'Perú').trim();
      const cBirth = String(comp.birthDate || '').trim();

      if (cFirst.length < 2 || cLast.length < 2) {
        return NextResponse.json(
          { error: `Debe ingresar nombres y apellidos completos del Huésped ${idx}.` },
          { status: 400 }
        );
      }

      const cDocErr = validateDocumentByType(cDocType, cDocNum);
      if (cDocErr) {
        return NextResponse.json(
          { error: `Huésped ${idx} (${cFirst} ${cLast}): ${cDocErr}` },
          { status: 400 }
        );
      }

      const compAgeCheck = validateAdultBirthDate(
        cBirth,
        `el Huésped ${idx} (${cFirst} ${cLast})`,
        todayLima
      );
      if (!compAgeCheck.valid) {
        return NextResponse.json({ error: compAgeCheck.error }, { status: 400 });
      }

      validatedCompanions.push({
        firstName: cFirst,
        lastName: cLast,
        docType: cDocType,
        docNumber: cDocNum,
        nationality: cNat || 'Perú',
        birthDate: cBirth,
      });
    }

    // 7B. Validar que no existan documentos duplicados entre titular y acompañantes
    const seenDocs = new Set<string>();
    const effectiveHolderType = body.taxStatus === 'FOREIGN_TOURIST' ? 'PASSPORT' : holderDocType;
    if (holderDocNumber) {
      seenDocs.add(`${effectiveHolderType}:${holderDocNumber.toUpperCase()}`);
    }
    for (let i = 0; i < validatedCompanions.length; i++) {
      const c = validatedCompanions[i];
      const key = `${c.docType}:${c.docNumber.toUpperCase()}`;
      if (seenDocs.has(key)) {
        return NextResponse.json(
          {
            error: `Documento duplicado detectado (${c.docType} ${c.docNumber}): cada huésped de la reserva debe tener un documento de identidad único.`,
          },
          { status: 400 }
        );
      }
      seenDocs.add(key);
    }

    // 8. Precalcular importe gravado en servidor para aplicar estrictamente el umbral SUNAT de S/ 700.00
    const addonAirportTransfer = Boolean(body.addonAirportTransfer);
    const addonLateCheckout = Boolean(body.addonLateCheckout);
    const residentPricingPreview = calculateReservationPricing({
      pricePerNightPen: room.basePricePen,
      nights: dateVal.nights,
      igvExempt: false,
      addonAirportTransfer,
      addonLateCheckout,
      promoCode: typeof body.promoCode === 'string' ? body.promoCode : null,
    });

    // Evaluación migratoria y tributaria (D.L. N.° 919 / SUNAT — incluye regla S/ 700.00 en Boleta)
    const taxStatus: TaxStatus =
      body.taxStatus === 'FOREIGN_TOURIST' ? 'FOREIGN_TOURIST' : 'RESIDENT';
    const effectiveDocType: DocType =
      taxStatus === 'FOREIGN_TOURIST' ? 'PASSPORT' : holderDocType;

    const taxEval = evaluateTaxRegime({
      taxStatus,
      requestedVoucherType: body.voucherType,
      requestedBoletaMode: body.boletaMode,
      totalAmountPen: residentPricingPreview.totalAmountPen,
      ruc: body.ruc,
      businessName: body.businessName,
      fiscalAddress: body.fiscalAddress,
      nationality: holderNationality,
      docType: effectiveDocType,
      docNumber: holderDocNumber,
      notEnteredPeruYet: Boolean(body.notEnteredPeruYet),
      peruEntryDate: body.peruEntryDate,
      tamCode: body.tamCode,
      checkIn,
      checkOut,
      todayLima,
    });

    if (!taxEval.valid) {
      return NextResponse.json({ error: taxEval.error }, { status: 400 });
    }

    // 9. Validar método de pago (Flow Pasarela Real como principal, o Tarjeta/Yape-Plin demo)
    const paymentMethod =
      body.paymentMethod === 'FLOW'
        ? 'FLOW'
        : body.paymentMethod === 'YAPE_PLIN'
          ? 'YAPE_PLIN'
          : 'CARD';
    let paymentReference = '';
    if (paymentMethod === 'CARD') {
      const cardDigits = String(body.cardNumber || '').replace(/\D/g, '');
      const cardExpiry = String(body.cardExpiry || '').trim();
      const cardCvv = String(body.cardCvv || '').trim();
      const cardHolder =
        String(body.cardHolder || '').trim() || `${holderFirstName} ${holderLastName}`.trim();
      if (cardDigits.length < 13 || cardDigits.length > 19) {
        return NextResponse.json(
          { error: 'Ingrese un número de tarjeta válido (13 a 19 dígitos).' },
          { status: 400 }
        );
      }
      if (!/^\d{2}\/\d{2}$/.test(cardExpiry)) {
        return NextResponse.json(
          { error: 'Ingrese una fecha de vencimiento válida en formato MM/AA.' },
          { status: 400 }
        );
      }
      if (!/^\d{3,4}$/.test(cardCvv)) {
        return NextResponse.json(
          { error: 'Ingrese un código CVV válido de 3 o 4 dígitos.' },
          { status: 400 }
        );
      }
      if (cardHolder.length < 3) {
        return NextResponse.json(
          { error: 'Ingrese el nombre del titular de la tarjeta.' },
          { status: 400 }
        );
      }
      paymentReference = `TARJETA-****-${cardDigits.slice(-4)}`;
    } else if (paymentMethod === 'YAPE_PLIN') {
      const walletPhone = String(body.walletPhone || '').replace(/\D/g, '');
      const walletCode = String(body.walletCode || '').trim();
      if (walletPhone.length !== 9) {
        return NextResponse.json(
          { error: 'Para Yape/Plin ingrese un número celular peruano de 9 dígitos.' },
          { status: 400 }
        );
      }
      if (!/^\d{6}$/.test(walletCode)) {
        return NextResponse.json(
          { error: 'Ingrese el código de aprobación Yape/Plin de 6 dígitos.' },
          { status: 400 }
        );
      }
      paymentReference = `YAPE/PLIN-${walletPhone.slice(-4)}-${walletCode}`;
    }

    // 10. Verificar disponibilidad en servidor (anti-overbooking de habitación)
    const overlap = await hasRoomOverlap({
      roomId: room.id,
      checkIn,
      checkOut,
    });
    if (overlap) {
      return NextResponse.json(
        {
          error:
            'Lo sentimos, esta habitación acaba de ser reservada en las fechas seleccionadas. Por favor elija otras fechas o habitación.',
        },
        { status: 409 }
      );
    }

    // 10B. Bloqueo anti-cruce de huésped: impedir que un cliente (titular o acompañante) registre otra habitación si ya tiene reserva en cruce
    const guestConflict = await findGuestOverlap({
      guests: [
        ...(holderDocNumber
          ? [
              {
                docType: effectiveDocType,
                docNumber: holderDocNumber,
                fullName: `${holderFirstName} ${holderLastName}`,
              },
            ]
          : []),
        ...validatedCompanions.map((c) => ({
          docType: c.docType,
          docNumber: c.docNumber,
          fullName: `${c.firstName} ${c.lastName}`,
        })),
      ],
      holderEmail,
      checkIn,
      checkOut,
    });
    if (guestConflict) {
      return NextResponse.json(
        {
          error: guestConflict.message,
          conflictReservationCode: guestConflict.reservationCode,
        },
        { status: 409 }
      );
    }

    // 11. Recalcular precios e impuestos EXCLUSIVAMENTE desde el servidor (nunca confiar en el cliente)
    const pricing = calculateReservationPricing({
      pricePerNightPen: room.basePricePen,
      nights: dateVal.nights,
      igvExempt: taxEval.igvExempt,
      addonAirportTransfer,
      addonLateCheckout,
      promoCode: typeof body.promoCode === 'string' ? body.promoCode : null,
    });

    const code = await generateReservationCode();
    const voucherNumber = await generateNextVoucherNumber(taxEval.voucherType);
    const boletaMode =
      taxEval.voucherType === 'BOLETA'
        ? taxEval.boletaMode ?? 'CON_DOCUMENTO'
        : 'CON_DOCUMENTO';
    const storedHolderDocNumber =
      boletaMode === 'SIMPLE' && !holderDocNumber ? '' : holderDocNumber;
    const selectedCurrency = body.selectedCurrency === 'USD' ? 'USD' : 'PEN';

    // 11B. Si eligió pasarela real Flow, crear la orden de pago referencial (S/ 1.00) antes de persistir
    let flowPaymentUrl: string | null = null;
    let flowOrder: number | null = null;
    let flowChargeAmountPen: number | null = null;
    let initialStatus: 'CONFIRMED' | 'PENDING_PAYMENT' = 'CONFIRMED';
    let initialAmountPaidPen = pricing.totalAmountPen;
    let initialPendingBalancePen = 0;

    if (paymentMethod === 'FLOW') {
      const flowCfg = getFlowConfig();
      const origin = resolvePublicOrigin(request);
      const flowRes = await createFlowPayment({
        commerceOrder: code,
        subject: `Reserva Tierra Viva ${code} - Pago referencial S/ ${flowCfg.chargeAmountPen.toFixed(2)}`,
        amountPen: flowCfg.chargeAmountPen,
        email: holderEmail,
        urlConfirmation: `${origin}/api/payments/flow/confirm`,
        urlReturn: `${origin}/api/payments/flow/return`,
      });

      if (!flowRes.ok) {
        return NextResponse.json({ error: flowRes.error }, { status: 400 });
      }

      flowPaymentUrl = flowRes.paymentUrl;
      flowOrder = flowRes.flowOrder;
      flowChargeAmountPen = flowRes.amountPen;
      paymentReference = `FLOW-PENDIENTE-#${flowRes.flowOrder}`;
      initialStatus = 'PENDING_PAYMENT';
      initialAmountPaidPen = 0;
      initialPendingBalancePen = pricing.totalAmountPen;
    }

    // 12. Persistir reserva y todos los huéspedes en BD
    const created = await prisma.reservation.create({
      data: {
        code,
        roomId: room.id,
        checkIn,
        checkOut,
        nights: dateVal.nights,
        adultsCount,
        status: initialStatus,
        holderFirstName,
        holderLastName,
        holderEmail,
        holderPhone,
        holderDocType: effectiveDocType,
        holderDocNumber: storedHolderDocNumber,
        holderNationality:
          taxStatus === 'RESIDENT' ? holderNationality || 'Perú' : holderNationality,
        holderBirthDate,
        taxStatus,
        notEnteredPeruYet: taxStatus === 'FOREIGN_TOURIST' ? Boolean(body.notEnteredPeruYet) : false,
        peruEntryDate:
          taxStatus === 'FOREIGN_TOURIST' && !body.notEnteredPeruYet
            ? String(body.peruEntryDate || '').trim() || null
            : null,
        tamCode:
          taxStatus === 'FOREIGN_TOURIST' && !body.notEnteredPeruYet
            ? String(body.tamCode || '').trim().toUpperCase() || null
            : null,
        daysInPeru: taxEval.daysInPeru,
        igvExempt: taxEval.igvExempt,
        taxExemptionStatus: taxEval.taxExemptionStatus,
        voucherType: taxEval.voucherType,
        voucherNumber,
        boletaMode,
        ruc: taxEval.voucherType === 'FACTURA' ? String(body.ruc || '').trim() : null,
        businessName:
          taxEval.voucherType === 'FACTURA' ? String(body.businessName || '').trim() : null,
        fiscalAddress:
          taxEval.voucherType === 'FACTURA' ? String(body.fiscalAddress || '').trim() : null,
        addonAirportTransfer,
        addonLateCheckout,
        promoCode: pricing.promoCode,
        discountRate: pricing.discountRate,
        pricePerNightPen: pricing.pricePerNightPen,
        lodgingGrossPen: pricing.lodgingGrossPen,
        discountAmountPen: pricing.discountAmountPen,
        lodgingSubtotalPen: pricing.lodgingSubtotalPen,
        lodgingIgvPen: pricing.lodgingIgvPen,
        addonsSubtotalPen: pricing.addonsSubtotalPen,
        addonsIgvPen: pricing.addonsIgvPen,
        totalSubtotalPen: pricing.totalSubtotalPen,
        totalIgvPen: pricing.totalIgvPen,
        totalAmountPen: pricing.totalAmountPen,
        amountPaidPen: initialAmountPaidPen,
        pendingBalancePen: initialPendingBalancePen,
        exchangeRateUsed: pricing.exchangeRate,
        selectedCurrency,
        paymentMethod,
        paymentReference,
        acceptedTermsAndPrivacy: true,
        idVerifiedAllAdults: false,
        tamVerified: false,
        guests: {
          create: [
            {
              isHolder: true,
              firstName: holderFirstName,
              lastName: holderLastName,
              docType: effectiveDocType,
              docNumber: storedHolderDocNumber || 'PENDIENTE_CHECKIN',
              nationality:
                taxStatus === 'RESIDENT' ? holderNationality || 'Perú' : holderNationality,
              birthDate: holderBirthDate,
            },
            ...validatedCompanions.map((c) => ({
              isHolder: false,
              firstName: c.firstName,
              lastName: c.lastName,
              docType: c.docType,
              docNumber: c.docNumber,
              nationality: c.nationality,
              birthDate: c.birthDate,
            })),
          ],
        },
      },
      include: {
        room: { include: { location: true } },
        guests: true,
      },
    });

    // 12B. Guardar/actualizar datos del titular y acompañantes en la tabla Customer (caché local para no re-consultar RENIEC)
    try {
      const cleanHolderDoc = storedHolderDocNumber.trim().toUpperCase();
      if (cleanHolderDoc) {
        await prisma.customer.upsert({
          where: {
            docType_docNumber: { docType: effectiveDocType, docNumber: cleanHolderDoc },
          },
          create: {
            docType: effectiveDocType,
            docNumber: cleanHolderDoc,
            firstName: holderFirstName,
            lastName: holderLastName,
            birthDate: holderBirthDate,
            nationality:
              taxStatus === 'RESIDENT' ? holderNationality || 'Perú' : holderNationality,
            email: holderEmail,
            phone: holderPhone,
            source: 'RESERVATION',
          },
          update: {
            firstName: holderFirstName,
            lastName: holderLastName,
            birthDate: holderBirthDate,
            nationality:
              taxStatus === 'RESIDENT' ? holderNationality || 'Perú' : holderNationality,
            email: holderEmail,
            phone: holderPhone,
          },
        });
      }

      for (const comp of validatedCompanions) {
        const cleanCompDoc = comp.docNumber.trim().toUpperCase();
        if (!cleanCompDoc) continue;
        await prisma.customer.upsert({
          where: {
            docType_docNumber: { docType: comp.docType, docNumber: cleanCompDoc },
          },
          create: {
            docType: comp.docType,
            docNumber: cleanCompDoc,
            firstName: comp.firstName,
            lastName: comp.lastName,
            birthDate: comp.birthDate,
            nationality: comp.nationality || 'Perú',
            source: 'RESERVATION',
          },
          update: {
            firstName: comp.firstName,
            lastName: comp.lastName,
            birthDate: comp.birthDate,
            nationality: comp.nationality || 'Perú',
          },
        });
      }
    } catch (cacheErr) {
      console.error('Error guardando cliente en caché local:', cacheErr);
    }

    // Si la reserva quedó confirmada y el check-in es hoy, marcar habitación como RESERVED si estaba AVAILABLE
    if (initialStatus === 'CONFIRMED' && checkIn === todayLima && room.status === 'AVAILABLE') {
      await prisma.room.update({
        where: { id: room.id },
        data: { status: 'RESERVED' },
      });
    }

    return NextResponse.json(
      {
        reservation: created,
        flowPaymentUrl,
        flowOrder,
        flowChargeAmountPen,
        taxWarning: taxEval.warningMessage ?? null,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('POST /api/reservations error:', error);
    return NextResponse.json(
      { error: 'Error interno al procesar la reserva.' },
      { status: 500 }
    );
  }
}
