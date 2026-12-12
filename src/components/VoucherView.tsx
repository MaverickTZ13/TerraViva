'use client';

import React from 'react';
import { Printer, CheckCircle2, AlertTriangle, Building2, Users, Calendar } from 'lucide-react';
import { PriceDisplay } from './PriceDisplay';
import { formatDatePE, formatDateTimeLima } from '@/lib/peru-dates';
import { ADDON_CATALOG } from '@/lib/pricing';

export interface ReservationVoucherData {
  id: string;
  code: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  adultsCount: number;
  status: string;
  holderFirstName: string;
  holderLastName: string;
  holderEmail: string;
  holderPhone: string;
  holderDocType: string;
  holderDocNumber: string;
  holderNationality: string;
  holderBirthDate: string;
  taxStatus: string;
  notEnteredPeruYet: boolean;
  peruEntryDate: string | null;
  tamCode: string | null;
  daysInPeru: number | null;
  igvExempt: boolean;
  taxExemptionStatus: string;
  voucherType: string;
  voucherNumber?: string | null;
  boletaMode?: string | null;
  ruc: string | null;
  businessName: string | null;
  fiscalAddress: string | null;
  addonAirportTransfer: boolean;
  addonLateCheckout: boolean;
  promoCode: string | null;
  discountRate: number;
  pricePerNightPen: number;
  lodgingGrossPen: number;
  discountAmountPen: number;
  lodgingSubtotalPen: number;
  lodgingIgvPen: number;
  addonsSubtotalPen: number;
  addonsIgvPen: number;
  totalSubtotalPen: number;
  totalIgvPen: number;
  totalAmountPen: number;
  amountPaidPen: number;
  pendingBalancePen: number;
  exchangeRateUsed: number;
  paymentMethod: string;
  paymentReference: string;
  reliquidationNote?: string | null;
  createdAt: string;
  room: {
    name: string;
    roomNumber: string;
    category: string;
    location: {
      name: string;
      city: string;
      address: string;
      phone: string;
    };
  };
  guests: Array<{
    id: string;
    isHolder: boolean;
    firstName: string;
    lastName: string;
    docType: string;
    docNumber: string;
    nationality: string;
    birthDate: string;
  }>;
}

export function getLegalVoucherTitle(voucherType: string): {
  title: string;
  subtitle: string;
  series: string;
} {
  if (voucherType === 'FACTURA_EXPORTACION') {
    return {
      title: 'FACTURA DE EXPORTACIÓN — Exportación de Servicios (D.L. N.° 919)',
      subtitle: 'Operación de Exportación de Servicios de Hospedaje a Sujetos No Domiciliados (IGV 0% en Hospedaje)',
      series: 'FE01',
    };
  }
  if (voucherType === 'FACTURA') {
    return {
      title: 'FACTURA ELECTRÓNICA',
      subtitle: 'Comprobante de Pago Electrónico SUNAT — Tasa Especial MYPE Hotelera 10.5% (8% IGV + 2.5% IPM)',
      series: 'F001',
    };
  }
  return {
    title: 'BOLETA DE VENTA ELECTRÓNICA',
    subtitle: 'Comprobante de Pago Electrónico SUNAT — Tasa Especial MYPE Hotelera 10.5% (8% IGV + 2.5% IPM)',
    series: 'B001',
  };
}

