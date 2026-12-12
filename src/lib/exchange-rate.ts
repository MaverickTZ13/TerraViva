import { EXCHANGE_RATE_PEN_PER_USD } from '@/lib/pricing';
import { getTodayLima } from '@/lib/peru-dates';

export interface LiveExchangeRate {
  rate: number;
  buy: number;
  sell: number;
  date: string;
  source: 'SUNAT' | 'MERCADO' | 'REFERENCIAL';
}

let cachedFx: { value: LiveExchangeRate; expiresAt: number } | null = null;

/**
 * Obtiene el tipo de cambio oficial del día (USD -> PEN) desde SUNAT Perú,
 * con respaldo en mercado internacional y caché en memoria de 60 minutos.
 */
export async function getLiveUsdPenRate(): Promise<LiveExchangeRate> {
  const now = Date.now();
  if (cachedFx && cachedFx.expiresAt > now) {
    return cachedFx.value;
  }

  // 1. Fuente oficial SUNAT Perú (tipo de cambio venta del día)
  try {
    const res = await fetch('https://api.apis.net.pe/v1/tipo-cambio-sunat', {
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const data = (await res.json()) as {
        compra?: number;
        venta?: number;
        fecha?: string;
      };
      const sell = Number(data.venta);
      const buy = Number(data.compra);
      if (Number.isFinite(sell) && sell > 2 && sell < 6) {
        const value: LiveExchangeRate = {
          rate: Math.round(sell * 1000) / 1000,
          buy: Number.isFinite(buy) ? Math.round(buy * 1000) / 1000 : sell,
          sell: Math.round(sell * 1000) / 1000,
          date: typeof data.fecha === 'string' && data.fecha ? data.fecha : getTodayLima(),
          source: 'SUNAT',
        };
        cachedFx = { value, expiresAt: now + 60 * 60 * 1000 };
        return value;
      }
    }
  } catch (err) {
    console.error('SUNAT exchange rate fetch failed:', err);
  }

  // 2. Respaldo en vivo (Open Exchange Rates USD/PEN)
  try {
    const res = await fetch('https://open.er-api.com/v6/latest/USD', {
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const data = (await res.json()) as { rates?: { PEN?: number } };
      const pen = Number(data.rates?.PEN);
      if (Number.isFinite(pen) && pen > 2 && pen < 6) {
        const rounded = Math.round(pen * 1000) / 1000;
        const value: LiveExchangeRate = {
          rate: rounded,
          buy: rounded,
          sell: rounded,
          date: getTodayLima(),
          source: 'MERCADO',
        };
        cachedFx = { value, expiresAt: now + 60 * 60 * 1000 };
        return value;
      }
    }
  } catch (err) {
    console.error('Open ER exchange rate fetch failed:', err);
  }

  // 3. Respaldo referencial vigente
  return {
    rate: EXCHANGE_RATE_PEN_PER_USD,
    buy: EXCHANGE_RATE_PEN_PER_USD,
    sell: EXCHANGE_RATE_PEN_PER_USD,
    date: getTodayLima(),
    source: 'REFERENCIAL',
  };
}
