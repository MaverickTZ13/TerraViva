import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getStaffSession, isAdminSession } from '@/lib/auth';

const VALID = new Set(['PENDIENTE', 'EN_PROCESO', 'ATENDIDO']);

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
    const responseNote =
      typeof body.responseNote === 'string' ? body.responseNote.trim() : undefined;

    if (!VALID.has(status)) {
      return NextResponse.json({ error: 'Estado inválido.' }, { status: 400 });
    }

    const existing = await prisma.complaint.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Reclamo o queja no encontrado.' }, { status: 404 });
    }

    // Aislamiento RBAC por sede
    if (
      !isAdminSession(session) &&
      session.locationName &&
      existing.locationName !== session.locationName
    ) {
      return NextResponse.json(
        {
          error:
            'Acceso denegado: este reclamo corresponde a otra sede.',
        },
        { status: 403 }
      );
    }

    const updated = await prisma.complaint.update({
      where: { id },
      data: {
        status,
        ...(responseNote !== undefined ? { responseNote } : {}),
      },
    });

    return NextResponse.json({ complaint: updated });
  } catch (error) {
    console.error('PATCH /api/reception/complaints/[id] error:', error);
    return NextResponse.json(
      { error: 'No se pudo actualizar el reclamo/queja.' },
      { status: 500 }
    );
  }
}
