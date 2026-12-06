import { NextRequest, NextResponse } from 'next/server';
import { normalizePromoCode } from '@/lib/pricing';

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const rawCode = typeof body.code === 'string' ? body.code : '';
    const promo = normalizePromoCode(rawCode);

    if (!promo) {
      return NextResponse.json(
        {
          valid: false,
          error: 'El código promocional no es válido o ha expirado. Prueba con BIENVENIDO10.',
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      valid: true,
      code: promo.code,
      discountRate: promo.discountRate,
      label: promo.label,
    });
  } catch {
    return NextResponse.json(
      { valid: false, error: 'Solicitud inválida.' },
      { status: 400 }
    );
  }
}
