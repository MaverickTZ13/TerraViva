'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  MapPin,
  Users,
  Check,
  AlertCircle,
  Loader2,
  ArrowRight,
  BedDouble,
} from 'lucide-react';
import { SearchForm } from '@/components/SearchForm';
import { AdultsOnlyBanner } from '@/components/AdultsOnlyBanner';
import { PriceDisplay } from '@/components/PriceDisplay';
import { addDays, formatDatePE, getTodayLima } from '@/lib/peru-dates';

interface AvailableRoom {
  id: string;
  roomNumber: string;
  name: string;
  category: string;
  description: string;
  maxCapacity: number;
  basePricePen: number;
  amenities: string[];
  imageUrl: string;
  location: {
    id: string;
    slug: string;
    name: string;
    city: string;
    address: string;
  };
  pricing: {
    nights: number;
    lodgingSubtotalPen: number;
    lodgingIgvPen: number;
    totalAmountPen: number;
  };
}

function RoomsCatalogContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const today = getTodayLima();

  const location = 'trujillo';
  const checkIn = searchParams.get('checkIn') || addDays(today, 1);
  const checkOut = searchParams.get('checkOut') || addDays(today, 3);
  const adults = Math.max(1, Number(searchParams.get('adults') || '1'));

  const [rooms, setRooms] = useState<AvailableRoom[]>([]);
  const [nights, setNights] = useState<number>(2);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [floorFilter, setFloorFilter] = useState<string>('ALL');

  const fetchRooms = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams({
        location,
        checkIn,
        checkOut,
        adults: String(adults),
      });
      const res = await fetch(`/api/rooms/available?${qs.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'No se pudo consultar la disponibilidad.');
        setRooms([]);
      } else {
        setRooms(data.rooms || []);
        setNights(data.nights || 1);
      }
    } catch {
      setError('Error de conexión al consultar habitaciones disponibles.');
    } finally {
      setLoading(false);
    }
  }, [location, checkIn, checkOut, adults]);

  useEffect(() => {
    fetchRooms();
  }, [fetchRooms]);

  const handleSearch = (next: {
    location: string;
    checkIn: string;
    checkOut: string;
    adults: number;
  }) => {
    const qs = new URLSearchParams({
      location: next.location,
      checkIn: next.checkIn,
      checkOut: next.checkOut,
      adults: String(next.adults),
    });
    router.push(`/habitaciones?${qs.toString()}`);
  };

  const filteredRooms = rooms.filter((r) => {
    if (categoryFilter !== 'ALL' && r.category !== categoryFilter) return false;
    if (floorFilter !== 'ALL' && !r.roomNumber.startsWith(floorFilter)) return false;
    return true;
  });

  const categoryLabels: Record<string, string> = {
    ALL: 'Todas',
    SIMPLE: 'Simple',
    DOBLE: 'Doble',
    MATRIMONIAL: 'Matrimonial',
    SUITE: 'Suite',
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6">
        <AdultsOnlyBanner compact />
      </div>

      {/* Buscador superior */}
      <SearchForm
        key={`${location}-${checkIn}-${checkOut}-${adults}`}
        initialLocation={location}
        initialCheckIn={checkIn}
        initialCheckOut={checkOut}
        initialAdults={adults}
        compact
        onSearch={handleSearch}
      />

      {/* Cabecera de resultados y filtros de categoría */}
      <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-serif text-2xl font-bold text-charcoal-900 sm:text-3xl">
            Habitaciones Disponibles
          </h1>
          <p className="mt-1 text-sm text-charcoal-700">
            Del <strong>{formatDatePE(checkIn)}</strong> al{' '}
            <strong>{formatDatePE(checkOut)}</strong> ({nights}{' '}
            {nights === 1 ? 'noche' : 'noches'}) •{' '}
            <strong>
              {adults} {adults === 1 ? 'adulto (+18)' : 'adultos (+18)'}
            </strong>{' '}
            — Mostrando únicamente disponibilidad real sin overbooking.
          </p>
        </div>

        <div className="flex flex-col items-start gap-2 sm:items-end">
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(categoryLabels).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setCategoryFilter(key)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  categoryFilter === key
                    ? 'bg-charcoal-900 text-white'
                    : 'border border-sand-300 bg-white text-charcoal-700 hover:bg-sand-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-charcoal-700">Piso:</span>
            {(['ALL', '1', '2', '3', '4', '5'] as const).map((fl) => (
              <button
                key={fl}
                type="button"
                onClick={() => setFloorFilter(fl)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  floorFilter === fl
                    ? 'bg-olive-600 text-white'
                    : 'border border-sand-300 bg-white text-charcoal-700 hover:bg-sand-100'
                }`}
              >
                {fl === 'ALL' ? 'Todos' : `Piso ${fl}`}
              </button>
            ))}
            <span className="ml-1 text-[11px] font-medium text-charcoal-700">
              ({filteredRooms.length} disponibles)
            </span>
          </div>
        </div>
      </div>

      {/* Estados */}
      {loading && (
        <div className="mt-12 flex flex-col items-center justify-center py-12 text-charcoal-700">
          <Loader2 className="h-8 w-8 animate-spin text-terracotta-600" />
          <p className="mt-3 text-sm">Verificando disponibilidad real en Tierra Viva Trujillo (20 habitaciones)...</p>
        </div>
      )}

      {!loading && error && (
        <div className="mt-8 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          <div>
            <p className="font-semibold">No se pudo completar la búsqueda</p>
            <p className="mt-1">{error}</p>
          </div>
        </div>
      )}

      {!loading && !error && filteredRooms.length === 0 && (
        <div className="mt-8 rounded-2xl border border-sand-200 bg-white p-10 text-center">
          <BedDouble className="mx-auto h-10 w-10 text-sand-400" />
          <h2 className="mt-3 font-serif text-xl font-bold text-charcoal-900">
            No encontramos habitaciones disponibles con esos criterios
          </h2>
          <p className="mt-2 text-sm text-charcoal-700">
            Prueba cambiando las fechas, eligiendo otro piso o ajustando la categoría de habitación en Tierra Viva Trujillo.
          </p>
        </div>
      )}

      {/* Lista de tarjetas de habitaciones */}
      {!loading && !error && filteredRooms.length > 0 && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          {filteredRooms.map((room) => (
            <article
              key={room.id}
              className="flex flex-col overflow-hidden rounded-2xl border border-sand-200 bg-white shadow-sm transition-shadow hover:shadow-md sm:flex-row"
            >
              {/* Foto real */}
              <div className="relative h-56 shrink-0 bg-sand-200 sm:h-auto sm:w-56">
                <img
                  src={room.imageUrl}
                  alt={room.name}
                  className="h-full w-full object-cover"
                />
                <span className="absolute left-3 top-3 rounded-full bg-charcoal-900/85 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                  {categoryLabels[room.category] || room.category}
                </span>
                <span className="absolute bottom-3 left-3 rounded-lg bg-white/95 px-2 py-0.5 font-mono text-[11px] font-bold text-charcoal-900 shadow-sm">
                  Piso {room.roomNumber.charAt(0)} • Hab. #{room.roomNumber}
                </span>
              </div>

              {/* Detalle y desglose en tiempo real */}
              <div className="flex flex-1 flex-col justify-between p-5">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-terracotta-600">
                      <MapPin className="h-3.5 w-3.5" />
                      {room.location.name}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-olive-50 px-2.5 py-0.5 text-xs font-semibold text-olive-700">
                      <Users className="h-3.5 w-3.5" />
                      Máx. {room.maxCapacity}{' '}
                      {room.maxCapacity === 1 ? 'adulto (+18)' : 'adultos (+18)'}
                    </span>
                  </div>

                  <h2 className="mt-1.5 font-serif text-xl font-bold text-charcoal-900">
                    {room.name}
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-charcoal-700">
                    {room.description}
                  </p>

                  {/* Amenidades */}
                  <ul className="mt-3 grid grid-cols-2 gap-x-2 gap-y-1 text-[11px] text-charcoal-700">
                    {room.amenities.slice(0, 6).map((item) => (
                      <li key={item} className="flex items-center gap-1">
                        <Check className="h-3 w-3 shrink-0 text-olive-600" />
                        <span className="truncate">{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Desglose en tiempo real */}
                <div className="mt-4 rounded-xl border border-sand-200 bg-sand-50 p-3.5">
                  <div className="flex items-baseline justify-between text-xs text-charcoal-700">
                    <span>Precio por noche</span>
                    <PriceDisplay
                      amountPen={room.basePricePen}
                      className="font-semibold text-charcoal-900"
                      align="right"
                    />
                  </div>
                  <div className="mt-1.5 flex items-baseline justify-between text-xs text-charcoal-700">
                    <span>
                      Subtotal ({room.pricing.nights}{' '}
                      {room.pricing.nights === 1 ? 'noche' : 'noches'})
                    </span>
                    <PriceDisplay
                      amountPen={room.pricing.lodgingSubtotalPen}
                      className="font-medium text-charcoal-800"
                      align="right"
                    />
                  </div>
                  <div className="mt-1 flex items-baseline justify-between text-xs text-charcoal-700">
                    <span>IGV MYPE Hotel (10.5%)*</span>
                    <PriceDisplay
                      amountPen={room.pricing.lodgingIgvPen}
                      className="font-medium text-charcoal-800"
                      align="right"
                    />
                  </div>
                  <div className="mt-2 flex items-center justify-between border-t border-sand-200 pt-2">
                    <div>
                      <span className="block text-xs font-bold text-charcoal-900">
                        Total estimado
                      </span>
                      <span className="block text-[10px] text-olive-700">
                        *0% IGV en checkout para turistas (D.L. 919)
                      </span>
                      <span className="mt-0.5 block text-[10px] font-semibold text-amber-800">
                        Tarifa No Reembolsable • Sin devolución (permite cambiar fechas)
                      </span>
                    </div>
                    <PriceDisplay
                      amountPen={room.pricing.totalAmountPen}
                      className="text-lg font-bold text-terracotta-700"
                      align="right"
                    />
                  </div>
                </div>

                <div className="mt-4 flex justify-end">
                  <Link
                    href={`/checkout?roomId=${room.id}&checkIn=${checkIn}&checkOut=${checkOut}&adults=${adults}`}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-terracotta-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-terracotta-700"
                  >
                    Reservar esta habitación
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export default function RoomsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[50vh] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-terracotta-600" />
        </div>
      }
    >
      <RoomsCatalogContent />
    </Suspense>
  );
}
