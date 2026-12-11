import { PrismaClient } from '@prisma/client';
import crypto from 'crypto';
import { addDays, addBusinessDays, getTodayLima } from '../src/lib/peru-dates';
import { calculateReservationPricing } from '../src/lib/pricing';

const prisma = new PrismaClient();

function hashPassword(password: string): string {
  const secret = process.env.AUTH_SECRET || 'tierra-viva-peru-2026-reception-secret-key-919';
  return crypto.createHmac('sha256', secret).update(password).digest('hex');
}

async function main() {
  console.log('Iniciando carga de datos semilla para Tierra Viva Hoteles (+18)...');

  // Limpiar datos previos para idempotencia
  await prisma.guest.deleteMany();
  await prisma.reservation.deleteMany();
  await prisma.room.deleteMany();
  await prisma.staffUser.deleteMany();
  await prisma.location.deleteMany();
  await prisma.complaint.deleteMany();

  // 1. Las 4 Sedes oficiales
  const locationsData = [
    {
      slug: 'trujillo',
      name: 'Tierra Viva Trujillo',
      city: 'Trujillo',
      address: 'Av. América Sur 2855, Urb. El Golf, Trujillo',
      phone: '+51 44 608-410',
      description:
        'Refugio contemporáneo y tranquilo en la Ciudad de la Eterna Primavera, ideal para viajes ejecutivos y escapadas culturales solo para adultos.',
      imageUrl:
        'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=80',
    },
    {
      slug: 'lima-miraflores',
      name: 'Tierra Viva Lima Miraflores',
      city: 'Lima Miraflores',
      address: 'Calle Coronel Inclán 290, Miraflores, Lima',
      phone: '+51 1 445-8920',
      description:
        'A pasos del Parque Kennedy y del malecón miraflorino. Diseño cálido peruano, silencio garantizado y atención 24/7 exclusiva para mayores de 18 años.',
      imageUrl:
        'https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?auto=format&fit=crop&w=1200&q=80',
    },
    {
      slug: 'cusco-centro',
      name: 'Tierra Viva Cusco Centro',
      city: 'Cusco Centro',
      address: 'Calle Cruz Verde 390, Centro Histórico, Cusco',
      phone: '+51 84 224-510',
      description:
        'Casona republicana restaurada con patio andino y calefacción central, a 3 cuadras de la Plaza de Armas. Descanso sereno para viajeros adultos.',
      imageUrl:
        'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1200&q=80',
    },
    {
      slug: 'arequipa',
      name: 'Tierra Viva Arequipa',
      city: 'Arequipa',
      address: 'Calle Jerusalén 208, Cercado, Arequipa',
      phone: '+51 54 205-740',
      description:
        'Arquitectura en sillar blanco con terrazas soleadas y vista hacia el volcán Misti. Ambiente exclusivo para adultos sin ruido ni mascotas.',
      imageUrl:
        'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=1200&q=80',
    },
  ];

  const createdLocations: Record<string, { id: string; name: string }> = {};
  for (const loc of locationsData) {
    const created = await prisma.location.create({ data: loc });
    createdLocations[loc.slug] = { id: created.id, name: created.name };
  }

  // 2. Usuarios del Panel: 1 Administrador General único + 4 Recepcionistas (uno por sede)
  await prisma.staffUser.createMany({
    data: [
      {
        email: 'admin@tierraviva.pe',
        name: 'Carlos Mendoza — Administrador General',
        role: 'ADMIN',
        locationId: null,
        passwordHash: hashPassword('AdminViva2026!'),
      },
      {
        email: 'recepcion.lima@tierraviva.pe',
        name: 'Sofía Quispe — Recepción Lima Miraflores',
        role: 'RECEPCION',
        locationId: createdLocations['lima-miraflores'].id,
        passwordHash: hashPassword('LimaViva2026!'),
      },
      {
        email: 'recepcion.cusco@tierraviva.pe',
        name: 'Mateo Huamán — Recepción Cusco Centro',
        role: 'RECEPCION',
        locationId: createdLocations['cusco-centro'].id,
        passwordHash: hashPassword('CuscoViva2026!'),
      },
      {
        email: 'recepcion.arequipa@tierraviva.pe',
        name: 'Lucía Paredes — Recepción Arequipa',
        role: 'RECEPCION',
        locationId: createdLocations['arequipa'].id,
        passwordHash: hashPassword('ArequipaViva2026!'),
      },
      {
        email: 'recepcion.trujillo@tierraviva.pe',
        name: 'Diego Rojas — Recepción Trujillo',
        role: 'RECEPCION',
        locationId: createdLocations['trujillo'].id,
        passwordHash: hashPassword('TrujilloViva2026!'),
      },
      {
        email: 'recepcion@tierraviva.pe',
        name: 'Sofía Quispe — Recepción Lima Miraflores',
        role: 'RECEPCION',
        locationId: createdLocations['lima-miraflores'].id,
        passwordHash: hashPassword('TierraViva2026!'),
      },
    ],
  });

  // 3. 80 Habitaciones (20 por sede: 5 pisos x 4 habitaciones por piso: 101-104 ... 501-504)
  const roomTemplatesByCategory: Record<
    'SIMPLE' | 'DOBLE' | 'MATRIMONIAL' | 'SUITE',
    {
      name: string;
      description: string;
      maxCapacity: number;
      priceFactor: number;
      amenities: string[];
      imageUrl: string;
    }
  > = {
    SIMPLE: {
      name: 'Habitación Simple Ejecutiva',
      description:
        'Diseñada para viajeros solos (+18). Cama Queen de algodón pima peruano, escritorio ergonómico, ducha española y cortinas blackout.',
      maxCapacity: 1,
      priceFactor: 1.0,
      amenities: [
        'Cama Queen (algodón pima)',
        'Desayuno buffet incluido',
        'Wi-Fi fibra 300 Mbps',
        'Aire acondicionado / Calefacción',
        'Caja fuerte para laptop',
        'Smart TV 43"',
      ],
      imageUrl:
        'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?auto=format&fit=crop&w=1200&q=80',
    },
    DOBLE: {
      name: 'Habitación Doble Twin Superior',
      description:
        'Amplio espacio con dos camas de plaza y media, aislamiento acústico premium y detalles en madera natural. Exclusiva para 2 adultos.',
      maxCapacity: 2,
      priceFactor: 1.25,
      amenities: [
        '2 Camas Twin independientes',
        'Desayuno buffet incluido',
        'Wi-Fi fibra 300 Mbps',
        'Minibar con infusiones andinas',
        'Ducha efecto lluvia',
        'Smart TV 50"',
      ],
      imageUrl:
        'https://images.unsplash.com/photo-1595576508898-0ad5c879a061?auto=format&fit=crop&w=1200&q=80',
    },
    MATRIMONIAL: {
      name: 'Habitación Matrimonial Deluxe',
      description:
        'Pensada para parejas adultas que buscan calma y confort. Cama King, iluminación cálida regulable, ropa de cama de 400 hilos y vista exterior.',
      maxCapacity: 2,
      priceFactor: 1.4,
      amenities: [
        'Cama King 400 hilos',
        'Desayuno buffet incluido',
        'Wi-Fi fibra 300 Mbps',
        'Cafetera de especialidad peruana',
        'Batas y pantuflas de algodón',
        'Smart TV 55"',
      ],
      imageUrl:
        'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=1200&q=80',
    },
    SUITE: {
      name: 'Suite Tierra Viva Panorámica',
      description:
        'Nuestra categoría insignia (+18). Sala de estar independiente, dormitorio King con sofá cama adulto adicional, tina de inmersión y terraza privada.',
      maxCapacity: 3,
      priceFactor: 1.95,
      amenities: [
        'Cama King + Sala independiente',
        'Tina de inmersión y ducha lluvia',
        'Terraza privada',
        'Desayuno buffet incluido',
        'Wi-Fi fibra 300 Mbps',
        'Amenidades botánicas peruanas',
      ],
      imageUrl:
        'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=80',
    },
  };

  // Distribución exacta de 5 pisos x 4 habitaciones (101-104, 201-204, 301-304, 401-404, 501-504)
  const floorPlan: Array<[string, 'SIMPLE' | 'DOBLE' | 'MATRIMONIAL' | 'SUITE']> = [
    ['101', 'SIMPLE'],
    ['102', 'SIMPLE'],
    ['103', 'DOBLE'],
    ['104', 'MATRIMONIAL'],
    ['201', 'SIMPLE'],
    ['202', 'DOBLE'],
    ['203', 'DOBLE'],
    ['204', 'MATRIMONIAL'],
    ['301', 'SIMPLE'],
    ['302', 'DOBLE'],
    ['303', 'MATRIMONIAL'],
    ['304', 'MATRIMONIAL'],
    ['401', 'SUITE'],
    ['402', 'DOBLE'],
    ['403', 'MATRIMONIAL'],
    ['404', 'SUITE'],
    ['501', 'SIMPLE'],
    ['502', 'DOBLE'],
    ['503', 'MATRIMONIAL'],
    ['504', 'SUITE'],
  ];

  const basePriceBySlug: Record<string, number> = {
    trujillo: 210,
    'lima-miraflores': 290,
    'cusco-centro': 310,
    arequipa: 240,
  };

  const roomsByKey: Record<string, { id: string; basePricePen: number }> = {};

  for (const [slug, loc] of Object.entries(createdLocations)) {
    const base = basePriceBySlug[slug];
    for (const [roomNumber, category] of floorPlan) {
      const tpl = roomTemplatesByCategory[category];
      const price = Math.round(base * tpl.priceFactor);
      const room = await prisma.room.create({
        data: {
          locationId: loc.id,
          roomNumber,
          name: tpl.name,
          category,
          description: tpl.description,
          maxCapacity: tpl.maxCapacity,
          basePricePen: price,
          amenities: JSON.stringify(tpl.amenities),
          imageUrl: tpl.imageUrl,
          status: 'AVAILABLE',
        },
      });
      roomsByKey[`${slug}:${roomNumber}`] = { id: room.id, basePricePen: room.basePricePen };
      if (!roomsByKey[`${slug}:${category}`]) {
        roomsByKey[`${slug}:${category}`] = { id: room.id, basePricePen: room.basePricePen };
      }
    }
  }

  // 4. Las 4 Reservas de prueba (con fechas relativas a hoy en America/Lima)
  const today = getTodayLima();

  // Reserva 1: Turista extranjero pendiente de validar TAM (D.L. 919 - IGV 0% en hospedaje, 18% en Traslado)
  const r1Room = roomsByKey['cusco-centro:MATRIMONIAL'];
  const r1Pricing = calculateReservationPricing({
    pricePerNightPen: r1Room.basePricePen,
    nights: 4,
    igvExempt: true,
    addonAirportTransfer: true,
    addonLateCheckout: false,
  });

  await prisma.reservation.create({
    data: {
      code: 'TV-8401',
      roomId: r1Room.id,
      checkIn: today,
      checkOut: addDays(today, 4),
      nights: 4,
      adultsCount: 1,
      status: 'CONFIRMED',
      holderFirstName: 'Claire',
      holderLastName: 'Dupont',
      holderEmail: 'claire.dupont@example.fr',
      holderPhone: '+33 6 42 18 90 12',
      holderDocType: 'PASSPORT',
      holderDocNumber: 'FR9023841A',
      holderNationality: 'Francia',
      holderBirthDate: '1989-07-22',
      taxStatus: 'FOREIGN_TOURIST',
      notEnteredPeruYet: true,
      peruEntryDate: null,
      tamCode: null,
      daysInPeru: 4,
      igvExempt: true,
      taxExemptionStatus: 'PROVISIONAL_PENDING_TAM',
      voucherType: 'FACTURA_EXPORTACION',
      voucherNumber: 'FE01-00000001',
      addonAirportTransfer: true,
      addonLateCheckout: false,
      promoCode: null,
      discountRate: 0,
      pricePerNightPen: r1Pricing.pricePerNightPen,
      lodgingGrossPen: r1Pricing.lodgingGrossPen,
      discountAmountPen: r1Pricing.discountAmountPen,
      lodgingSubtotalPen: r1Pricing.lodgingSubtotalPen,
      lodgingIgvPen: r1Pricing.lodgingIgvPen,
      addonsSubtotalPen: r1Pricing.addonsSubtotalPen,
      addonsIgvPen: r1Pricing.addonsIgvPen,
      totalSubtotalPen: r1Pricing.totalSubtotalPen,
      totalIgvPen: r1Pricing.totalIgvPen,
      totalAmountPen: r1Pricing.totalAmountPen,
      amountPaidPen: r1Pricing.totalAmountPen,
      pendingBalancePen: 0,
      exchangeRateUsed: r1Pricing.exchangeRate,
      selectedCurrency: 'USD',
      paymentMethod: 'CARD',
      paymentReference: 'VISA-****-4912',
      acceptedTermsAndPrivacy: true,
      idVerifiedAllAdults: false,
      tamVerified: false,
      guests: {
        create: [
          {
            isHolder: true,
            firstName: 'Claire',
            lastName: 'Dupont',
            docType: 'PASSPORT',
            docNumber: 'FR9023841A',
            nationality: 'Francia',
            birthDate: '1989-07-22',
          },
        ],
      },
    },
  });
  await prisma.room.update({ where: { id: r1Room.id }, data: { status: 'RESERVED' } });

  // Reserva 2: 2 adultos pendientes de verificación física de identidad +18 en Recepción
  const r2Room = roomsByKey['lima-miraflores:DOBLE'];
  const r2Pricing = calculateReservationPricing({
    pricePerNightPen: r2Room.basePricePen,
    nights: 2,
    igvExempt: false,
    addonAirportTransfer: false,
    addonLateCheckout: true,
  });

  await prisma.reservation.create({
    data: {
      code: 'TV-8402',
      roomId: r2Room.id,
      checkIn: today,
      checkOut: addDays(today, 2),
      nights: 2,
      adultsCount: 2,
      status: 'CONFIRMED',
      holderFirstName: 'Rodrigo',
      holderLastName: 'Castillo',
      holderEmail: 'rodrigo.castillo@correo.pe',
      holderPhone: '+51 987 654 321',
      holderDocType: 'DNI',
      holderDocNumber: '44819203',
      holderNationality: 'Perú',
      holderBirthDate: '1990-03-18',
      taxStatus: 'RESIDENT',
      notEnteredPeruYet: false,
      igvExempt: false,
      taxExemptionStatus: 'NOT_APPLICABLE',
      voucherType: 'BOLETA',
      voucherNumber: 'B001-00000001',
      addonAirportTransfer: false,
      addonLateCheckout: true,
      promoCode: null,
      discountRate: 0,
      pricePerNightPen: r2Pricing.pricePerNightPen,
      lodgingGrossPen: r2Pricing.lodgingGrossPen,
      discountAmountPen: r2Pricing.discountAmountPen,
      lodgingSubtotalPen: r2Pricing.lodgingSubtotalPen,
      lodgingIgvPen: r2Pricing.lodgingIgvPen,
      addonsSubtotalPen: r2Pricing.addonsSubtotalPen,
      addonsIgvPen: r2Pricing.addonsIgvPen,
      totalSubtotalPen: r2Pricing.totalSubtotalPen,
      totalIgvPen: r2Pricing.totalIgvPen,
      totalAmountPen: r2Pricing.totalAmountPen,
      amountPaidPen: r2Pricing.totalAmountPen,
      pendingBalancePen: 0,
      exchangeRateUsed: r2Pricing.exchangeRate,
      selectedCurrency: 'PEN',
      paymentMethod: 'YAPE_PLIN',
      paymentReference: 'YAPE-908412',
      acceptedTermsAndPrivacy: true,
      idVerifiedAllAdults: false,
      tamVerified: false,
      guests: {
        create: [
          {
            isHolder: true,
            firstName: 'Rodrigo',
            lastName: 'Castillo',
            docType: 'DNI',
            docNumber: '44819203',
            nationality: 'Perú',
            birthDate: '1990-03-18',
          },
          {
            isHolder: false,
            firstName: 'Valeria',
            lastName: 'Ramos Benites',
            docType: 'DNI',
            docNumber: '72910485',
            nationality: 'Perú',
            birthDate: '1993-09-25',
          },
        ],
      },
    },
  });
  await prisma.room.update({ where: { id: r2Room.id }, data: { status: 'RESERVED' } });

  // Reserva 3: Reserva corporativa CHECKED_IN con Factura (RUC 20...) en Trujillo
  const r3Room = roomsByKey['trujillo:SIMPLE'];
  const r3Pricing = calculateReservationPricing({
    pricePerNightPen: r3Room.basePricePen,
    nights: 3,
    igvExempt: false,
    addonAirportTransfer: true,
    addonLateCheckout: false,
  });

  await prisma.reservation.create({
    data: {
      code: 'TV-8403',
      roomId: r3Room.id,
      checkIn: addDays(today, -1),
      checkOut: addDays(today, 2),
      nights: 3,
      adultsCount: 1,
      status: 'CHECKED_IN',
      holderFirstName: 'Andrés',
      holderLastName: 'Villarreal',
      holderEmail: 'avillarreal@agroindustriasnorte.pe',
      holderPhone: '+51 944 210 885',
      holderDocType: 'DNI',
      holderDocNumber: '41203948',
      holderNationality: 'Perú',
      holderBirthDate: '1985-11-10',
      taxStatus: 'RESIDENT',
      notEnteredPeruYet: false,
      igvExempt: false,
      taxExemptionStatus: 'NOT_APPLICABLE',
      voucherType: 'FACTURA',
      voucherNumber: 'F001-00000001',
      ruc: '20548791234',
      businessName: 'AGROINDUSTRIAS DEL NORTE S.A.C.',
      fiscalAddress: 'Av. Larco 1140, Trujillo, La Libertad',
      addonAirportTransfer: true,
      addonLateCheckout: false,
      promoCode: null,
      discountRate: 0,
      pricePerNightPen: r3Pricing.pricePerNightPen,
      lodgingGrossPen: r3Pricing.lodgingGrossPen,
      discountAmountPen: r3Pricing.discountAmountPen,
      lodgingSubtotalPen: r3Pricing.lodgingSubtotalPen,
      lodgingIgvPen: r3Pricing.lodgingIgvPen,
      addonsSubtotalPen: r3Pricing.addonsSubtotalPen,
      addonsIgvPen: r3Pricing.addonsIgvPen,
      totalSubtotalPen: r3Pricing.totalSubtotalPen,
      totalIgvPen: r3Pricing.totalIgvPen,
      totalAmountPen: r3Pricing.totalAmountPen,
      amountPaidPen: r3Pricing.totalAmountPen,
      pendingBalancePen: 0,
      exchangeRateUsed: r3Pricing.exchangeRate,
      selectedCurrency: 'PEN',
      paymentMethod: 'CARD',
      paymentReference: 'MC-****-8821',
      acceptedTermsAndPrivacy: true,
      idVerifiedAllAdults: true,
      idVerifiedAt: new Date(),
      checkedInAt: new Date(),
      tamVerified: false,
      guests: {
        create: [
          {
            isHolder: true,
            firstName: 'Andrés',
            lastName: 'Villarreal',
            docType: 'DNI',
            docNumber: '41203948',
            nationality: 'Perú',
            birthDate: '1985-11-10',
          },
        ],
      },
    },
  });
  await prisma.room.update({ where: { id: r3Room.id }, data: { status: 'OCCUPIED' } });

  // Reserva 4: Reserva futura confirmada en Arequipa con cupón BIENVENIDO10 (ideal para probar "Mi Reserva")
  const r4Room = roomsByKey['arequipa:SUITE'];
  const r4Pricing = calculateReservationPricing({
    pricePerNightPen: r4Room.basePricePen,
    nights: 3,
    igvExempt: false,
    addonAirportTransfer: false,
    addonLateCheckout: false,
    promoCode: 'BIENVENIDO10',
  });

  await prisma.reservation.create({
    data: {
      code: 'TV-8404',
      roomId: r4Room.id,
      checkIn: addDays(today, 3),
      checkOut: addDays(today, 6),
      nights: 3,
      adultsCount: 2,
      status: 'CONFIRMED',
      holderFirstName: 'Mariana',
      holderLastName: 'Torres',
      holderEmail: 'mariana.torres@gmail.com',
      holderPhone: '+51 959 312 770',
      holderDocType: 'DNI',
      holderDocNumber: '46908123',
      holderNationality: 'Perú',
      holderBirthDate: '1992-06-09',
      taxStatus: 'RESIDENT',
      notEnteredPeruYet: false,
      igvExempt: false,
      taxExemptionStatus: 'NOT_APPLICABLE',
      voucherType: 'BOLETA',
      voucherNumber: 'B001-00000002',
      addonAirportTransfer: false,
      addonLateCheckout: false,
      promoCode: 'BIENVENIDO10',
      discountRate: 0.1,
      pricePerNightPen: r4Pricing.pricePerNightPen,
      lodgingGrossPen: r4Pricing.lodgingGrossPen,
      discountAmountPen: r4Pricing.discountAmountPen,
      lodgingSubtotalPen: r4Pricing.lodgingSubtotalPen,
      lodgingIgvPen: r4Pricing.lodgingIgvPen,
      addonsSubtotalPen: r4Pricing.addonsSubtotalPen,
      addonsIgvPen: r4Pricing.addonsIgvPen,
      totalSubtotalPen: r4Pricing.totalSubtotalPen,
      totalIgvPen: r4Pricing.totalIgvPen,
      totalAmountPen: r4Pricing.totalAmountPen,
      amountPaidPen: r4Pricing.totalAmountPen,
      pendingBalancePen: 0,
      exchangeRateUsed: r4Pricing.exchangeRate,
      selectedCurrency: 'PEN',
      paymentMethod: 'CARD',
      paymentReference: 'VISA-****-3310',
      acceptedTermsAndPrivacy: true,
      idVerifiedAllAdults: false,
      tamVerified: false,
      guests: {
        create: [
          {
            isHolder: true,
            firstName: 'Mariana',
            lastName: 'Torres',
            docType: 'DNI',
            docNumber: '46908123',
            nationality: 'Perú',
            birthDate: '1992-06-09',
          },
          {
            isHolder: false,
            firstName: 'Diego',
            lastName: 'Lozano Medina',
            docType: 'DNI',
            docNumber: '47821904',
            nationality: 'Perú',
            birthDate: '1991-01-29',
          },
        ],
      },
    },
  });

  // Marcar una habitación en limpieza para mostrar variedad operativa en Recepción
  const cleaningRoom = roomsByKey['arequipa:SIMPLE'];
  await prisma.room.update({ where: { id: cleaningRoom.id }, data: { status: 'CLEANING' } });

  // 5. Dos registros iniciales en Libro de Reclamaciones
  const year = today.slice(0, 4);
  const filed1 = addDays(today, -2);
  await prisma.complaint.create({
    data: {
      code: `LR-${year}-0001`,
      type: 'RECLAMO',
      locationName: 'Tierra Viva Lima Miraflores',
      reservationCode: 'TV-8402',
      fullName: 'Jorge Luis Chávez Prado',
      docType: 'DNI',
      docNumber: '40192837',
      email: 'jlchavez@correo.pe',
      phone: '+51 991 223 441',
      address: 'Av. Javier Prado Este 1420, San Isidro, Lima',
      detail: 'La calefacción de la habitación tardó aproximadamente 40 minutos en alcanzar la temperatura deseada durante la noche.',
      request: 'Revisión técnica inmediata del equipo climatizador y confirmación por correo.',
      status: 'EN_PROCESO',
      responseNote: 'Equipo de mantenimiento programó calibración preventiva.',
      filedDate: filed1,
      deadlineDate: addBusinessDays(filed1, 15),
    },
  });

  await prisma.complaint.create({
    data: {
      code: `LR-${year}-0002`,
      type: 'QUEJA',
      locationName: 'Tierra Viva Cusco Centro',
      reservationCode: null,
      fullName: 'Elena Morales Gutiérrez',
      docType: 'DNI',
      docNumber: '43918274',
      email: 'elena.morales@correo.pe',
      phone: '+51 984 551 902',
      address: 'Av. El Sol 512, Cusco',
      detail: 'Demora de 10 minutos en la atención telefónica al solicitar información sobre el servicio de traslado al aeropuerto.',
      request: 'Mejorar tiempos de respuesta en la central de reservas.',
      status: 'PENDIENTE',
      filedDate: today,
      deadlineDate: addBusinessDays(today, 15),
    },
  });

  console.log('Seed completado con éxito: 4 sedes, 80 habitaciones (20 por sede, 5 pisos x 4), 4 reservas demo y 2 registros en Libro de Reclamaciones.');
}

main()
  .catch((e) => {
    console.error('Error en seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
