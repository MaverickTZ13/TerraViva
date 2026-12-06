import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const code = (searchParams.get('code') || '').trim().toUpperCase();
    const lastName = (searchParams.get('lastName') || '').trim().toLowerCase();

    if (!code || !lastName) {
      return NextResponse.json(
        { error: 'Debe ingresar el Código de confirmación y el Apellido del titular.' },
        { status: 400 }
      );
    }

    const reservation = await prisma.reservation.findUnique({
      where: { code },
      include: {
        room: { include: { location: true } },
        guests: { orderBy: { isHolder: 'desc' } },
      },
    });

    if (!reservation) {
      return NextResponse.json(
        { error: 'No se encontró ninguna reserva con ese código y apellido.' },
        { status: 404 }
      );
    }

    const storedLast = reservation.holderLastName.trim().toLowerCase();
    if (!storedLast.includes(lastName) && !lastName.includes(storedLast)) {
      return NextResponse.json(
        { error: 'No se encontró ninguna reserva con ese código y apellido.' },
        { status: 404 }
      );
    }

    return NextResponse.json({ reservation });
  } catch (error) {
    console.error('GET /api/reservations/lookup error:', error);
    return NextResponse.json(
      { error: 'Error al consultar la reserva.' },
      { status: 500 }
    );
  }
}
