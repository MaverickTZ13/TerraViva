'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { EXCHANGE_RATE_PEN_PER_USD } from '@/lib/pricing';

export type Currency = 'PEN' | 'USD';

interface CurrencyContextValue {
  currency: Currency;
  setCurrency: (c: Currency) => void;
  exchangeRate: number;
}

const CurrencyContext = createContext<CurrencyContextValue>({
  currency: 'PEN',
  setCurrency: () => {},
  exchangeRate: EXCHANGE_RATE_PEN_PER_USD,
});

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const [currency, setCurrencyState] = useState<Currency>('PEN');

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('tv_currency');
      if (saved === 'PEN' || saved === 'USD') {
        setCurrencyState(saved);
      }
    } catch {
      // ignore
    }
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
      value={{ currency, setCurrency, exchangeRate: EXCHANGE_RATE_PEN_PER_USD }}
    >
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  return useContext(CurrencyContext);
}
