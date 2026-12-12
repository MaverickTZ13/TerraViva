'use client';

import React from 'react';
import { useCurrency } from '@/context/CurrencyContext';
import { formatPen, formatUsd, penToUsd } from '@/lib/pricing';

interface PriceDisplayProps {
  amountPen: number;
  className?: string;
  subClassName?: string;
  suffix?: string;
  forceExchangeRate?: number;
  align?: 'left' | 'right';
}

/**
 * Componente de precio con cumplimiento estricto del Art. 6° del Código del Consumidor (INDECOPI):
 * Cuando el usuario selecciona USD ($), muestra SIEMPRE debajo el monto equivalente referencial en
 * Soles (PEN) junto con el tipo de cambio aplicado.
 */
export function PriceDisplay({
  amountPen,
  className = 'font-semibold text-charcoal-900',
  subClassName = 'text-xs text-charcoal-700/80',
  suffix = '',
  forceExchangeRate,
  align = 'left',
}: PriceDisplayProps) {
  const { currency, exchangeRate, exchangeRateSource } = useCurrency();
  const rate = forceExchangeRate ?? exchangeRate;

  if (currency === 'PEN') {
    return (
      <span className={`inline-block ${align === 'right' ? 'text-right' : 'text-left'}`}>
        <span className={className}>
          {formatPen(amountPen)}
          {suffix}
        </span>
      </span>
    );
  }

  const usd = penToUsd(amountPen, rate);
  return (
    <span
      className={`inline-flex flex-col ${align === 'right' ? 'items-end text-right' : 'items-start text-left'}`}
    >
      <span className={className}>
        {formatUsd(usd)}
        {suffix}
      </span>
      <span className={subClassName}>
        Ref. {formatPen(amountPen)} (T.C. {exchangeRateSource} S/ {rate.toFixed(3)})
      </span>
    </span>
  );
}
