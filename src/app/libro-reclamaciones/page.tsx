import React from 'react';
import Link from 'next/link';
import {
  BookOpenCheck,
  MapPin,
  Clock,
  Phone,
  Scale,
  Building2,
  ShieldCheck,
  ArrowLeft,
} from 'lucide-react';

export default function LibroReclamacionesPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Cabecera Oficial */}
      <div className="overflow-hidden rounded-2xl border border-sand-200 bg-white shadow-sm">
        <div className="border-b border-sand-200 bg-sand-50 px-6 py-6 sm:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-terracotta-600 text-white shadow-sm">
                <BookOpenCheck className="h-6 w-6" />
              </div>
              <div>
                <span className="inline-flex items-center gap-1 rounded-full bg-olive-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-olive-800 ring-1 ring-olive-600/30">
                  Modalidad Física Presencial — INDECOPI
                </span>
                <h1 className="mt-1.5 font-serif text-2xl font-bold text-charcoal-900 sm:text-3xl">
                  Libro de Reclamaciones Físico
                </h1>
                <p className="mt-1 text-xs text-charcoal-700">
                  Tierra Viva Hoteles Perú S.A.C. — RUC 20519482716 • Ley N.° 29571 (Código de
                  Protección y Defensa del Consumidor) y D.S. N.° 011-2011-PCM
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-6 p-6 sm:p-8">
          {/* Aviso principal */}
          <div className="rounded-xl border border-terracotta-500/30 bg-terracotta-50/60 p-5">
            <div className="flex items-start gap-3">
              <Building2 className="mt-0.5 h-5 w-5 shrink-0 text-terracotta-700" />
              <div className="space-y-1.5 text-sm text-charcoal-900">
                <p className="font-bold text-terracotta-800">
                  Este establecimiento cuenta con Libro de Reclamaciones Físico en el local
                </p>
                <p className="text-xs leading-relaxed text-charcoal-800">
                  Conforme a la normativa vigente de protección al consumidor en el Perú,{' '}
                  <strong>Tierra Viva Trujillo</strong> pone a disposición de todos sus huéspedes y
                  consumidores su <strong>Libro de Reclamaciones Físico oficial</strong>{' '}
                  directamente en el mostrador de Recepción del hotel (no se gestiona registro
                  virtual en línea).
                </p>
              </div>
            </div>
          </div>

          {/* Datos de ubicación y horario */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-sand-200 bg-sand-50/70 p-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-charcoal-700">
                <MapPin className="h-4 w-4 text-terracotta-600" />
                Dirección del Local
              </div>
              <p className="mt-2 text-sm font-semibold text-charcoal-900">
                Tierra Viva Trujillo
              </p>
              <p className="mt-0.5 text-xs text-charcoal-700">
                Av. América Sur 2855, Urb. El Golf, Trujillo, La Libertad
              </p>
            </div>

            <div className="rounded-xl border border-sand-200 bg-sand-50/70 p-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-charcoal-700">
                <Clock className="h-4 w-4 text-olive-600" />
                Disponibilidad
              </div>
              <p className="mt-2 text-sm font-semibold text-charcoal-900">
                Atención 24 horas (24/7)
              </p>
              <p className="mt-0.5 text-xs text-charcoal-700">
                Solicítalo de inmediato en el mostrador de Recepción en cualquier horario.
              </p>
            </div>

            <div className="rounded-xl border border-sand-200 bg-sand-50/70 p-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-charcoal-700">
                <Phone className="h-4 w-4 text-terracotta-600" />
                Contacto de Recepción
              </div>
              <p className="mt-2 font-mono text-sm font-semibold text-charcoal-900">
                +51 44 608-410
              </p>
              <p className="mt-0.5 text-xs text-charcoal-700">
                Central de reservas: +51 1 445-8920
              </p>
            </div>
          </div>

          {/* Diferencia legal entre Reclamo y Queja */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-sand-200 bg-white p-4">
              <h2 className="flex items-center gap-2 text-sm font-bold text-charcoal-900">
                <Scale className="h-4 w-4 text-terracotta-600" />
                ¿Qué es un Reclamo?
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-charcoal-700">
                Disconformidad relacionada directamente con los{' '}
                <strong>servicios de hospedaje o productos</strong> contratados (tarifas,
                habitación, facturación o condiciones de la reserva).
              </p>
            </div>

            <div className="rounded-xl border border-sand-200 bg-white p-4">
              <h2 className="flex items-center gap-2 text-sm font-bold text-charcoal-900">
                <Scale className="h-4 w-4 text-olive-600" />
                ¿Qué es una Queja?
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-charcoal-700">
                Disconformidad no relacionada directamente con el servicio contratado, o malestar e
                insatisfacción respecto a la <strong>atención al público</strong> brindada en el
                establecimiento.
              </p>
            </div>
          </div>

          {/* Plazo legal de respuesta */}
          <div className="flex items-start gap-3 rounded-xl border border-olive-600/25 bg-olive-50/70 p-4 text-xs text-olive-900">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-olive-700" />
            <div className="space-y-1">
              <p className="font-bold">
                Garantías y plazo legal de respuesta (Ley N.° 31435)
              </p>
              <p className="leading-relaxed">
                Al registrar tu Hoja de Reclamación en el Libro Físico de Recepción, recibirás en
                el acto una <strong>copia física autocopiativa</strong> como constancia. El hotel
                brindará respuesta formal en un plazo máximo de{' '}
                <strong>15 días hábiles improrrogables</strong> contados desde la fecha de registro.
              </p>
            </div>
          </div>

          {/* Acciones */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-sand-200 pt-5">
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-xl border border-sand-300 bg-white px-4 py-2.5 text-sm font-semibold text-charcoal-900 transition-colors hover:bg-sand-100"
            >
              <ArrowLeft className="h-4 w-4" />
              Volver al inicio
            </Link>
            <Link
              href="/habitaciones"
              className="inline-flex items-center gap-2 rounded-xl bg-terracotta-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-terracotta-700"
            >
              Ver habitaciones disponibles
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
