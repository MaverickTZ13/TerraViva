import { NextResponse } from 'next/server';
import { getLiveUsdPenRate } from '@/lib/exchange-rate';

export async function GET() {
  const fx = await getLiveUsdPenRate();
  return NextResponse.json(fx, {
    headers: {
      'Cache-Control': 'public, max-age=1800',
    },
  });
}
