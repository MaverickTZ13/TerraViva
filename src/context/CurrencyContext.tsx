'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { EXCHANGE_RATE_PEN_PER_USD } from '@/lib/pricing';

export type Currency = 'PEN' | 'USD';

interface CurrencyContextValue {
  currency: Currency;
  setCurrency: (c: Currency) => void;
  exchangeRate: number;
  exchangeRateDate: string;
  exchangeRateSource: string;
}

const CurrencyContext = createContext<CurrencyContextValue>({
  currency: 'PEN',
  setCurrency: () => {},
  exchangeRate: EXCHANGE_RATE_PEN_PER_USD,
  exchangeRateDate: '',
  exchangeRateSource: 'SUNAT',
});

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const [currency, setCurrencyState] = useState<Currency>('PEN');
  const [exchangeRate, setExchangeRate] = useState<number>(EXCHANGE_RATE_PEN_PER_USD);
  const [exchangeRateDate, setExchangeRateDate] = useState<string>('');
  const [exchangeRateSource, setExchangeRateSource] = useState<string>('SUNAT');

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('tv_currency');
      if (saved === 'PEN' || saved === 'USD') {
        setCurrencyState(saved);
      }
    } catch {
      // ignore
    }

    // Obtener el tipo de cambio oficial del día (SUNAT Perú) desde el servidor
    let active = true;
    fetch('/api/exchange-rate')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        const r = Number(data.rate);
        if (Number.isFinite(r) && r > 2 && r < 6) {
          setExchangeRate(r);
          if (typeof data.date === 'string') setExchangeRateDate(data.date);
          if (typeof data.source === 'string') setExchangeRateSource(data.source);
        }
      })
      .catch(() => {
        // Mantener respaldo referencial vigente
      });

    return () => {
      active = false;
    };
  }, []);

  const setCurrency = (next: Currency) => {
    setCurrencyState(next);
    try {
      window.localStorage.setItem('tv_currency', next);
    } catch {
      // ignore
    }
  };

  return (
    <CurrencyContext.Provider
      value={{
        currency,
        setCurrency,
        exchangeRate,
        exchangeRateDate,
        exchangeRateSource,
      }}
    >
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  return useContext(CurrencyContext);
}
