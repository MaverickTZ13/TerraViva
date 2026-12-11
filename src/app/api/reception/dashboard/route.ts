import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getStaffSession } from '@/lib/auth';
import { getLimaNowParts } from '@/lib/peru-dates';
import { round2 } from '@/lib/pricing';

export async function GET() {
  const session = await getStaffSession();
  if (!session) {
    return NextResponse.json({ error: 'Acceso no autorizado.' }, { status: 401 });
  }

  try {
    const limaNow = getLimaNowParts();
    const todayLima = limaNow.dateStr;

    const [locations, rooms, reservations, complaints] = await Promise.all([
      prisma.location.findMany({ orderBy: { city: 'asc' } }),
      prisma.room.findMany({
        include: { location: true },
        orderBy: [{ location: { city: 'asc' } }, { roomNumber: 'asc' }],
      }),
      prisma.reservation.findMany({
        include: {
          room: { include: { location: true } },
          guests: { orderBy: { isHolder: 'desc' } },
        },
        orderBy: [{ checkIn: 'asc' }, { createdAt: 'desc' }],
      }),
      prisma.complaint.findMany({
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const totalRooms = rooms.length;
    const occupiedRooms = rooms.filter((r) => r.status === 'OCCUPIED').length;
    const occupancyRate =
      totalRooms > 0 ? Math.round((occupiedRooms / totalRooms) * 100) : 0;

    const arrivalsToday = reservations.filter(
      (r) =>
        r.checkIn === todayLima &&
        r.status !== 'CANCELLED' &&
        r.status !== 'PENDING_PAYMENT'
    );

    const activeTodayReservations = reservations.filter(
      (r) =>
        r.status !== 'CANCELLED' &&
        r.status !== 'PENDING_PAYMENT' &&
        (r.checkIn === todayLima ||
          (r.checkIn <= todayLima && r.checkOut > todayLima))
    );

    const todayRevenuePen = round2(
      activeTodayReservations.reduce((acc, r) => acc + r.totalAmountPen, 0)
    );

    const totalActiveRevenuePen = round2(
      reservations
        .filter((r) => r.status !== 'CANCELLED' && r.status !== 'PENDING_PAYMENT')
        .reduce((acc, r) => acc + r.totalAmountPen, 0)
    );

    // Registro de Huéspedes (D.S. N.° 001-2015-MINCETUR): todos los ocupantes
    const guestRegistry = reservations.flatMap((res) =>
      res.guests.map((g) => ({
        guestId: g.id,
        reservationCode: res.code,
        reservationStatus: res.status,
        locationName: res.room.location.name,
        roomNumber: res.room.roomNumber,
        roomName: res.room.name,
        isHolder: g.isHolder,
        fullName: `${g.firstName} ${g.lastName}`,
        nationality: g.nationality,
        docType: g.docType,
        docNumber: g.docNumber,
        birthDate: g.birthDate,
        checkIn: res.checkIn,
        checkOut: res.checkOut,
        taxCondition:
          res.taxStatus === 'FOREIGN_TOURIST'
            ? res.igvExempt
              ? 'Turista Extranjero (D.L. 919 - IGV 0%)'
              : 'Turista Extranjero (IGV 18%)'
            : `Residente (${res.voucherType} - IGV 18%)`,
        idVerifiedAllAdults: res.idVerifiedAllAdults,
        tamCode: res.tamCode,
      }))
    );

    return NextResponse.json({
      todayLima,
      limaNow,
      metrics: {
        totalRooms,
        occupiedRooms,
        occupancyRate,
        arrivalsTodayCount: arrivalsToday.length,
        pendingCheckInsToday: arrivalsToday.filter((r) => r.status === 'CONFIRMED').length,
        todayRevenuePen,
        totalActiveRevenuePen,
        openComplaintsCount: complaints.filter((c) => c.status !== 'ATENDIDO').length,
      },
      locations,
      rooms,
      reservations,
      guestRegistry,
      complaints,
    });
  } catch (error) {
    console.error('GET /api/reception/dashboard error:', error);
    return NextResponse.json(
      { error: 'Error al cargar el panel de recepción.' },
      { status: 500 }
    );
  }
}
