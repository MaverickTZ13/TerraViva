'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Loader2, AlertCircle, ArrowLeft } from 'lucide-react';
import { VoucherView, type ReservationVoucherData } from '@/components/VoucherView';

export default function VoucherPage() {
  const params = useParams<{ code: string }>();
  const code = params?.code || '';
  const [reservation, setReservation] = useState<ReservationVoucherData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      setLoading(true);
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
    }
    if (code) load();
  }, [code]);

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
      <VoucherView reservation={reservation} />
    </div>
  );
}
