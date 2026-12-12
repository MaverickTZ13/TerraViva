/**
 * Motor de cálculo tarifario y tributario peruano:
 * - Tasa especial MYPE Hotelera 2026: 10.5% (8% IGV especial Ley N.° 31556 / Ley N.° 32219 + 2.5% IPM Ley N.° 32387).
 * - Exoneración de hospedaje 0% para turistas extranjeros no domiciliados ≤ 60 días (D.L. N.° 919).
 * - Doble moneda referencial INDECOPI Art. 6°.
 * Todos los cálculos se realizan con redondeo exacto a 2 decimales garantizando que:
 * Subtotal + IGV === Total al céntimo.
 */

export const IGV_RATE = 0.105; // 8.0% IGV especial MYPE Hotelera (Ley 31556 / 32219) + 2.5% IPM (Ley 32387)
export const IGV_PERCENT_LABEL = '10.5%';
export const IGV_LEGAL_DETAIL = '10.5% (8% IGV + 2.5% IPM — Leyes N.° 31556 / 32219 / 32387)';
/** Tipo de cambio referencial SUNAT vigente (respaldo si la API SUNAT en vivo no responde) */
export const EXCHANGE_RATE_PEN_PER_USD = 3.477;

export const ADDON_CATALOG = {
  airportTransfer: {
    key: 'airportTransfer',
    name: 'Traslado al aeropuerto (privado)',
    description: 'Recojo o traslado seguro entre aeropuerto y hotel. Servicio gravado con IGV 10.5% (MYPE Hotelera).',
    pricePen: 95.0,
  },
  lateCheckout: {
    key: 'lateCheckout',
    name: 'Late Check-out (hasta las 16:00 h)',
    description: 'Extiende tu salida según disponibilidad. Servicio gravado con IGV 10.5% (MYPE Hotelera).',
    pricePen: 80.0,
  },
} as const;

export const PROMO_CODES: Record<string, { code: string; discountRate: number; label: string }> = {
  BIENVENIDO10: {
    code: 'BIENVENIDO10',
    discountRate: 0.1,
    label: '10% de descuento en hospedaje',
  },
  TIERRAVIVA15: {
    code: 'TIERRAVIVA15',
    discountRate: 0.15,
    label: '15% de descuento especial en hospedaje',
  },
};

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function penToUsd(amountPen: number, exchangeRate = EXCHANGE_RATE_PEN_PER_USD): number {
  return round2(amountPen / exchangeRate);
}

export function formatPen(amount: number): string {
  return `S/ ${round2(amount).toLocaleString('es-PE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatUsd(amountUsd: number): string {
  return `US$ ${round2(amountUsd).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export interface PricingInput {
  pricePerNightPen: number;
  nights: number;
  igvExempt: boolean; // Solo aplica al hospedaje (D.L. N.° 919)
  addonAirportTransfer?: boolean;
  addonLateCheckout?: boolean;
  promoCode?: string | null;
  exchangeRate?: number;
}

export interface PricingBreakdown {
  pricePerNightPen: number;
  nights: number;
  lodgingGrossPen: number;
  promoCode: string | null;
  discountRate: number;
  discountAmountPen: number;
  lodgingSubtotalPen: number;
  lodgingIgvPen: number;
  lodgingTotalPen: number;
  addonsSubtotalPen: number;
  addonsIgvPen: number;
  addonsTotalPen: number;
  totalSubtotalPen: number;
  totalIgvPen: number;
  totalAmountPen: number;
  igvExempt: boolean;
  exchangeRate: number;
}

export function normalizePromoCode(raw?: string | null): { code: string; discountRate: number; label: string } | null {
  if (!raw) return null;
  const key = raw.trim().toUpperCase();
  return PROMO_CODES[key] ?? null;
}

export function calculateReservationPricing(input: PricingInput): PricingBreakdown {
  const nights = Math.max(1, Math.floor(input.nights));
  const pricePerNightPen = round2(input.pricePerNightPen);
  const lodgingGrossPen = round2(pricePerNightPen * nights);

  const promo = normalizePromoCode(input.promoCode);
  const discountRate = promo ? promo.discountRate : 0;
  const discountAmountPen = promo ? round2(lodgingGrossPen * discountRate) : 0;
  const lodgingSubtotalPen = round2(lodgingGrossPen - discountAmountPen);

  // D.L. N.° 919: La exoneración de IGV 0% aplica ÚNICAMENTE al hospedaje.
  const lodgingIgvPen = input.igvExempt ? 0 : round2(lodgingSubtotalPen * IGV_RATE);
  const lodgingTotalPen = round2(lodgingSubtotalPen + lodgingIgvPen);

  // Servicios adicionales (Traslado y Late Check-out): SIEMPRE llevan IGV 10.5% (no exonerados por D.L. 919).
  let addonsSubtotalPen = 0;
  if (input.addonAirportTransfer) {
    addonsSubtotalPen = round2(addonsSubtotalPen + ADDON_CATALOG.airportTransfer.pricePen);
  }
  if (input.addonLateCheckout) {
    addonsSubtotalPen = round2(addonsSubtotalPen + ADDON_CATALOG.lateCheckout.pricePen);
  }
  const addonsIgvPen = round2(addonsSubtotalPen * IGV_RATE);
  const addonsTotalPen = round2(addonsSubtotalPen + addonsIgvPen);

  const totalSubtotalPen = round2(lodgingSubtotalPen + addonsSubtotalPen);
  const totalIgvPen = round2(lodgingIgvPen + addonsIgvPen);
  const totalAmountPen = round2(totalSubtotalPen + totalIgvPen);

  return {
    pricePerNightPen,
    nights,
    lodgingGrossPen,
    promoCode: promo ? promo.code : null,
    discountRate,
    discountAmountPen,
    lodgingSubtotalPen,
    lodgingIgvPen,
    lodgingTotalPen,
    addonsSubtotalPen,
    addonsIgvPen,
    addonsTotalPen,
    totalSubtotalPen,
    totalIgvPen,
    totalAmountPen,
    igvExempt: input.igvExempt,
    exchangeRate:
      typeof input.exchangeRate === 'number' && input.exchangeRate > 0
        ? input.exchangeRate
        : EXCHANGE_RATE_PEN_PER_USD,
  };
}
