import { NextRequest, NextResponse } from 'next/server';
import { syncReservationWithFlowToken } from '@/lib/flow-sync';

/**
 * Webhook servidor-a-servidor de Flow (urlConfirmation).
 * Flow envía un POST application/x-www-form-urlencoded con el campo `token`.
 * Siempre verificamos el estado directamente con Flow (/payment/getStatus).
 */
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

    if (!token) {
      return NextResponse.json({ ok: false, error: 'Token faltante.' }, { status: 400 });
    }

    const syncRes = await syncReservationWithFlowToken(token);
    if (!syncRes.ok) {
      console.error('Flow confirm sync error:', syncRes.error);
      return NextResponse.json({ ok: false, error: syncRes.error }, { status: 400 });
    }

    return NextResponse.json({
      ok: true,
      code: syncRes.code,
      flowStatus: syncRes.flowStatus,
      flowOrder: syncRes.flowOrder,
    });
  } catch (error) {
    console.error('POST /api/payments/flow/confirm error:', error);
    return NextResponse.json(
      { ok: false, error: 'Error interno al procesar confirmación de Flow.' },
      { status: 500 }
    );
  }
}