export function VoucherView({ reservation }: { reservation: ReservationVoucherData }) {
  const legal = getLegalVoucherTitle(reservation.voucherType);
  const isBoletaSimple =
    reservation.voucherType === 'BOLETA' && reservation.boletaMode === 'SIMPLE';

  const statusBadge: Record<string, { label: string; cls: string }> = {
    PENDING_PAYMENT: {
      label: 'PENDIENTE DE PAGO (FLOW)',
      cls: 'bg-amber-50 text-amber-800 ring-amber-600/30',
    },
    CONFIRMED: { label: 'CONFIRMADA', cls: 'bg-olive-50 text-olive-700 ring-olive-600/30' },
    CHECKED_IN: { label: 'EN ESTADÍA (CHECK-IN)', cls: 'bg-blue-50 text-blue-700 ring-blue-600/30' },
    CHECKED_OUT: { label: 'FINALIZADA (CHECK-OUT)', cls: 'bg-sand-200 text-charcoal-800 ring-charcoal-700/20' },
    CANCELLED: { label: 'CANCELADA', cls: 'bg-red-50 text-red-700 ring-red-600/30' },
  };
  const st = statusBadge[reservation.status] ?? statusBadge.CONFIRMED;
  const paymentMethodLabel =
    reservation.paymentMethod === 'FLOW'
      ? 'Flow (Pasarela de Pagos en Línea)'
      : reservation.paymentMethod === 'CARD'
        ? 'Tarjeta Crédito/Débito'
        : 'Yape / Plin';

  return (
    <div className="print-container overflow-hidden rounded-2xl border border-sand-200 bg-white shadow-sm">
      {/* Cabecera Legal */}
      <div className="border-b border-sand-200 bg-sand-50 px-6 py-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div>
            <div className="flex items-center gap-2 text-terracotta-600">
              <Building2 className="h-5 w-5" />
              <span className="font-serif text-xl font-bold text-charcoal-900">
                Tierra Viva Hoteles Perú S.A.C.
              </span>
            </div>
            <p className="mt-1 text-xs text-charcoal-700">
              RUC: 20519482716 • {reservation.room.location.name}
            </p>
            <p className="text-xs text-charcoal-700">
              {reservation.room.location.address} • Tel. {reservation.room.location.phone}
            </p>
            <span className="mt-2 inline-block rounded-full bg-terracotta-50 px-2.5 py-0.5 text-[11px] font-semibold text-terracotta-700 ring-1 ring-terracotta-500/30">
              Política Solo Adultos (+18) — Sin menores de edad ni mascotas
            </span>
          </div>

          <div className="rounded-xl border-2 border-charcoal-900/80 bg-white px-4 py-3 text-left md:max-w-sm md:text-right">
            <p className="text-xs font-extrabold uppercase tracking-wide text-charcoal-900">
              {isBoletaSimple ? 'BOLETA DE VENTA ELECTRÓNICA (SIMPLE)' : legal.title}
            </p>
            <p className="mt-0.5 text-[11px] text-charcoal-700">
              {isBoletaSimple
                ? 'Clientes Varios — Monto ≤ S/ 700.00 (R.S. N.° 007-99/SUNAT) • IGV 10.5% MYPE'
                : legal.subtitle}
            </p>
            <p className="mt-2 font-mono text-base font-extrabold text-terracotta-600">
              {reservation.voucherNumber || `${legal.series}-00000001`}
            </p>
            <p className="text-[11px] font-semibold text-charcoal-700">
              Código de Reserva: <span className="font-mono text-charcoal-900">{reservation.code}</span>
            </p>
            <div className="mt-1.5 flex items-center gap-2 md:justify-end">
              <span
                className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ${st.cls}`}
              >
                {st.label}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Avisos tributarios / saldo pendiente */}
      {reservation.taxExemptionStatus === 'PROVISIONAL_PENDING_TAM' && (
        <div className="flex items-start gap-2.5 border-b border-amber-200 bg-amber-50 px-6 py-3 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <strong>Exoneración Provisional D.L. N.° 919 (IGV 0% en hospedaje):</strong>{' '}
            {reservation.notEnteredPeruYet
              ? `Reserva anticipada (${reservation.nights}/60 días). Al hacer Check-in deberá presentar Pasaporte físico y TAM vigente acreditando permanencia ≤ 60 días calendario.`
              : `Permanencia declarada: ${reservation.daysInPeru ?? reservation.nights}/60 días (TAM ${reservation.tamCode ?? 'por verificar'}). Sujeto a validación física en Recepción.`}
            {' '}Los servicios adicionales siempre llevan 10.5% de IGV MYPE Hotelera (8% IGV + 2.5% IPM).
          </div>
        </div>
      )}

      {reservation.taxExemptionStatus === 'RELIQUIDATED_IGV18' && (
        <div className="flex items-start gap-2.5 border-b border-red-200 bg-red-50 px-6 py-3 text-xs text-red-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <div>
            <strong>Reserva Re-liquidada con IGV 10.5% (MYPE Hotelera):</strong>{' '}
            {reservation.reliquidationNote ||
              'No acreditó TAM vigente o excedió los 60 días de permanencia en el Perú (D.L. N.° 919).'}
          </div>
        </div>
      )}

      {/* Cuerpo del comprobante */}
      <div className="space-y-6 px-6 py-6">
        {/* Datos del cliente y reserva */}
        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-1.5 rounded-xl bg-sand-50 p-4 text-sm">
            <h3 className="text-xs font-bold uppercase tracking-wider text-charcoal-700">
              Datos del Titular / Adquirente
            </h3>
            {isBoletaSimple ? (
              <>
                <p className="font-semibold text-charcoal-900">
                  CLIENTES VARIOS{' '}
                  <span className="ml-1 rounded bg-olive-100 px-1.5 py-0.5 text-[10px] font-bold text-olive-800">
                    Boleta Simple ≤ S/ 700
                  </span>
                </p>
                <p className="text-xs text-charcoal-700">
                  Huésped titular de la reserva:{' '}
                  <strong>
                    {reservation.holderFirstName} {reservation.holderLastName}
                  </strong>{' '}
                  ({reservation.holderNationality})
                </p>
                <p className="text-xs text-charcoal-700">
                  Documento en comprobante: <strong>No consignado (Boleta Simple)</strong> — Verificación física +18 en Recepción
                </p>
              </>
            ) : (
              <>
                <p className="font-semibold text-charcoal-900">
                  {reservation.holderFirstName} {reservation.holderLastName}
                </p>
                <p className="text-xs text-charcoal-700">
                  Documento: <strong>{reservation.holderDocType} {reservation.holderDocNumber}</strong> • Nacionalidad: {reservation.holderNationality}
                </p>
              </>
            )}
            <p className="text-xs text-charcoal-700">
              Fecha de Nacimiento: {formatDatePE(reservation.holderBirthDate)} (Adulto +18)
            </p>
            <p className="text-xs text-charcoal-700">
              Correo: {reservation.holderEmail} • Tel: {reservation.holderPhone}
            </p>
            {reservation.voucherType === 'FACTURA' && reservation.ruc && (
              <div className="mt-2 border-t border-sand-200 pt-2 text-xs">
                <p>
                  <strong>RUC:</strong> {reservation.ruc}
                </p>
                <p>
                  <strong>Razón Social:</strong> {reservation.businessName}
                </p>
                <p>
                  <strong>Dirección Fiscal:</strong> {reservation.fiscalAddress}
                </p>
              </div>
            )}
          </div>

          <div className="space-y-1.5 rounded-xl bg-sand-50 p-4 text-sm">
            <h3 className="text-xs font-bold uppercase tracking-wider text-charcoal-700">
              Detalle de Estadía
            </h3>
            <p className="font-semibold text-charcoal-900">
              {reservation.room.name} (Hab. #{reservation.room.roomNumber})
            </p>
            <p className="flex items-center gap-1.5 text-xs text-charcoal-700">
              <Calendar className="h-3.5 w-3.5 text-terracotta-600" />
              Check-in: <strong>{formatDatePE(reservation.checkIn)}</strong> (15:00 h) → Check-out:{' '}
              <strong>{formatDatePE(reservation.checkOut)}</strong> (12:00 h)
            </p>
            <p className="flex items-center gap-1.5 text-xs text-charcoal-700">
              <Users className="h-3.5 w-3.5 text-olive-600" />
              {reservation.nights} {reservation.nights === 1 ? 'noche' : 'noches'} •{' '}
              {reservation.adultsCount} {reservation.adultsCount === 1 ? 'adulto (+18)' : 'adultos (+18)'}
            </p>
            <p className="text-xs text-charcoal-700">
              Pago: <strong>{paymentMethodLabel}</strong> ({reservation.paymentReference})
            </p>
            <p className="text-xs text-charcoal-700">
              Emisión: {formatDateTimeLima(reservation.createdAt)} (hora Lima)
            </p>
          </div>
        </div>

        {/* Lista de huéspedes registrados (MINCETUR / +18) */}
        <div>
          <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-charcoal-700">
            Huéspedes Registrados (Todos mayores de 18 años — D.S. N.° 001-2015-MINCETUR)
          </h3>
          <div className="overflow-x-auto rounded-xl border border-sand-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-sand-100 text-charcoal-700">
                <tr>
                  <th className="px-3 py-2 font-semibold">Rol</th>
                  <th className="px-3 py-2 font-semibold">Nombres y Apellidos</th>
                  <th className="px-3 py-2 font-semibold">Documento</th>
                  <th className="px-3 py-2 font-semibold">Nacionalidad</th>
                  <th className="px-3 py-2 font-semibold">F. Nacimiento</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand-200">
                {reservation.guests.map((g) => (
                  <tr key={g.id}>
                    <td className="px-3 py-2 font-medium text-charcoal-800">
                      {g.isHolder ? 'Titular' : 'Acompañante'}
                    </td>
                    <td className="px-3 py-2 text-charcoal-900">
                      {g.firstName} {g.lastName}
                    </td>
                    <td className="px-3 py-2 font-mono text-charcoal-700">
                      {g.docType} {g.docNumber}
                    </td>
                    <td className="px-3 py-2 text-charcoal-700">{g.nationality}</td>
                    <td className="px-3 py-2 text-charcoal-700">{formatDatePE(g.birthDate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Desglose Tributario Exacto */}
        <div>
          <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-charcoal-700">
            Desglose Tarifario e Impuestos (Cuadre exacto al céntimo)
          </h3>
          <div className="overflow-hidden rounded-xl border border-sand-200">
            <table className="w-full text-sm">
              <thead className="bg-sand-100 text-xs text-charcoal-700">
                <tr>
                  <th className="px-4 py-2.5 text-left font-semibold">Concepto</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Importe</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand-200">
                <tr>
                  <td className="px-4 py-2.5 text-charcoal-800">
                    Hospedaje: {reservation.room.name} ({reservation.nights}{' '}
                    {reservation.nights === 1 ? 'noche' : 'noches'})
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <PriceDisplay
                      amountPen={reservation.lodgingGrossPen}
                      forceExchangeRate={reservation.exchangeRateUsed}
                      align="right"
                    />
                  </td>
                </tr>

                {reservation.discountAmountPen > 0 && (
                  <tr className="bg-olive-50/60">
                    <td className="px-4 py-2 text-olive-700">
                      Descuento promocional ({reservation.promoCode} —{' '}
                      {Math.round(reservation.discountRate * 100)}% sobre hospedaje)
                    </td>
                    <td className="px-4 py-2 text-right font-semibold text-olive-700">
                      -{' '}
                      <PriceDisplay
                        amountPen={reservation.discountAmountPen}
                        className="font-semibold text-olive-700"
                        forceExchangeRate={reservation.exchangeRateUsed}
                        align="right"
                      />
                    </td>
                  </tr>
                )}

                <tr>
                  <td className="px-4 py-2 text-charcoal-700">
                    IGV Hospedaje{' '}
                    {reservation.igvExempt
                      ? '(0% — Exportación de Servicios D.L. N.° 919)'
                      : '(10.5% MYPE — 8% IGV + 2.5% IPM)'}
                  </td>
                  <td className="px-4 py-2 text-right">
                    <PriceDisplay
                      amountPen={reservation.lodgingIgvPen}
                      className={
                        reservation.igvExempt
                          ? 'font-semibold text-olive-700'
                          : 'font-medium text-charcoal-800'
                      }
                      forceExchangeRate={reservation.exchangeRateUsed}
                      align="right"
                    />
                  </td>
                </tr>

                {reservation.addonAirportTransfer && (
                  <tr>
                    <td className="px-4 py-2 text-charcoal-800">
                      Adicional: {ADDON_CATALOG.airportTransfer.name}{' '}
                      <span className="text-xs text-charcoal-700/80">(Base imponible)</span>
                    </td>
                    <td className="px-4 py-2 text-right">
                      <PriceDisplay
                        amountPen={ADDON_CATALOG.airportTransfer.pricePen}
                        forceExchangeRate={reservation.exchangeRateUsed}
                        align="right"
                      />
                    </td>
                  </tr>
                )}

                {reservation.addonLateCheckout && (
                  <tr>
                    <td className="px-4 py-2 text-charcoal-800">
                      Adicional: {ADDON_CATALOG.lateCheckout.name}{' '}
                      <span className="text-xs text-charcoal-700/80">(Base imponible)</span>
                    </td>
                    <td className="px-4 py-2 text-right">
                      <PriceDisplay
                        amountPen={ADDON_CATALOG.lateCheckout.pricePen}
                        forceExchangeRate={reservation.exchangeRateUsed}
                        align="right"
                      />
                    </td>
                  </tr>
                )}

                {reservation.addonsSubtotalPen > 0 && (
                  <tr>
                    <td className="px-4 py-2 text-charcoal-700">
                      IGV Servicios Adicionales (10.5% MYPE obligatorio — No exonerado por D.L. N.° 919)
                    </td>
                    <td className="px-4 py-2 text-right">
                      <PriceDisplay
                        amountPen={reservation.addonsIgvPen}
                        className="font-medium text-charcoal-800"
                        forceExchangeRate={reservation.exchangeRateUsed}
                        align="right"
                      />
                    </td>
                  </tr>
                )}

                <tr className="bg-sand-50">
                  <td className="px-4 py-2 font-medium text-charcoal-800">Subtotal General</td>
                  <td className="px-4 py-2 text-right">
                    <PriceDisplay
                      amountPen={reservation.totalSubtotalPen}
                      forceExchangeRate={reservation.exchangeRateUsed}
                      align="right"
                    />
                  </td>
                </tr>
                <tr className="bg-sand-50">
                  <td className="px-4 py-2 font-medium text-charcoal-800">IGV Total</td>
                  <td className="px-4 py-2 text-right">
                    <PriceDisplay
                      amountPen={reservation.totalIgvPen}
                      forceExchangeRate={reservation.exchangeRateUsed}
                      align="right"
                    />
                  </td>
                </tr>
                <tr className="bg-charcoal-900 text-white">
                  <td className="px-4 py-3 text-base font-bold">TOTAL FINAL</td>
                  <td className="px-4 py-3 text-right">
                    <PriceDisplay
                      amountPen={reservation.totalAmountPen}
                      className="text-lg font-bold text-white"
                      subClassName="text-xs text-sand-300"
                      forceExchangeRate={reservation.exchangeRateUsed}
                      align="right"
                    />
                  </td>
                </tr>

                {reservation.amountPaidPen > 0 && reservation.pendingBalancePen > 0 && (
                  <tr className="bg-olive-50 text-olive-800">
                    <td className="px-4 py-2.5 font-semibold">
                      {reservation.paymentMethod === 'FLOW'
                        ? 'Adelanto / Garantía pagada en línea vía Flow (Pago referencial)'
                        : 'Monto abonado previamente'}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <PriceDisplay
                        amountPen={reservation.amountPaidPen}
                        className="font-bold text-olive-700"
                        subClassName="text-xs text-olive-700"
                        forceExchangeRate={reservation.exchangeRateUsed}
                        align="right"
                      />
                    </td>
                  </tr>
                )}

                {reservation.pendingBalancePen > 0 && (
                  <tr className="bg-red-50 text-red-800">
                    <td className="px-4 py-3 font-bold">
                      {reservation.paymentMethod === 'FLOW' &&
                      reservation.taxExemptionStatus !== 'RELIQUIDATED_IGV18'
                        ? 'SALDO PENDIENTE A ABONAR EN RECEPCIÓN'
                        : 'SALDO PENDIENTE DE PAGO EN RECEPCIÓN (Re-liquidación / Ajuste)'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <PriceDisplay
                        amountPen={reservation.pendingBalancePen}
                        className="text-base font-bold text-red-700"
                        subClassName="text-xs text-red-600"
                        forceExchangeRate={reservation.exchangeRateUsed}
                        align="right"
                      />
                    </td>
                  </tr>
                )}

                {reservation.amountPaidPen > reservation.totalAmountPen + 0.009 && (
                  <tr className="bg-olive-50 text-olive-800">
                    <td className="px-4 py-3 font-bold">
                      SALDO A FAVOR / REEMBOLSO POR REPROGRAMACIÓN
                    </td>
                    <td className="px-4 py-3 text-right">
                      <PriceDisplay
                        amountPen={reservation.amountPaidPen - reservation.totalAmountPen}
                        className="text-base font-bold text-olive-700"
                        subClassName="text-xs text-olive-700"
                        forceExchangeRate={reservation.exchangeRateUsed}
                        align="right"
                      />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Cláusulas legales obligatorias (imprimibles en todo comprobante) */}
        <div className="space-y-2.5">
          <div className="rounded-xl border border-amber-300 bg-amber-50/80 px-4 py-3 text-xs leading-relaxed text-amber-950">
            <p className="font-bold uppercase tracking-wide text-amber-900">
              Política de Cancelación No Reembolsable (Ley N.° 29571 — INDECOPI)
            </p>
            <p className="mt-1">
              Reserva emitida bajo <strong>Tarifa No Reembolsable</strong> aceptada expresamente
              antes del pago. Las cancelaciones por decisión del huésped o inasistencia (
              <em>no-show</em>) <strong>no generan devolución del importe abonado</strong>, salvo
              incumplimiento atribuible al hotel (Art. 18°–19°) o caso fortuito / fuerza mayor
              debidamente acreditada. Sujeto a disponibilidad, el titular puede reprogramar fechas
              desde &ldquo;Mi Reserva&rdquo; antes del Check-in.
            </p>
            {reservation.status === 'CANCELLED' && (
              <p className="mt-1.5 font-semibold text-red-800">
                Estado de devolución: Reserva cancelada — Sin devolución aplicable según Tarifa No
                Reembolsable aceptada al confirmar.
              </p>
            )}
          </div>

          <div className="rounded-xl border border-sand-300 bg-sand-50 px-4 py-3 text-xs leading-relaxed text-charcoal-900">
            <p className="font-bold uppercase tracking-wide text-charcoal-900">
              Política de Conservación y Daños en Habitación
            </p>
            <p className="mt-1">
              Los daños ocasionados a la habitación, mobiliario, equipamiento o instalaciones del
              hotel serán evaluados al finalizar la estadía y{' '}
              <strong>cobrados directamente en Recepción luego del Check-out</strong>.
            </p>
          </div>
        </div>

        {/* Acciones de impresión */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 border-t border-sand-200 pt-4">
          <div className="flex items-center gap-2 text-xs text-olive-700">
            <CheckCircle2 className="h-4 w-4" />
            <span>Comprobante válido para presentación en Recepción junto con documento de identidad físico (+18).</span>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl bg-charcoal-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-charcoal-800"
          >
            <Printer className="h-4 w-4" />
            Imprimir / Descargar PDF
          </button>
        </div>
      </div>
    </div>
  );
}
