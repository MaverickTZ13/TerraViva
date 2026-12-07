import React from 'react';
import Link from 'next/link';
import { Coffee, Wifi, Clock, MapPin, ArrowRight, ShieldCheck, Sparkles } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import { SearchForm } from '@/components/SearchForm';
import { AdultsOnlyBanner } from '@/components/AdultsOnlyBanner';
import { PriceDisplay } from '@/components/PriceDisplay';
import { addDays, getTodayLima } from '@/lib/peru-dates';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const today = getTodayLima();
  const defaultCheckIn = addDays(today, 1);
  const defaultCheckOut = addDays(today, 3);

  const locations = await prisma.location.findMany({
    include: {
      rooms: {
        select: { basePricePen: true },
      },
    },
    orderBy: { city: 'asc' },
  });

  return (
    <div>
      {/* HERO PRINCIPAL */}
      <section className="relative overflow-hidden bg-charcoal-900">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-35"
          style={{
            backgroundImage:
              "url('https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1800&q=80')",
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-charcoal-900/80 via-charcoal-900/65 to-sand-50" />

        <div className="relative mx-auto max-w-7xl px-4 pb-16 pt-12 sm:px-6 lg:px-8 lg:pt-16">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-sand-100 ring-1 ring-white/25 backdrop-blur-sm">
              <Sparkles className="h-3.5 w-3.5 text-terracotta-100" />
              Hospitalidad Peruana • Exclusivo Adultos (+18)
            </span>

            <h1 className="mt-5 font-serif text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-6xl">
              Descanso sereno en el corazón del Perú
            </h1>

            <p className="mt-4 text-base text-sand-100/90 sm:text-lg">
              Reserva directo en nuestras 4 sedes de Trujillo, Lima Miraflores, Cusco Centro y Arequipa. Ambiente tranquilo y contemporáneo diseñado exclusivamente para huéspedes mayores de 18 años.
            </p>
          </div>

          {/* Aviso transparente obligatorio INDECOPI */}
          <div className="mx-auto mt-6 max-w-4xl">
            <AdultsOnlyBanner />
          </div>

          {/* Buscador funcional */}
          <div className="mx-auto mt-6 max-w-5xl">
            <SearchForm
              initialLocation="all"
              initialCheckIn={defaultCheckIn}
              initialCheckOut={defaultCheckOut}
              initialAdults={1}
            />
          </div>
        </div>
      </section>

      {/* BENEFICIOS INCLUIDOS */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="text-center">
          <span className="text-xs font-bold uppercase tracking-widest text-olive-600">
            Incluido en todas tus estadías
          </span>
          <h2 className="mt-2 font-serif text-3xl font-bold text-charcoal-900">
            Comodidad pensada para el descanso adulto
          </h2>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          <div className="rounded-2xl border border-sand-200 bg-white p-6 shadow-sm">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-terracotta-50 text-terracotta-600">
              <Coffee className="h-6 w-6" />
            </div>
            <h3 className="mt-4 font-serif text-xl font-bold text-charcoal-900">
              Desayuno buffet incluido
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-charcoal-700">
              Café peruano de especialidad, frutas de estación, panes artesanales y estaciones calientes preparadas cada mañana desde las 06:00 h.
            </p>
          </div>

          <div className="rounded-2xl border border-sand-200 bg-white p-6 shadow-sm">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-olive-50 text-olive-600">
              <Wifi className="h-6 w-6" />
            </div>
            <h3 className="mt-4 font-serif text-xl font-bold text-charcoal-900">
              Wi-Fi de alta velocidad
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-charcoal-700">
              Fibra óptica simétrica en todas las habitaciones y áreas comunes, ideal para trabajo remoto, videollamadas y viajes corporativos.
            </p>
          </div>

          <div className="rounded-2xl border border-sand-200 bg-white p-6 shadow-sm">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-sand-200 text-charcoal-900">
              <Clock className="h-6 w-6" />
            </div>
            <h3 className="mt-4 font-serif text-xl font-bold text-charcoal-900">
              Recepción 24/7 y asistencia
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-charcoal-700">
              Equipo bilingüe disponible las 24 horas para check-in seguro, coordinación de traslados al aeropuerto y validación de beneficios tributarios.
            </p>
          </div>
        </div>
      </section>

      {/* VISTA PREVIA DE LAS 4 SEDES */}
      <section className="border-t border-sand-200 bg-sand-100/70 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-terracotta-600">
                Nuestros Destinos en Perú
              </span>
              <h2 className="mt-2 font-serif text-3xl font-bold text-charcoal-900">
                4 Sedes Exclusivas Solo Adultos (+18)
              </h2>
            </div>
            <Link
              href={`/habitaciones?location=all&checkIn=${defaultCheckIn}&checkOut=${defaultCheckOut}&adults=1`}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-terracotta-600 hover:text-terracotta-700"
            >
              Ver todas las habitaciones disponibles
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {locations.map((loc) => {
              const minPrice =
                loc.rooms.length > 0
                  ? Math.min(...loc.rooms.map((r) => r.basePricePen))
                  : 0;
              return (
                <div
                  key={loc.id}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-sand-200 bg-white shadow-sm transition-shadow hover:shadow-md"
                >
                  <div className="relative h-48 overflow-hidden bg-sand-200">
                    <img
                      src={loc.imageUrl}
                      alt={loc.name}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <span className="absolute left-3 top-3 rounded-full bg-charcoal-900/80 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
                      Solo Adultos +18
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-center gap-1 text-xs font-medium text-terracotta-600">
                      <MapPin className="h-3.5 w-3.5" />
                      {loc.city}
                    </div>
                    <h3 className="mt-1 font-serif text-lg font-bold text-charcoal-900">
                      {loc.name}
                    </h3>
                    <p className="mt-2 flex-1 text-xs leading-relaxed text-charcoal-700">
                      {loc.description}
                    </p>

                    <div className="mt-4 flex items-end justify-between border-t border-sand-100 pt-3">
                      <div>
                        <span className="block text-[11px] text-charcoal-700/75">
                          Desde / noche
                        </span>
                        <PriceDisplay
                          amountPen={minPrice}
                          className="text-base font-bold text-charcoal-900"
                        />
                      </div>
                      <Link
                        href={`/habitaciones?location=${loc.slug}&checkIn=${defaultCheckIn}&checkOut=${defaultCheckOut}&adults=1`}
                        className="inline-flex items-center gap-1 rounded-lg bg-olive-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-olive-700"
                      >
                        Explorar
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* BLOQUE PROMOCIÓN Y TRANSPARENCIA TRIBUTARIA */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-6 rounded-2xl border border-sand-200 bg-white p-6 shadow-sm md:grid-cols-2 md:p-8">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-olive-50 px-3 py-1 text-xs font-semibold text-olive-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              Cumplimiento SUNAT • INDECOPI • MINCETUR
            </span>
            <h3 className="mt-3 font-serif text-2xl font-bold text-charcoal-900">
              Reserva con total transparencia legal y tributaria
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-charcoal-700">
              Emitimos Boleta de Venta, Factura con RUC y Factura de Exportación (D.L. N.° 919) con 0% de IGV en hospedaje para turistas extranjeros no domiciliados con permanencia de hasta 60 días calendario.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link
                href="/mi-reserva"
                className="rounded-xl border border-sand-300 bg-sand-50 px-4 py-2 text-sm font-semibold text-charcoal-900 hover:bg-sand-100"
              >
                Gestionar Mi Reserva
              </Link>
              <Link
                href="/recepcion"
                className="rounded-xl bg-charcoal-900 px-4 py-2 text-sm font-semibold text-white hover:bg-charcoal-800"
              >
                Acceso Recepción
              </Link>
            </div>
          </div>

          <div className="flex flex-col justify-center rounded-xl border border-terracotta-500/20 bg-terracotta-50/70 p-6">
            <p className="text-xs font-bold uppercase tracking-wider text-terracotta-700">
              Código Promocional Activo
            </p>
            <p className="mt-1 font-serif text-2xl font-bold text-charcoal-900">
              10% de descuento en tu hospedaje
            </p>
            <p className="mt-1.5 text-sm text-charcoal-700">
              Usa el cupón <code className="rounded bg-white px-2 py-0.5 font-mono font-bold text-terracotta-700 ring-1 ring-terracotta-500/30">BIENVENIDO10</code> en el checkout para ahorrar en tu tarifa de alojamiento en cualquiera de nuestras 4 sedes.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
