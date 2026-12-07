'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Search,
  Calendar,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { VoucherView, type ReservationVoucherData } from '@/components/VoucherView';
import { AdultsOnlyBanner } from '@/components/AdultsOnlyBanner';
import { addDays, getTodayLima } from '@/lib/peru-dates';

function MyReservationContent() {
  const searchParams = useSearchParams();
  const todayLima = getTodayLima();

  const [code, setCode] = useState(searchParams.get('code') || '');
  const [lastName, setLastName] = useState(searchParams.get('lastName') || '');
  const [reservation, setReservation] = useState<ReservationVoucherData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Modificación de fechas
  const [showModify, setShowModify] = useState(false);
  const [newCheckIn, setNewCheckIn] = useState('');
  const [newCheckOut, setNewCheckOut] = useState('');
  const [needsDocForModify, setNeedsDocForModify] = useState(false);
  const [modifyDocType, setModifyDocType] = useState<'DNI' | 'CE' | 'PASSPORT'>('DNI');
  const [modifyDocNumber, setModifyDocNumber] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);

  const performLookup = useCallback(async (c: string, ln: string) => {
    setLoading(true);
    setError('');
    setActionFeedback(null);
    setShowModify(false);
    setConfirmCancel(false);
    try {
      const qs = new URLSearchParams({
        code: c.trim().toUpperCase(),
        lastName: ln.trim(),
      });
      const res = await fetch(`/api/reservations/lookup?${qs.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        setReservation(null);
        setError(data.error || 'Reserva no encontrada.');
      } else {
        setReservation(data.reservation);
        setNewCheckIn(data.reservation.checkIn);
        setNewCheckOut(data.reservation.checkOut);
      }
    } catch {
      setError('Error de conexión al buscar tu reserva.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const initialCode = searchParams.get('code');
    const initialLastName = searchParams.get('lastName');
    if (initialCode && initialLastName) {
      performLookup(initialCode, initialLastName);
    }
  }, [searchParams, performLookup]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !lastName.trim()) {
      setError('Ingrese el Código de confirmación y el Apellido del titular.');
      return;
    }
    performLookup(code, lastName);
  };

  const handleModifyDates = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reservation) return;
    setActionLoading(true);
    setActionFeedback(null);

    try {
      const res = await fetch(`/api/reservations/${encodeURIComponent(reservation.code)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lastName: lastName || reservation.holderLastName,
          checkIn: newCheckIn,
          checkOut: newCheckOut,
          ...(needsDocForModify && modifyDocNumber.trim()
            ? { docType: modifyDocType, docNumber: modifyDocNumber.trim() }
            : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.requiresDocument) {
          setNeedsDocForModify(true);
        }
        setActionFeedback({ type: 'err', text: data.error || 'No se pudo modificar las fechas.' });
      } else {
        setReservation(data.reservation);
        setShowModify(false);
        setNeedsDocForModify(false);
        setModifyDocNumber('');
        setActionFeedback({
          type: 'ok',
          text: data.taxWarning
            ? `${data.message} ${data.taxWarning}`
            : data.message || 'Fechas actualizadas correctamente.',
        });
      }
    } catch {
      setActionFeedback({ type: 'err', text: 'Error de red al modificar fechas.' });
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancelReservation = async () => {
    if (!reservation) return;
    setActionLoading(true);
    setActionFeedback(null);

    try {
      const qs = new URLSearchParams({
        lastName: lastName || reservation.holderLastName,
      });
      const res = await fetch(
        `/api/reservations/${encodeURIComponent(reservation.code)}?${qs.toString()}`,
        { method: 'DELETE' }
      );
      const data = await res.json();
      if (!res.ok) {
        setActionFeedback({ type: 'err', text: data.error || 'No se pudo cancelar la reserva.' });
      } else {
        setReservation(data.reservation);
        setConfirmCancel(false);
        setActionFeedback({
          type: 'ok',
          text: data.message || 'Reserva cancelada correctamente.',
        });
      }
    } catch {
      setActionFeedback({ type: 'err', text: 'Error de red al cancelar la reserva.' });
    } finally {
      setActionLoading(false);
    }
  };

  const demoShortcuts = [
    { code: 'TV-8404', lastName: 'Torres', label: 'Arequipa (BIENVENIDO10)' },
    { code: 'TV-8401', lastName: 'Dupont', label: 'Cusco (Turista D.L. 919)' },
    { code: 'TV-8402', lastName: 'Castillo', label: 'Miraflores (2 adultos)' },
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="no-print mb-6">
        <AdultsOnlyBanner compact />
      </div>

      {/* Buscador de Mi Reserva */}
      <section className="no-print rounded-2xl border border-sand-200 bg-white p-6 shadow-sm">
        <h1 className="font-serif text-3xl font-bold text-charcoal-900">
          Autogestión — Mi Reserva
        </h1>
        <p className="mt-1 text-sm text-charcoal-700">
          Consulta el estado de tu estadía, descarga tu comprobante legal, modifica tus fechas (sujeto a disponibilidad real y regla D.L. N.° 919) o cancela tu reserva.
        </p>

        <form onSubmit={handleSearch} className="mt-5 grid gap-4 sm:grid-cols-12 sm:items-end">
          <div className="sm:col-span-5">
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-charcoal-700">
              Código de Confirmación *
            </label>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="Ej. TV-8404"
              required
              className="w-full rounded-xl border border-sand-300 bg-sand-50 px-3.5 py-2.5 text-sm font-mono font-semibold uppercase focus:border-terracotta-500 focus:bg-white focus:outline-none"
            />
          </div>
          <div className="sm:col-span-5">
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-charcoal-700">
              Apellido del Titular *
            </label>
            <input
              type="text"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder="Ej. Torres"
              required
              className="w-full rounded-xl border border-sand-300 bg-sand-50 px-3.5 py-2.5 text-sm focus:border-terracotta-500 focus:bg-white focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-terracotta-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-terracotta-700 disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              Buscar
            </button>
          </div>
        </form>

        {/* Accesos rápidos de prueba */}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-sand-100 pt-3 text-xs">
          <span className="font-semibold text-charcoal-700">Reservas demo para probar:</span>
          {demoShortcuts.map((s) => (
            <button
              key={s.code}
              type="button"
              onClick={() => {
                setCode(s.code);
                setLastName(s.lastName);
                performLookup(s.code, s.lastName);
              }}
              className="rounded-lg border border-sand-300 bg-sand-50 px-2.5 py-1 font-medium text-charcoal-800 hover:bg-sand-100"
            >
              <span className="font-mono font-bold text-terracotta-700">{s.code}</span> /{' '}
              {s.lastName} <span className="text-charcoal-700/75">({s.label})</span>
            </button>
          ))}
        </div>

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
            {error}
          </div>
        )}
      </section>

      {/* Resultado de la reserva */}
      {reservation && (
        <div className="mt-8 space-y-6">
          {/* Panel de acciones de autogestión */}
          <div className="no-print rounded-2xl border border-sand-200 bg-white p-5 shadow-sm">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-serif text-xl font-bold text-charcoal-900">
                  Acciones sobre tu reserva {reservation.code}
                </h2>
                <p className="text-xs text-charcoal-700">
                  {reservation.status === 'CONFIRMED'
                    ? 'Puedes modificar las fechas o cancelar sin cargos antes del Check-in.'
                    : `Esta reserva se encuentra en estado ${reservation.status} y ya no admite cambios en línea.`}
                </p>
              </div>

              {reservation.status === 'CONFIRMED' && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowModify((v) => !v);
                      setConfirmCancel(false);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-olive-600/40 bg-olive-50 px-4 py-2 text-xs font-bold text-olive-800 hover:bg-olive-100"
                  >
                    <RefreshCw className="h-4 w-4" />
                    Modificar Fechas
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmCancel((v) => !v);
                      setShowModify(false);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-red-300 bg-red-50 px-4 py-2 text-xs font-bold text-red-700 hover:bg-red-100"
                  >
                    <XCircle className="h-4 w-4" />
                    Cancelar Reserva
                  </button>
                </div>
              )}
            </div>

            {actionFeedback && (
              <div
                className={`mt-4 flex items-start gap-2 rounded-xl border px-4 py-3 text-xs font-semibold ${
                  actionFeedback.type === 'ok'
                    ? 'border-olive-600/30 bg-olive-50 text-olive-800'
                    : 'border-red-300 bg-red-50 text-red-800'
                }`}
              >
                {actionFeedback.type === 'ok' ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <span>{actionFeedback.text}</span>
              </div>
            )}

            {/* Formulario de modificación de fechas */}
            {showModify && reservation.status === 'CONFIRMED' && (
              <form
                onSubmit={handleModifyDates}
                className="mt-4 rounded-xl border border-sand-200 bg-sand-50 p-4"
              >
                <p className="mb-3 flex items-center gap-1.5 text-xs font-bold text-charcoal-900">
                  <Calendar className="h-4 w-4 text-terracotta-600" />
                  Elige tus nuevas fechas (se re-validará disponibilidad sin overbooking y regla de 60 días D.L. 919):
                </p>
                <div className="grid gap-3 sm:grid-cols-3 sm:items-end">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-charcoal-800">
                      Nuevo Check-in *
                    </label>
                    <input
                      type="date"
                      min={todayLima}
                      value={newCheckIn}
                      onChange={(e) => {
                        setNewCheckIn(e.target.value);
                        if (newCheckOut <= e.target.value) {
                          setNewCheckOut(addDays(e.target.value, 1));
                        }
                      }}
                      required
                      className="w-full rounded-lg border border-sand-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-charcoal-800">
                      Nuevo Check-out *
                    </label>
                    <input
                      type="date"
                      min={addDays(newCheckIn || todayLima, 1)}
                      value={newCheckOut}
                      onChange={(e) => setNewCheckOut(e.target.value)}
                      required
                      className="w-full rounded-lg border border-sand-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={actionLoading}
                    className="rounded-lg bg-olive-600 px-4 py-2 text-sm font-semibold text-white hover:bg-olive-700 disabled:opacity-50"
                  >
                    {actionLoading ? 'Validando...' : 'Guardar Nuevas Fechas'}
                  </button>
                </div>

                {needsDocForModify && (
                  <div className="mt-3 grid gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-charcoal-800">
                        Tipo de documento (Obligatorio SUNAT &gt; S/ 700) *
                      </label>
                      <select
                        value={modifyDocType}
                        onChange={(e) =>
                          setModifyDocType(e.target.value as 'DNI' | 'CE' | 'PASSPORT')
                        }
                        className="w-full rounded-lg border border-sand-300 bg-white px-3 py-2 text-sm"
                      >
                        <option value="DNI">DNI (8 dígitos)</option>
                        <option value="CE">Carné de Extranjería (CE)</option>
                        <option value="PASSPORT">Pasaporte</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-charcoal-800">
                        Número de documento *
                      </label>
                      <input
                        type="text"
                        value={modifyDocNumber}
                        onChange={(e) => setModifyDocNumber(e.target.value)}
                        placeholder="Ej. 45821930"
                        required
                        className="w-full rounded-lg border border-sand-300 bg-white px-3 py-2 text-sm font-mono"
                      />
                    </div>
                  </div>
                )}
              </form>
            )}

            {/* Confirmación de cancelación */}
            {confirmCancel && reservation.status === 'CONFIRMED' && (
              <div className="mt-4 flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs font-medium text-red-900">
                  ¿Confirmas que deseas cancelar permanentemente la reserva{' '}
                  <strong>{reservation.code}</strong>? Las fechas quedarán liberadas de inmediato.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmCancel(false)}
                    className="rounded-lg border border-sand-300 bg-white px-3 py-1.5 text-xs font-semibold text-charcoal-800"
                  >
                    Mantener reserva
                  </button>
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={handleCancelReservation}
                    className="rounded-lg bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                  >
                    {actionLoading ? 'Cancelando...' : 'Sí, cancelar reserva'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Comprobante legal imprimible */}
          <VoucherView reservation={reservation} />
        </div>
      )}
    </div>
  );
}

export default function MyReservationPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[50vh] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-terracotta-600" />
        </div>
      }
    >
      <MyReservationContent />
    </Suspense>
  );
}
