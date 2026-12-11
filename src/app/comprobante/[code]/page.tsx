'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  Loader2,
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import { VoucherView, type ReservationVoucherData } from '@/components/VoucherView';

function VoucherContent() {
  const params = useParams<{ code: string }>();
  const searchParams = useSearchParams();
  const code = params?.code || '';
  const flowStatus = searchParams.get('flowStatus');
  const flowOrder = searchParams.get('flowOrder');

  const [reservation, setReservation] = useState<ReservationVoucherData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReservation = useCallback(async () => {
    if (!code) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/reservations/${encodeURIComponent(code)}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Comprobante no encontrado.');
      } else {
        setReservation(data.reservation);
      }
    } catch {
      setError('Error al cargar el comprobante.');
    } finally {
      setLoading(false);
    }
  }, [code]);

  useEffect(() => {
    loadReservation();
  }, [loadReservation]);

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-terracotta-600" />
      </div>
    );
  }

  if (error || !reservation) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 text-center">
        <AlertCircle className="mx-auto h-10 w-10 text-red-600" />
        <h1 className="mt-3 font-serif text-2xl font-bold text-charcoal-900">
          Comprobante no encontrado
        </h1>
        <p className="mt-2 text-sm text-charcoal-700">{error}</p>
        <Link
          href="/mi-reserva"
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-charcoal-900 px-4 py-2.5 text-sm font-semibold text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Ir a Mi Reserva
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="no-print mb-4 flex items-center justify-between">
        <Link
          href="/mi-reserva"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-charcoal-700 hover:text-charcoal-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Ir a Mi Reserva
        </Link>
        <Link
          href="/"
          className="text-xs font-semibold text-terracotta-600 hover:underline"
        >
          Volver al inicio
        </Link>
      </div>

      {/* Banners de estado de retorno desde pasarela Flow */}
      {flowStatus === 'paid' && reservation.status !== 'CANCELLED' && (
        <div className="no-print mb-5 flex items-start gap-3 rounded-2xl border border-olive-600/30 bg-olive-50 p-5 text-sm text-olive-900">
          <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-olive-600" />
          <div>
            <p className="font-serif text-lg font-bold text-charcoal-900">
              ¡Pago confirmado en Flow y reserva asegurada!
            </p>
            <p className="mt-1 text-xs leading-relaxed text-charcoal-700">
              Se acreditó tu pago referencial de{' '}
              <strong>S/ {reservation.amountPaidPen.toFixed(2)}</strong> en Flow
              {flowOrder ? ` (Orden Flow #${flowOrder})` : ''}. Tu reserva{' '}
              <strong className="font-mono">{reservation.code}</strong> está oficialmente{' '}
              <strong>CONFIRMADA</strong>. El saldo restante se abona directamente en Recepción al
              momento del Check-in.
            </p>
          </div>
        </div>
      )}

      {(flowStatus === 'pending' || reservation.status === 'PENDING_PAYMENT') && (
        <div className="no-print mb-5 flex flex-col gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <Clock className="mt-0.5 h-6 w-6 shrink-0 text-amber-600" />
            <div>
              <p className="font-bold text-charcoal-900">
                Pago en Flow aún pendiente de confirmación
              </p>
              <p className="mt-1 text-xs text-charcoal-700">
                Tu orden {flowOrder ? `(#${flowOrder}) ` : ''}aún figura como pendiente en la
                pasarela Flow. Si acabas de completar el pago, actualiza el estado en unos segundos.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={loadReservation}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-charcoal-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-charcoal-800"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Actualizar estado
          </button>
        </div>
      )}

      {flowStatus === 'failed' && (
        <div className="no-print mb-5 flex flex-col gap-3 rounded-2xl border border-red-300 bg-red-50 p-5 text-sm text-red-900 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <XCircle className="mt-0.5 h-6 w-6 shrink-0 text-red-600" />
            <div>
              <p className="font-bold text-red-900">
                El pago en Flow fue rechazado o anulado
              </p>
              <p className="mt-1 text-xs text-red-800">
                La reserva {reservation.code} fue cancelada automáticamente y la habitación volvió a
                quedar disponible. Puedes intentar una nueva reserva cuando desees.
              </p>
            </div>
          </div>
          <Link
            href="/habitaciones"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-terracotta-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-terracotta-700"
          >
            Buscar habitaciones
          </Link>
        </div>
      )}

      <VoucherView reservation={reservation} />
    </div>
  );
}

export default function VoucherPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[50vh] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-terracotta-600" />
        </div>
      }
    >
      <VoucherContent />
    </Suspense>
  );
}
