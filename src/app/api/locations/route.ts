import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const locations = await prisma.location.findMany({
      include: {
        rooms: {
          select: {
            id: true,
            basePricePen: true,
            category: true,
            maxCapacity: true,
          },
        },
      },
      orderBy: { name: 'asc' },
    });

    const data = locations.map((loc) => ({
      id: loc.id,
      slug: loc.slug,
      name: loc.name,
      city: loc.city,
      address: loc.address,
      phone: loc.phone,
      description: loc.description,
      imageUrl: loc.imageUrl,
      roomCount: loc.rooms.length,
      minPricePen:
        loc.rooms.length > 0
          ? Math.min(...loc.rooms.map((r) => r.basePricePen))
          : 0,
    }));

    return NextResponse.json({ locations: data });
  } catch (error) {
    console.error('GET /api/locations error:', error);
    return NextResponse.json(
      { error: 'Error al cargar las sedes.' },
      { status: 500 }
    );
  }
}
