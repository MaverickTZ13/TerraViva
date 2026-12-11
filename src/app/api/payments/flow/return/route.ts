import { NextRequest, NextResponse } from 'next/server';
import { resolvePublicOrigin } from '@/lib/flow';
import { syncReservationWithFlowToken } from '@/lib/flow-sync';

/**
 * URL de retorno del usuario desde Flow (urlReturn).
 * Flow redirige el navegador del cliente mediante POST (application/x-www-form-urlencoded)
 * enviando el campo `token`. También soportamos GET por compatibilidad.
 */
async function handleReturn(request: NextRequest, token: string) {
  const origin = resolvePublicOrigin(request);

  if (!token) {
    return NextResponse.redirect(`${origin}/mi-reserva?flowError=missing_token`, 303);
  }

  const syncRes = await syncReservationWithFlowToken(token);
  if (!syncRes.ok) {
    const fallbackUrl = syncRes.code
      ? `${origin}/comprobante/${encodeURIComponent(syncRes.code)}?flowStatus=pending`
      : `${origin}/mi-reserva?flowError=verify_failed`;
    return NextResponse.redirect(fallbackUrl, 303);
  }

  const targetUrl = `${origin}/comprobante/${encodeURIComponent(syncRes.code)}?flowStatus=${syncRes.flowStatus}&flowOrder=${syncRes.flowOrder}`;
  return NextResponse.redirect(targetUrl, 303);
}

export async function POST(request: NextRequest) {
  try {
    let token = '';
    const contentType = request.headers.get('content-type') || '';

    if (contentType.includes('application/json')) {
      const json = (await request.json()) as Record<string, unknown>;
      token = String(json.token || '').trim();
    } else {
      const rawBody = await request.text();
      const formParams = new URLSearchParams(rawBody);
      token = String(formParams.get('token') || '').trim();
    }

    return await handleReturn(request, token);
  } catch (error) {
    console.error('POST /api/payments/flow/return error:', error);
    const origin = resolvePublicOrigin(request);
    return NextResponse.redirect(`${origin}/mi-reserva?flowError=internal`, 303);
  }
}

export async function GET(request: NextRequest) {
  const token = String(request.nextUrl.searchParams.get('token') || '').trim();
  return await handleReturn(request, token);
}
