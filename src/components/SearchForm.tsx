'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { MapPin, Calendar, Users, Search, AlertCircle } from 'lucide-react';
import { addDays, getTodayLima } from '@/lib/peru-dates';

interface SearchFormProps {
  initialLocation?: string;
  initialCheckIn?: string;
  initialCheckOut?: string;
  initialAdults?: number;
  compact?: boolean;
  onSearch?: (params: {
    location: string;
    checkIn: string;
    checkOut: string;
    adults: number;
  }) => void;
}

const LOCATIONS = [
  { slug: 'all', label: 'Todas las sedes (4)' },
  { slug: 'trujillo', label: 'Trujillo' },
  { slug: 'lima-miraflores', label: 'Lima Miraflores' },
  { slug: 'cusco-centro', label: 'Cusco Centro' },
  { slug: 'arequipa', label: 'Arequipa' },
];

export function SearchForm({
  initialLocation = 'all',
  initialCheckIn,
  initialCheckOut,
  initialAdults = 2,
  compact = false,
  onSearch,
}: SearchFormProps) {
  const router = useRouter();
  const todayLima = getTodayLima();

  const [location, setLocation] = useState(initialLocation);
  const [checkIn, setCheckIn] = useState(initialCheckIn || addDays(todayLima, 1));
  const [checkOut, setCheckOut] = useState(initialCheckOut || addDays(todayLima, 3));
  const [adults, setAdults] = useState(Math.max(1, initialAdults));
  const [error, setError] = useState('');

  const handleCheckInChange = (val: string) => {
    setCheckIn(val);
    setError('');
    if (val && checkOut <= val) {
      setCheckOut(addDays(val, 1));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (checkIn < todayLima) {
      setError('La fecha de Check-in no puede ser anterior a hoy.');
      return;
    }
    if (checkOut <= checkIn) {
      setError('La fecha de Check-out debe ser posterior al Check-in.');
      return;
    }
    if (adults < 1) {
      setError('Debe seleccionar al menos 1 huésped adulto (+18).');
      return;
    }

    if (onSearch) {
      onSearch({ location, checkIn, checkOut, adults });
      return;
    }

    const params = new URLSearchParams({
      location,
      checkIn,
      checkOut,
      adults: String(adults),
    });
    router.push(`/habitaciones?${params.toString()}`);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={`rounded-2xl border border-sand-200 bg-white shadow-lg ${
        compact ? 'p-4' : 'p-5 sm:p-6'
      }`}
    >
      <div className="grid gap-4 md:grid-cols-12 md:items-end">
        {/* Sede */}
        <div className="md:col-span-3">
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-charcoal-700">
            <MapPin className="h-3.5 w-3.5 text-terracotta-600" />
            Sede en Perú
          </label>
          <select
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="w-full rounded-xl border border-sand-300 bg-sand-50 px-3 py-2.5 text-sm font-medium text-charcoal-900 focus:border-terracotta-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-terracotta-500/20"
          >
            {LOCATIONS.map((loc) => (
              <option key={loc.slug} value={loc.slug}>
                {loc.label}
              </option>
            ))}
          </select>
        </div>

        {/* Check-in */}
        <div className="md:col-span-3">
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-charcoal-700">
            <Calendar className="h-3.5 w-3.5 text-terracotta-600" />
            Check-in
          </label>
          <input
            type="date"
            min={todayLima}
            value={checkIn}
            onChange={(e) => handleCheckInChange(e.target.value)}
            required
            className="w-full rounded-xl border border-sand-300 bg-sand-50 px-3 py-2.5 text-sm font-medium text-charcoal-900 focus:border-terracotta-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-terracotta-500/20"
          />
        </div>

        {/* Check-out */}
        <div className="md:col-span-3">
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-charcoal-700">
            <Calendar className="h-3.5 w-3.5 text-terracotta-600" />
            Check-out
          </label>
          <input
            type="date"
            min={addDays(checkIn || todayLima, 1)}
            value={checkOut}
            onChange={(e) => {
              setCheckOut(e.target.value);
              setError('');
            }}
            required
            className="w-full rounded-xl border border-sand-300 bg-sand-50 px-3 py-2.5 text-sm font-medium text-charcoal-900 focus:border-terracotta-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-terracotta-500/20"
          />
        </div>

        {/* Huéspedes: SOLO Adultos (+18), mínimo 1, SIN selector de niños */}
        <div className="md:col-span-2">
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-charcoal-700">
            <Users className="h-3.5 w-3.5 text-olive-600" />
            Adultos (+18)
          </label>
          <select
            value={adults}
            onChange={(e) => setAdults(Number(e.target.value))}
            className="w-full rounded-xl border border-sand-300 bg-sand-50 px-3 py-2.5 text-sm font-medium text-charcoal-900 focus:border-terracotta-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-terracotta-500/20"
          >
            <option value={1}>1 Adulto (+18)</option>
            <option value={2}>2 Adultos (+18)</option>
            <option value={3}>3 Adultos (+18)</option>
          </select>
        </div>

        {/* Botón Buscar */}
        <div className="md:col-span-1">
          <button
            type="submit"
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-terracotta-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-terracotta-700"
            title="Buscar habitaciones disponibles"
          >
            <Search className="h-4 w-4" />
            <span className="md:hidden">Buscar disponibilidad</span>
          </button>
        </div>
      </div>

      {/* Aviso explícito +18 debajo del buscador */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-sand-100 pt-2.5 text-xs text-charcoal-700">
        <span>
          <strong className="text-terracotta-700">Política Solo Adultos (+18):</strong> No se admiten menores de edad ni mascotas. Verificación de identidad obligatoria.
        </span>
        <span className="text-olive-700 font-medium">
          Turistas extranjeros (≤60 días): 0% IGV en hospedaje (D.L. N.° 919)
        </span>
      </div>

      {error && (
        <div className="mt-3 flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}
    </form>
  );
}
