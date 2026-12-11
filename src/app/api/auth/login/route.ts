import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { AUTH_COOKIE_NAME, hashPassword, signSessionToken } from '@/lib/auth';

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Ingrese correo y contraseña.' },
        { status: 400 }
      );
    }

    const user = await prisma.staffUser.findUnique({
      where: { email },
      include: { location: true },
    });

    if (!user || user.passwordHash !== hashPassword(password)) {
      return NextResponse.json(
        { error: 'Credenciales inválidas. Verifique el correo y contraseña de acceso.' },
        { status: 401 }
      );
    }

    const locationId = user.role === 'ADMIN' ? null : user.locationId ?? null;
    const locationSlug = user.role === 'ADMIN' ? null : user.location?.slug ?? null;
    const locationName = user.role === 'ADMIN' ? null : user.location?.name ?? null;

    const token = signSessionToken({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      locationId,
      locationSlug,
      locationName,
    });

    const response = NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        locationId,
        locationSlug,
        locationName,
      },
    });

    response.cookies.set(AUTH_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 12,
    });

    return response;
  } catch (error) {
    console.error('POST /api/auth/login error:', error);
    return NextResponse.json(
      { error: 'Error al iniciar sesión.' },
      { status: 500 }
    );
  }
}
