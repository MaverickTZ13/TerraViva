import React from 'react';
import Link from 'next/link';
import { BookOpenCheck, ShieldAlert, Building2, Phone, MapPin } from 'lucide-react';

export function Footer() {
  return (
    <footer className="no-print mt-16 border-t border-sand-200 bg-charcoal-900 text-sand-100">
      {/* Banner permanente y obligatorio contra ESNNA (Ley N.° 30802 / Ley N.° 29408) */}
      <div className="border-b border-terracotta-600/40 bg-terracotta-700/95 px-4 py-4">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-amber-200" />
            <div>
              <p className="text-sm font-bold uppercase tracking-wide text-white">
                Rechazamos y combatimos la Explotación Sexual de Niñas, Niños y Adolescentes (ESNNA)
              </p>
              <p className="text-xs text-sand-100/90">
                Cumplimiento obligatorio de la Ley N.° 30802 y Ley N.° 29408 (Ley General de Turismo). Tierra Viva Hoteles opera bajo modalidad exclusiva Solo Adultos (+18) y exige la verificación física del documento de identidad de todos los huéspedes al momento del ingreso. Toda conducta ilícita es denunciada de inmediato ante la Policía Nacional del Perú y el Ministerio Público.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-4 lg:px-8">
        <div>
          <div className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-terracotta-500" />
            <span className="font-serif text-lg font-bold text-white">
              Tierra Viva Hoteles
            </span>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-sand-300">
            Hospitalidad peruana contemporánea en Trujillo, Lima Miraflores, Cusco Centro y Arequipa. Operación exclusiva Solo Adultos (+18), sin admisión de menores de edad ni mascotas.
          </p>
          <p className="mt-3 text-xs text-sand-400">
            RUC 20519482716 — Tierra Viva Hoteles Perú S.A.C.
          </p>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-sand-300">
            Nuestras Sedes
          </h3>
          <ul className="mt-3 space-y-2 text-xs text-sand-200">
            <li className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-terracotta-500" />
              <Link href="/habitaciones?location=trujillo" className="hover:text-white">
                Trujillo — Urb. El Golf
              </Link>
            </li>
            <li className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-terracotta-500" />
              <Link href="/habitaciones?location=lima-miraflores" className="hover:text-white">
                Lima Miraflores — Calle Inclán
              </Link>
            </li>
            <li className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-terracotta-500" />
              <Link href="/habitaciones?location=cusco-centro" className="hover:text-white">
                Cusco Centro — Calle Cruz Verde
              </Link>
            </li>
            <li className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-terracotta-500" />
              <Link href="/habitaciones?location=arequipa" className="hover:text-white">
                Arequipa — Calle Jerusalén
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-sand-300">
            Accesos y Normativa
          </h3>
          <ul className="mt-3 space-y-2 text-xs text-sand-200">
            <li>
              <Link href="/habitaciones" className="hover:text-white">
                Buscador de Habitaciones (+18)
              </Link>
            </li>
            <li>
              <Link href="/mi-reserva" className="hover:text-white">
                Autogestión — Mi Reserva
              </Link>
            </li>
            <li>
              <Link href="/recepcion" className="hover:text-white">
                Panel Administrativo de Recepción
              </Link>
            </li>
            <li className="flex items-center gap-1.5 text-sand-300">
              <Phone className="h-3.5 w-3.5 text-terracotta-500" />
              Central 24/7: +51 1 445-8920
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-sand-300">
            Protección al Consumidor (INDECOPI)
          </h3>
          <Link
            href="/libro-reclamaciones"
            className="mt-3 flex items-center gap-3 rounded-xl border border-sand-300/30 bg-white/10 p-3.5 transition-colors hover:bg-white/15"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-terracotta-600 text-white">
              <BookOpenCheck className="h-6 w-6" />
            </div>
            <div>
              <span className="block text-sm font-bold text-white">
                Libro de Reclamaciones
              </span>
              <span className="block text-[11px] text-sand-300">
                Virtual • Respuesta máx. 15 días hábiles (Ley N.° 31435)
              </span>
            </div>
          </Link>
          <p className="mt-3 text-[11px] text-sand-400">
            Tratamiento de datos conforme a la Ley N.° 29733 y registro de huéspedes según D.S. N.° 001-2015-MINCETUR.
          </p>
        </div>
      </div>

      <div className="border-t border-white/10 px-4 py-4 text-center text-xs text-sand-400">
        © {new Date().getFullYear()} Tierra Viva Hoteles Perú — Todos los derechos reservados. Portal de reservas Solo Adultos (+18).
      </div>
    </footer>
  );
}
