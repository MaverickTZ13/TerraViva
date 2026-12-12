'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Building2, CalendarCheck2, ShieldCheck, Menu, X } from 'lucide-react';
import { useCurrency } from '@/context/CurrencyContext';

export function Navbar() {
  const { currency, setCurrency, exchangeRate, exchangeRateDate, exchangeRateSource } =
    useCurrency();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  const navLinkClass = (href: string) =>
    `inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
      pathname === href
        ? 'bg-sand-200 text-charcoal-900'
        : 'text-charcoal-700 hover:bg-sand-100 hover:text-charcoal-900'
    }`;

  return (
    <header className="no-print sticky top-0 z-40 border-b border-sand-200 bg-white/95 backdrop-blur-md">
      {/* Franja superior informativa INDECOPI */}
      <div className="bg-charcoal-900 px-4 py-1.5 text-center text-xs text-sand-100">
        <span className="font-semibold text-terracotta-100">
          Hotel Exclusivo para Adultos (+18)
        </span>{' '}
        — No se admiten menores de edad ni mascotas •{' '}
        <span className="text-sand-300">
          T.C. {exchangeRateSource === 'SUNAT' ? 'SUNAT' : 'referencial'} ({exchangeRateDate}): 1 USD = S/{' '}
          {exchangeRate.toFixed(3)}
        </span>
      </div>

      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-terracotta-600 text-white shadow-sm">
            <Building2 className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <span className="block font-serif text-lg font-bold tracking-tight text-charcoal-900">
              Tierra Viva Hoteles
            </span>
            <span className="block text-[11px] font-medium uppercase tracking-wider text-olive-600">
              Perú • Solo Adultos (+18)
            </span>
          </div>
        </Link>

        {/* Desktop nav */}
        <div className="hidden items-center gap-3 md:flex">
          <nav className="flex items-center gap-1">
            <Link href="/habitaciones" className={navLinkClass('/habitaciones')}>
              Habitaciones
            </Link>
            <Link href="/mi-reserva" className={navLinkClass('/mi-reserva')}>
              <CalendarCheck2 className="h-4 w-4 text-terracotta-600" />
              Mi Reserva
            </Link>
            <Link href="/recepcion" className={navLinkClass('/recepcion')}>
              <ShieldCheck className="h-4 w-4 text-olive-600" />
              Panel de Recepción
            </Link>
          </nav>

          {/* Selector global de moneda (PEN / USD) */}
          <div
            className="flex items-center rounded-lg border border-sand-300 bg-sand-50 p-0.5 text-xs font-semibold"
            role="group"
            aria-label="Selector global de moneda"
          >
            <button
              type="button"
              onClick={() => setCurrency('PEN')}
              className={`rounded-md px-2.5 py-1.5 transition-colors ${
                currency === 'PEN'
                  ? 'bg-terracotta-600 text-white shadow-sm'
                  : 'text-charcoal-700 hover:text-charcoal-900'
              }`}
            >
              PEN S/
            </button>
            <button
              type="button"
              onClick={() => setCurrency('USD')}
              className={`rounded-md px-2.5 py-1.5 transition-colors ${
                currency === 'USD'
                  ? 'bg-terracotta-600 text-white shadow-sm'
                  : 'text-charcoal-700 hover:text-charcoal-900'
              }`}
            >
              USD $
            </button>
          </div>
        </div>

        {/* Mobile menu button */}
        <div className="flex items-center gap-2 md:hidden">
          <div className="flex items-center rounded-lg border border-sand-300 bg-sand-50 p-0.5 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => setCurrency('PEN')}
              className={`rounded px-2 py-1 ${
                currency === 'PEN' ? 'bg-terracotta-600 text-white' : 'text-charcoal-700'
              }`}
            >
              S/
            </button>
            <button
              type="button"
              onClick={() => setCurrency('USD')}
              className={`rounded px-2 py-1 ${
                currency === 'USD' ? 'bg-terracotta-600 text-white' : 'text-charcoal-700'
              }`}
            >
              US$
            </button>
          </div>
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            className="rounded-lg border border-sand-200 p-2 text-charcoal-800"
            aria-label="Abrir menú"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {menuOpen && (
        <div className="border-t border-sand-200 bg-white px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1">
            <Link
              href="/habitaciones"
              onClick={() => setMenuOpen(false)}
              className={navLinkClass('/habitaciones')}
            >
              Habitaciones disponibles
            </Link>
            <Link
              href="/mi-reserva"
              onClick={() => setMenuOpen(false)}
              className={navLinkClass('/mi-reserva')}
            >
              <CalendarCheck2 className="h-4 w-4 text-terracotta-600" />
              Mi Reserva
            </Link>
            <Link
              href="/recepcion"
              onClick={() => setMenuOpen(false)}
              className={navLinkClass('/recepcion')}
            >
              <ShieldCheck className="h-4 w-4 text-olive-600" />
              Panel de Recepción
            </Link>
            <Link
              href="/libro-reclamaciones"
              onClick={() => setMenuOpen(false)}
              className={navLinkClass('/libro-reclamaciones')}
            >
              Libro de Reclamaciones (Físico)
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
