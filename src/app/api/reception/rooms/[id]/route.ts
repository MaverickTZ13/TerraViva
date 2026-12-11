import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getStaffSession, isAdminSession } from '@/lib/auth';

const VALID_STATUSES = new Set(['AVAILABLE', 'RESERVED', 'OCCUPIED', 'CLEANING']);

export async function PATCH(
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
    const status = String(body.status || '').toUpperCase();

    if (!VALID_STATUSES.has(status)) {
      return NextResponse.json(
        { error: 'Estado de habitación inválido.' },
        { status: 400 }
      );
    }

    const existingRoom = await prisma.room.findUnique({
      where: { id },
      select: { id: true, locationId: true },
    });

    if (!existingRoom) {
      return NextResponse.json({ error: 'Habitación no encontrada.' }, { status: 404 });
    }

    // Aislamiento RBAC por sede
    if (!isAdminSession(session) && existingRoom.locationId !== session.locationId) {
      return NextResponse.json(
        {
          error:
            'Acceso denegado: esta habitación pertenece a otra sede y no puede ser modificada desde tu panel.',
        },
        { status: 403 }
      );
    }

    // Impedir liberar/cambiar una habitación que tiene un huésped con Check-in activo
    if (status !== 'OCCUPIED') {
      const activeStay = await prisma.reservation.findFirst({
        where: {
          roomId: id,
          status: 'CHECKED_IN',
        },
        select: { code: true, holderFirstName: true, holderLastName: true },
      });

      if (activeStay) {
        return NextResponse.json(
          {
            error: `Operación bloqueada: esta habitación tiene una estadía activa (${activeStay.code} — ${activeStay.holderFirstName} ${activeStay.holderLastName}). Registre primero el Check-out de la reserva.`,
          },
          { status: 400 }
        );
      }
    }

    const updated = await prisma.room.update({
      where: { id },
      data: { status },
      include: { location: true },
    });

    return NextResponse.json({ room: updated });
  } catch (error) {
    console.error('PATCH /api/reception/rooms/[id] error:', error);
    return NextResponse.json(
      { error: 'No se pudo actualizar el estado de la habitación.' },
      { status: 500 }
    );
  }
}
