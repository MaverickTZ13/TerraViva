import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { validateStayDates } from '@/lib/validators';
import { calculateReservationPricing } from '@/lib/pricing';
import { getTodayLima, addDays } from '@/lib/peru-dates';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const today = getTodayLima();
    const locationSlug = searchParams.get('location') || '';
    const roomId = searchParams.get('roomId') || '';
    const checkIn = searchParams.get('checkIn') || addDays(today, 1);
    const checkOut = searchParams.get('checkOut') || addDays(today, 3);
    const adultsRaw = searchParams.get('adults') || '1';
    const adults = Number(adultsRaw);

    if (!Number.isInteger(adults) || adults < 1) {
      return NextResponse.json(
        { error: 'Debe seleccionar al menos 1 huésped adulto (+18).' },
        { status: 400 }
      );
    }

    if (adults > 6) {
      return NextResponse.json(
        { error: 'El máximo de huéspedes por habitación es 3 adultos (+18).' },
        { status: 400 }
      );
    }

    const dateValidation = validateStayDates(checkIn, checkOut, today);
    if (!dateValidation.valid) {
      return NextResponse.json({ error: dateValidation.error }, { status: 400 });
    }

    // Habitaciones con reservas activas solapadas en [checkIn, checkOut)
    const overlappingReservations = await prisma.reservation.findMany({
      where: {
        status: { in: ['CONFIRMED', 'CHECKED_IN'] },
        AND: [
          { checkIn: { lt: checkOut } },
          { checkOut: { gt: checkIn } },
        ],
      },
      select: { roomId: true },
    });

    const unavailableRoomIds = new Set(overlappingReservations.map((r) => r.roomId));

    const rooms = await prisma.room.findMany({
      where: {
        ...(roomId ? { id: roomId } : {}),
        ...(locationSlug && locationSlug !== 'all'
          ? { location: { slug: locationSlug } }
          : {}),
        // No mostrar habitaciones Ocupadas ni En Limpieza hasta que Recepción las marque como Disponibles
        status: { notIn: ['OCCUPIED', 'CLEANING'] },
        maxCapacity: { gte: adults },
      },
      include: {
        location: true,
      },
      orderBy: [{ location: { city: 'asc' } }, { roomNumber: 'asc' }],
    });

    const availableRooms = rooms
      .filter((room) => !unavailableRoomIds.has(room.id))
      .map((room) => {
        const pricing = calculateReservationPricing({
          pricePerNightPen: room.basePricePen,
          nights: dateValidation.nights,
          igvExempt: false,
        });
        let amenities: string[] = [];
        try {
          amenities = JSON.parse(room.amenities);
        } catch {
          amenities = [];
        }
        return {
          id: room.id,
          roomNumber: room.roomNumber,
          name: room.name,
          category: room.category,
          description: room.description,
          maxCapacity: room.maxCapacity,
          basePricePen: room.basePricePen,
          amenities,
          imageUrl: room.imageUrl,
          status: room.status,
          location: {
            id: room.location.id,
            slug: room.location.slug,
            name: room.location.name,
            city: room.location.city,
            address: room.location.address,
            phone: room.location.phone,
          },
          pricing,
        };
      });

    return NextResponse.json({
      checkIn,
      checkOut,
      nights: dateValidation.nights,
      adults,
      rooms: availableRooms,
    });
  } catch (error) {
    console.error('GET /api/rooms/available error:', error);
    return NextResponse.json(
      { error: 'Error al consultar disponibilidad de habitaciones.' },
      { status: 500 }
    );
  }
}
