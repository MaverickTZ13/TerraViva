import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getStaffSession, isAdminSession } from '@/lib/auth';
import { getTodayLima } from '@/lib/peru-dates';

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
      select: { id: true, roomNumber: true, status: true, locationId: true },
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

    if (existingRoom.status === status) {
      return NextResponse.json({ room: existingRoom });
    }

    // 1. No permitir marcar manualmente OCCUPIED ni RESERVED sin flujo de reserva/Check-in
    if (status === 'OCCUPIED') {
      return NextResponse.json(
        {
          error:
            'Operación bloqueada: una habitación solo pasa a estado Ocupada automáticamente al confirmar el Check-in de una reserva.',
        },
        { status: 400 }
      );
    }

    if (status === 'RESERVED') {
      return NextResponse.json(
        {
          error:
            'Operación bloqueada: el estado Reservada se asigna automáticamente cuando existe una reserva confirmada para hoy.',
        },
        { status: 400 }
      );
    }

    // 2. Verificar si existe alguna estadía activa (CHECKED_IN) sin Check-out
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
          error: `Operación bloqueada: la habitación #${existingRoom.roomNumber} tiene una estadía activa (${activeStay.code} — ${activeStay.holderFirstName} ${activeStay.holderLastName}). Debe registrar primero el Check-out (que la envía a En Limpieza) antes de pasarla a Disponible.`,
        },
        { status: 400 }
      );
    }

    // 3. Regla estricta: una habitación en estado OCCUPIED nunca puede saltar manualmente a AVAILABLE ni CLEANING sin Check-out validado
    if (existingRoom.status === 'OCCUPIED') {
      return NextResponse.json(
        {
          error: `Operación bloqueada: la habitación #${existingRoom.roomNumber} figura como Ocupada. No puede pasar a Disponible sin haber validado previamente el Check-out de la estadía (que la envía a En Limpieza).`,
        },
        { status: 400 }
      );
    }

    // 4. Regla estricta para pasar a AVAILABLE (Disponible):
    //    - Si está en RESERVED, no puede liberarse manualmente mientras tenga una reserva confirmada para hoy (debe cancelarse o hacer Check-in).
    //    - Si está en CLEANING, solo procede si no tiene estadía activa (ya validado arriba) y pasa a AVAILABLE tras validar limpieza/Check-out.
    if (status === 'AVAILABLE') {
      if (existingRoom.status === 'RESERVED') {
        const todayLima = getTodayLima();
        const confirmedToday = await prisma.reservation.findFirst({
          where: {
            roomId: id,
            status: 'CONFIRMED',
            checkIn: todayLima,
          },
          select: { code: true },
        });
        if (confirmedToday) {
          return NextResponse.json(
            {
              error: `Operación bloqueada: la habitación #${existingRoom.roomNumber} está Reservada para hoy (${confirmedToday.code}). Debe confirmar Check-in o Cancelar la reserva.`,
            },
            { status: 400 }
          );
        }
      }

      if (existingRoom.status !== 'CLEANING' && existingRoom.status !== 'RESERVED') {
        return NextResponse.json(
          {
            error: `La habitación #${existingRoom.roomNumber} debe pasar primero por Check-out y estado En Limpieza antes de habilitarse como Disponible.`,
          },
          { status: 400 }
        );
      }
    }

    // 5. Regla para pasar a CLEANING manualmente: solo desde AVAILABLE (mantenimiento / limpieza preventiva)
    if (status === 'CLEANING' && existingRoom.status !== 'AVAILABLE') {
      return NextResponse.json(
        {
          error: `Solo se puede enviar manualmente a En Limpieza una habitación que esté Disponible. Si está Ocupada, registre el Check-out en Gestión de Reservas.`,
        },
        { status: 400 }
      );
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
