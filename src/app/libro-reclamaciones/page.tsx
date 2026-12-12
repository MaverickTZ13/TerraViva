'use client';

import React, { useState } from 'react';
import {
  BookOpenCheck,
  CheckCircle2,
  AlertCircle,
  Printer,
  Scale,
  Clock,
  Loader2,
} from 'lucide-react';
import { formatDatePE } from '@/lib/peru-dates';

interface SubmittedComplaint {
  id: string;
  code: string;
  type: 'RECLAMO' | 'QUEJA';
  locationName: string;
  reservationCode: string | null;
  fullName: string;
  docType: string;
  docNumber: string;
  email: string;
  phone: string;
  address: string;
  detail: string;
  request: string;
  status: string;
  filedDate: string;
  deadlineDate: string;
}

const LOCATIONS = ['Tierra Viva Trujillo'];

export default function LibroReclamacionesPage() {
  const [type, setType] = useState<'RECLAMO' | 'QUEJA'>('RECLAMO');
  const [locationName, setLocationName] = useState(LOCATIONS[0]);
  const [reservationCode, setReservationCode] = useState('');
  const [fullName, setFullName] = useState('');
  const [docType, setDocType] = useState('DNI');
  const [docNumber, setDocNumber] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [detail, setDetail] = useState('');
  const [requestText, setRequestText] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState<SubmittedComplaint | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/complaints', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type,
          locationName,
          reservationCode,
          fullName,
          docType,
          docNumber,
          email,
          phone,
          address,
          detail,
          request: requestText,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'No se pudo registrar su hoja de reclamación.');
      } else {
        setSubmitted(data.complaint);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch {
      setError('Error de conexión al registrar en el Libro de Reclamaciones.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="print-container overflow-hidden rounded-2xl border border-sand-200 bg-white shadow-sm">
          <div className="border-b border-sand-200 bg-olive-50 px-6 py-5">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-olive-700" />
                <div>
                  <h1 className="font-serif text-2xl font-bold text-charcoal-900">
                    Constancia de Hoja de Reclamación Virtual
                  </h1>
                  <p className="mt-1 text-xs text-charcoal-700">
                    Tierra Viva Hoteles Perú S.A.C. — RUC 20519482716
                  </p>
                </div>
              </div>
              <div className="rounded-xl border-2 border-charcoal-900 bg-white px-4 py-2 text-right">
                <span className="block text-[10px] font-bold uppercase text-charcoal-700">
                  Código Correlativo
                </span>
                <span className="font-mono text-base font-extrabold text-terracotta-700">
                  {submitted.code}
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-4 p-6 text-sm">
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
              <strong>Plazo legal de respuesta (Ley N.° 31435):</strong> El proveedor dará respuesta en un plazo máximo de{' '}
              <strong>15 días hábiles improrrogables</strong>. Fecha de registro:{' '}
              <strong>{formatDatePE(submitted.filedDate)}</strong> — Fecha límite legal:{' '}
              <strong>{formatDatePE(submitted.deadlineDate)}</strong>.
            </div>

            <div className="grid gap-4 rounded-xl bg-sand-50 p-4 text-xs sm:grid-cols-2">
              <p>
                <strong>Tipo registrado:</strong>{' '}
                <span className="rounded bg-charcoal-900 px-2 py-0.5 font-bold text-white">
                  {submitted.type}
                </span>
              </p>
              <p>
                <strong>Sede:</strong> {submitted.locationName}
              </p>
              <p>
                <strong>Consumidor:</strong> {submitted.fullName}
              </p>
              <p>
                <strong>Documento:</strong> {submitted.docType} {submitted.docNumber}
              </p>
              <p>
                <strong>Correo / Teléfono:</strong> {submitted.email} / {submitted.phone}
              </p>
              <p>
                <strong>Domicilio:</strong> {submitted.address}
              </p>
              {submitted.reservationCode && (
                <p>
                  <strong>Código de reserva asociado:</strong> {submitted.reservationCode}
                </p>
              )}
            </div>

            <div className="space-y-2 rounded-xl border border-sand-200 p-4 text-xs">
              <div>
                <strong className="uppercase text-charcoal-700">Detalle:</strong>
                <p className="mt-1 whitespace-pre-wrap text-charcoal-900">{submitted.detail}</p>
              </div>
              <div className="border-t border-sand-100 pt-2">
                <strong className="uppercase text-charcoal-700">Pedido del consumidor:</strong>
                <p className="mt-1 whitespace-pre-wrap text-charcoal-900">{submitted.request}</p>
              </div>
            </div>

            <div className="no-print flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setSubmitted(null);
                  setDetail('');
                  setRequestText('');
                }}
                className="rounded-xl border border-sand-300 bg-white px-4 py-2 text-xs font-semibold text-charcoal-900 hover:bg-sand-100"
              >
                Registrar otra hoja
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 rounded-xl bg-charcoal-900 px-4 py-2 text-xs font-semibold text-white hover:bg-charcoal-800"
              >
                <Printer className="h-4 w-4" />
                Imprimir / Guardar Constancia
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Cabecera Oficial INDECOPI */}
      <div className="rounded-2xl border border-sand-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-terracotta-600 text-white">
              <BookOpenCheck className="h-6 w-6" />
            </div>
            <div>
              <h1 className="font-serif text-3xl font-bold text-charcoal-900">
                Libro de Reclamaciones Virtual
              </h1>
              <p className="mt-1 text-xs text-charcoal-700">
                Conforme al Código de Protección y Defensa del Consumidor (Ley N.° 29571), D.S. N.° 011-2011-PCM y <strong>Ley N.° 31435</strong>.
              </p>
            </div>
          </div>
          <div className="inline-flex items-center gap-2 rounded-xl border border-olive-600/30 bg-olive-50 px-3.5 py-2 text-xs font-bold text-olive-800">
            <Clock className="h-4 w-4 shrink-0" />
            Plazo máximo: 15 días hábiles improrrogables
          </div>
        </div>

        {/* Diferenciación legal explícita entre RECLAMO y QUEJA */}
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setType('RECLAMO')}
            className={`rounded-xl border-2 p-4 text-left transition-all ${
              type === 'RECLAMO'
                ? 'border-terracotta-600 bg-terracotta-50/70'
                : 'border-sand-200 bg-sand-50/50 hover:border-sand-300'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-sm font-extrabold text-charcoal-900">
                <Scale className="h-4 w-4 text-terracotta-600" />
                RECLAMO
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                  type === 'RECLAMO'
                    ? 'bg-terracotta-600 text-white'
                    : 'bg-sand-200 text-charcoal-700'
                }`}
              >
                {type === 'RECLAMO' ? 'Seleccionado' : 'Elegir'}
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-charcoal-700">
              Disconformidad relacionada directamente a los <strong>productos o servicios contratados</strong> (ej. habitación, tarifa, facturación, servicios de hospedaje).
            </p>
          </button>

          <button
            type="button"
            onClick={() => setType('QUEJA')}
            className={`rounded-xl border-2 p-4 text-left transition-all ${
              type === 'QUEJA'
                ? 'border-charcoal-900 bg-sand-100'
                : 'border-sand-200 bg-sand-50/50 hover:border-sand-300'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-sm font-extrabold text-charcoal-900">
                <Scale className="h-4 w-4 text-olive-600" />
                QUEJA
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                  type === 'QUEJA'
                    ? 'bg-charcoal-900 text-white'
                    : 'bg-sand-200 text-charcoal-700'
                }`}
              >
                {type === 'QUEJA' ? 'Seleccionado' : 'Elegir'}
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-charcoal-700">
              Disconformidad <strong>NO relacionada</strong> a los productos o servicios; o malestar/descontento respecto a la <strong>atención al público</strong>.
            </p>
          </button>
        </div>

        {/* Formulario */}
        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-charcoal-800">
                Establecimiento / Sede *
              </label>
              <select
                value={locationName}
                onChange={(e) => setLocationName(e.target.value)}
                className="w-full rounded-lg border border-sand-300 bg-white px-3 py-2 text-sm"
              >
                {LOCATIONS.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-charcoal-800">
                Código de Reserva (opcional)
              </label>
              <input
                type="text"
                value={reservationCode}
                onChange={(e) => setReservationCode(e.target.value.toUpperCase())}
                placeholder="Ej. TV-8402"
                className="w-full rounded-lg border border-sand-300 bg-white px-3 py-2 text-sm font-mono uppercase"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-charcoal-800">
                Nombres y Apellidos del Consumidor *
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                className="w-full rounded-lg border border-sand-300 bg-white px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-charcoal-800">
                Tipo de documento *
              </label>
              <select
                value={docType}
                onChange={(e) => {
                  const nextType = e.target.value;
                  setDocType(nextType);
                  if (nextType === 'DNI') {
                    setDocNumber((prev) => prev.replace(/\D/g, '').slice(0, 8));
                  }
                }}
                className="w-full rounded-lg border border-sand-300 bg-white px-3 py-2 text-sm"
              >
                <option value="DNI">DNI (8 dígitos)</option>
                <option value="CE">Carné de Extranjería</option>
                <option value="PASSPORT">Pasaporte</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-charcoal-800">
                Número de documento *
              </label>
              <input
                type="text"
                inputMode={docType === 'DNI' ? 'numeric' : 'text'}
                pattern={docType === 'DNI' ? '[0-9]*' : undefined}
                maxLength={docType === 'DNI' ? 8 : docType === 'CE' ? 12 : 15}
                value={docNumber}
                onChange={(e) => {
                  const raw = e.target.value;
                  setDocNumber(
                    docType === 'DNI'
                      ? raw.replace(/\D/g, '').slice(0, 8)
                      : raw.replace(/[^A-Za-z0-9-]/g, '').toUpperCase().slice(0, docType === 'CE' ? 12 : 15)
                  );
                }}
                placeholder={docType === 'DNI' ? 'Solo 8 números (ej. 45821930)' : 'Ej. 001234567'}
                required
                className="w-full rounded-lg border border-sand-300 bg-white px-3 py-2 text-sm font-mono"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-charcoal-800">
                Correo electrónico *
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full rounded-lg border border-sand-300 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-charcoal-800">
                Teléfono de contacto (solo números) *
              </label>
              <input
                type="tel"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={15}
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 15))}
                placeholder="987654321"
                required
                className="w-full rounded-lg border border-sand-300 bg-white px-3 py-2 text-sm font-mono"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-charcoal-800">
                Domicilio *
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                required
                className="w-full rounded-lg border border-sand-300 bg-white px-3 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-charcoal-800">
                Detalle del {type} *
              </label>
              <textarea
                rows={4}
                value={detail}
                onChange={(e) => setDetail(e.target.value)}
                required
                placeholder="Describe los hechos con claridad (fecha, servicio, situación ocurrida)..."
                className="w-full rounded-lg border border-sand-300 bg-white px-3 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-charcoal-800">
                Pedido concreto del consumidor *
              </label>
              <textarea
                rows={2}
                value={requestText}
                onChange={(e) => setRequestText(e.target.value)}
                required
                placeholder="Indica qué solución o respuesta solicitas..."
                className="w-full rounded-lg border border-sand-300 bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="rounded-xl bg-sand-50 p-3.5 text-xs text-charcoal-700">
            La formulación del reclamo no impide acudir a otras vías de solución de controversias ni es requisito previo para interponer una denuncia ante el INDECOPI. Tierra Viva Hoteles Perú S.A.C. deberá dar respuesta en un plazo no mayor a{' '}
            <strong>15 días hábiles improrrogables</strong> (Ley N.° 31435).
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800">
              <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-terracotta-600 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-terracotta-700 disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Registrando Hoja de Reclamación...
              </>
            ) : (
              <>
                <BookOpenCheck className="h-4 w-4" />
                Registrar {type} y Emitir Constancia Correlativa
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
