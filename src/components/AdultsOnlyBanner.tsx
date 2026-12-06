import React from 'react';
import { ShieldAlert, Ban } from 'lucide-react';

interface AdultsOnlyBannerProps {
  compact?: boolean;
  className?: string;
}

/**
 * Aviso transparente obligatorio (Código del Consumidor - INDECOPI).
 */
export function AdultsOnlyBanner({ compact = false, className = '' }: AdultsOnlyBannerProps) {
  if (compact) {
    return (
      <div
        className={`flex flex-wrap items-center justify-center gap-2 rounded-lg border border-terracotta-500/30 bg-terracotta-50 px-3 py-2 text-xs font-medium text-terracotta-700 ${className}`}
      >
        <ShieldAlert className="h-4 w-4 shrink-0 text-terracotta-600" />
        <span>
          <strong>Hotel Exclusivo para Adultos (+18)</strong> — No se admiten menores de edad ni mascotas.
        </span>
      </div>
    );
  }

  return (
    <div
      className={`rounded-xl border border-terracotta-500/30 bg-terracotta-50/90 px-4 py-3 text-sm text-charcoal-900 shadow-sm ${className}`}
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-terracotta-600" />
          <div>
            <p className="font-semibold text-terracotta-700">
              Hotel Exclusivo para Adultos (+18) — No se admiten menores de edad ni mascotas
            </p>
            <p className="text-xs text-charcoal-700">
              Aviso transparente conforme al Código de Protección y Defensa del Consumidor (INDECOPI) y Ley N.° 30802. Todos los huéspedes deben acreditar mayoría de edad (+18) con documento de identidad físico al Check-in.
            </p>
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 self-start rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-terracotta-700 ring-1 ring-terracotta-500/30 sm:self-center">
          <Ban className="h-3.5 w-3.5" />
          +18 • Sin Mascotas
        </span>
      </div>
    </div>
  );
}
