import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getStaffSession, isAdminSession } from '@/lib/auth';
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
    const isAdmin = isAdminSession(session);

    // Si es recepcionista de sede, exigir sede asignada y aislar 100% sus datos en el servidor
    if (!isAdmin && !session.locationId) {
      return NextResponse.json(
        {
          error:
            'Tu sesión de recepción no tiene una sede asignada. Cierra sesión y vuelve a ingresar.',
        },
        { status: 403 }
      );
    }

    const locationWhere = isAdmin ? undefined : { id: session.locationId! };
    const roomWhere = isAdmin ? undefined : { locationId: session.locationId! };
    const reservationWhere = isAdmin
      ? undefined
      : { room: { locationId: session.locationId! } };
    const complaintWhere =
      isAdmin || !session.locationName
        ? undefined
        : { locationName: session.locationName };

    const [locations, rooms, reservations, complaints] = await Promise.all([
      prisma.location.findMany({
        where: locationWhere,
        orderBy: { city: 'asc' },
      }),
      prisma.room.findMany({
        where: roomWhere,
        include: { location: true },
        orderBy: [{ location: { city: 'asc' } }, { roomNumber: 'asc' }],
      }),
      prisma.reservation.findMany({
        where: reservationWhere,
        include: {
          room: { include: { location: true } },
          guests: { orderBy: { isHolder: 'desc' } },
        },
        orderBy: [{ checkIn: 'asc' }, { createdAt: 'desc' }],
      }),
      prisma.complaint.findMany({
        where: complaintWhere,
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const isBillable = (status: string) =>
      status !== 'CANCELLED' && status !== 'PENDING_PAYMENT';

    // Balance individual detallado por cada sede
    const branchBalances = locations.map((loc) => {
      const locRooms = rooms.filter((r) => r.locationId === loc.id);
      const locReservations = reservations.filter((r) => r.room.locationId === loc.id);
      const locBillable = locReservations.filter((r) => isBillable(r.status));
      const locComplaints = complaints.filter((c) => c.locationName === loc.name);

      const totalRooms = locRooms.length;
      const occupiedRooms = locRooms.filter((r) => r.status === 'OCCUPIED').length;
      const reservedRooms = locRooms.filter((r) => r.status === 'RESERVED').length;
      const cleaningRooms = locRooms.filter((r) => r.status === 'CLEANING').length;
      const availableRooms = locRooms.filter((r) => r.status === 'AVAILABLE').length;
      const occupancyRate =
        totalRooms > 0 ? Math.round((occupiedRooms / totalRooms) * 100) : 0;

      const arrivalsToday = locBillable.filter((r) => r.checkIn === todayLima);
      const activeToday = locBillable.filter(
        (r) =>
          r.checkIn === todayLima ||
          (r.checkIn <= todayLima && r.checkOut > todayLima)
      );

      const todayRevenuePen = round2(
        activeToday.reduce((acc, r) => acc + r.totalAmountPen, 0)
      );
      const totalBilledPen = round2(
        locBillable.reduce((acc, r) => acc + r.totalAmountPen, 0)
      );
      const totalCollectedPen = round2(
        locBillable.reduce((acc, r) => acc + r.amountPaidPen, 0)
      );
      const totalPendingPen = round2(
        locBillable.reduce((acc, r) => acc + r.pendingBalancePen, 0)
      );

      return {
        locationId: loc.id,
        slug: loc.slug,
        name: loc.name,
        city: loc.city,
        totalRooms,
        occupiedRooms,
        reservedRooms,
        cleaningRooms,
        availableRooms,
        occupancyRate,
        arrivalsTodayCount: arrivalsToday.length,
        pendingCheckInsToday: arrivalsToday.filter((r) => r.status === 'CONFIRMED').length,
        activeReservationsCount: locBillable.filter(
          (r) => r.status === 'CONFIRMED' || r.status === 'CHECKED_IN'
        ).length,
        todayRevenuePen,
        totalBilledPen,
        totalCollectedPen,
        totalPendingPen,
        openComplaintsCount: locComplaints.filter((c) => c.status !== 'ATENDIDO').length,
      };
    });

    // Métricas del alcance actual (para Recepcionista = solo su sede; para Admin = consolidado)
    const totalRooms = rooms.length;
    const occupiedRooms = rooms.filter((r) => r.status === 'OCCUPIED').length;
    const occupancyRate =
      totalRooms > 0 ? Math.round((occupiedRooms / totalRooms) * 100) : 0;

    const billableReservations = reservations.filter((r) => isBillable(r.status));
    const arrivalsToday = billableReservations.filter((r) => r.checkIn === todayLima);
    const activeTodayReservations = billableReservations.filter(
      (r) =>
        r.checkIn === todayLima ||
        (r.checkIn <= todayLima && r.checkOut > todayLima)
    );

    const todayRevenuePen = round2(
      activeTodayReservations.reduce((acc, r) => acc + r.totalAmountPen, 0)
    );
    const totalActiveRevenuePen = round2(
      billableReservations.reduce((acc, r) => acc + r.totalAmountPen, 0)
    );
    const totalCollectedPen = round2(
      billableReservations.reduce((acc, r) => acc + r.amountPaidPen, 0)
    );
    const totalPendingPen = round2(
      billableReservations.reduce((acc, r) => acc + r.pendingBalancePen, 0)
    );

    // Registro de Huéspedes (D.S. N.° 001-2015-MINCETUR): solo del alcance autorizado
    const guestRegistry = reservations.flatMap((res) =>
      res.guests.map((g) => ({
        guestId: g.id,
        reservationCode: res.code,
        reservationStatus: res.status,
        locationName: res.room.location.name,
        locationSlug: res.room.location.slug,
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
      scope: {
        isAdmin,
        role: session.role,
        locationId: session.locationId,
        locationSlug: session.locationSlug,
        locationName: session.locationName,
      },
      metrics: {
        totalRooms,
        occupiedRooms,
        occupancyRate,
        arrivalsTodayCount: arrivalsToday.length,
        pendingCheckInsToday: arrivalsToday.filter((r) => r.status === 'CONFIRMED').length,
        todayRevenuePen,
        totalActiveRevenuePen,
        totalCollectedPen,
        totalPendingPen,
        openComplaintsCount: complaints.filter((c) => c.status !== 'ATENDIDO').length,
      },
      branchBalances,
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
