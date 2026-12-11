'use client';

import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Filter,
  Search,
  Sparkles,
  Table2,
  X,
} from 'lucide-react';
import {
  downloadXlsxFile,
  type ExcelCell,
  type ExcelSheetSpec,
} from '@/lib/excel-exporter';
import { calculateAgeExact, formatDatePE } from '@/lib/peru-dates';

export interface ExcelRoomRow {
  id: string;
  roomNumber: string;
  name: string;
  category: string;
  maxCapacity: number;
  basePricePen: number;
  status: string;
  location: { name: string };
}

export interface ExcelReservationRow {
  id: string;
  code: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  adultsCount: number;
  status: string;
  holderFirstName: string;
  holderLastName: string;
  holderDocType: string;
  holderDocNumber: string;
  holderNationality: string;
  taxStatus: string;
  igvExempt: boolean;
  voucherType: string;
  voucherNumber?: string | null;
  totalAmountPen: number;
  amountPaidPen: number;
  pendingBalancePen: number;
  tamCode: string | null;
  room: {
    roomNumber: string;
    name: string;
    location: { name: string };
  };
}

export interface ExcelGuestRow {
  guestId: string;
  reservationCode: string;
  reservationStatus: string;
  locationName: string;
  roomNumber: string;
  roomName: string;
  isHolder: boolean;
  fullName: string;
  nationality: string;
  docType: string;
  docNumber: string;
  birthDate: string;
  checkIn: string;
  checkOut: string;
  taxCondition: string;
  idVerifiedAllAdults: boolean;
  tamCode: string | null;
}

export interface ExcelComplaintRow {
  id: string;
  code: string;
  type: string;
  locationName: string;
  reservationCode: string | null;
  fullName: string;
  docType: string;
  docNumber: string;
  status: string;
  filedDate: string;
  deadlineDate: string;
  detail: string;
  request: string;
}

interface InteractiveExcelModalProps {
  open: boolean;
  onClose: () => void;
  todayLima: string;
  scopeTitle: string;
  staffName: string;
  rooms: ExcelRoomRow[];
  reservations: ExcelReservationRow[];
  guestRegistry: ExcelGuestRow[];
  complaints: ExcelComplaintRow[];
}

type DatePreset = 'ALL' | 'TODAY_ACTIVE' | 'THIS_MONTH' | 'UPCOMING' | 'CUSTOM';
type StatusFilter =
  | 'ALL'
  | 'CONFIRMED'
  | 'CHECKED_IN'
  | 'CHECKED_OUT'
  | 'CANCELLED'
  | 'PENDING_PAYMENT';
type TaxFilter = 'ALL' | 'RESIDENT' | 'FOREIGN_EXEMPT';

function statusBadgeStyle(status: string): 10 | 11 | 12 | 15 {
  if (status === 'CHECKED_IN' || status === 'ATENDIDO' || status === 'AVAILABLE') return 10;
  if (status === 'CONFIRMED' || status === 'EN_PROCESO' || status === 'RESERVED' || status === 'CLEANING') return 11;
  if (status === 'CANCELLED' || status === 'PENDIENTE' || status === 'OCCUPIED') return 12;
  return 15;
}

function translateStatus(status: string): string {
  const map: Record<string, string> = {
    CONFIRMED: 'CONFIRMADA',
    CHECKED_IN: 'EN ESTADÍA',
    CHECKED_OUT: 'FINALIZADA',
    CANCELLED: 'CANCELADA',
    PENDING_PAYMENT: 'PENDIENTE FLOW',
    AVAILABLE: 'DISPONIBLE',
    RESERVED: 'RESERVADA',
    OCCUPIED: 'OCUPADA',
    CLEANING: 'EN LIMPIEZA',
  };
  return map[status] || status;
}

export function InteractiveExcelModal({
  open,
  onClose,
  todayLima,
  scopeTitle,
  staffName,
  rooms,
  reservations,
  guestRegistry,
  complaints,
}: InteractiveExcelModalProps) {
  // Hojas seleccionables
  const [includeSummary, setIncludeSummary] = useState(true);
  const [includeMincetur, setIncludeMincetur] = useState(true);
  const [includeReservations, setIncludeReservations] = useState(true);
  const [includeRooms, setIncludeRooms] = useState(true);
  const [includeComplaints, setIncludeComplaints] = useState(true);

  // Filtros interactivos
  const [datePreset, setDatePreset] = useState<DatePreset>('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [taxFilter, setTaxFilter] = useState<TaxFilter>('ALL');
  const [searchText, setSearchText] = useState('');

  // Columnas opcionales del Registro MINCETUR
  const [colAge, setColAge] = useState(true);
  const [colNationality, setColNationality] = useState(true);
  const [colTax, setColTax] = useState(true);
  const [colTam, setColTam] = useState(true);
  const [colStatus, setColStatus] = useState(true);

  // Pestaña de vista previa dentro del modal
  const [previewTab, setPreviewTab] = useState<'MINCETUR' | 'FINANZAS'>('MINCETUR');
  const [exportedFeedback, setExportedFeedback] = useState('');

  const filteredReservations = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const monthPrefix = todayLima.slice(0, 7);

    return reservations.filter((r) => {
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (taxFilter === 'RESIDENT' && r.taxStatus !== 'RESIDENT') return false;
      if (taxFilter === 'FOREIGN_EXEMPT' && !r.igvExempt) return false;

      if (datePreset === 'TODAY_ACTIVE') {
        const active =
          r.status !== 'CANCELLED' &&
          r.status !== 'PENDING_PAYMENT' &&
          (r.checkIn === todayLima || (r.checkIn <= todayLima && r.checkOut > todayLima));
        if (!active) return false;
      } else if (datePreset === 'THIS_MONTH') {
        if (!r.checkIn.startsWith(monthPrefix) && !r.checkOut.startsWith(monthPrefix)) {
          return false;
        }
      } else if (datePreset === 'UPCOMING') {
        if (r.checkIn < todayLima || r.status === 'CANCELLED') return false;
      } else if (datePreset === 'CUSTOM') {
        if (fromDate && r.checkOut < fromDate) return false;
        if (toDate && r.checkIn > toDate) return false;
      }

      if (q) {
        const hay = `${r.code} ${r.holderFirstName} ${r.holderLastName} ${r.holderDocNumber} ${r.room.roomNumber} ${r.voucherNumber || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [reservations, statusFilter, taxFilter, datePreset, fromDate, toDate, searchText, todayLima]);

  const filteredResCodes = useMemo(
    () => new Set(filteredReservations.map((r) => r.code)),
    [filteredReservations]
  );

  const filteredGuests = useMemo(() => {
    return guestRegistry.filter((g) => filteredResCodes.has(g.reservationCode));
  }, [guestRegistry, filteredResCodes]);

  const stats = useMemo(() => {
    const billable = filteredReservations.filter(
      (r) => r.status !== 'CANCELLED' && r.status !== 'PENDING_PAYMENT'
    );
    const totalBilled = Math.round(billable.reduce((a, r) => a + r.totalAmountPen, 0) * 100) / 100;
    const totalCollected = Math.round(billable.reduce((a, r) => a + r.amountPaidPen, 0) * 100) / 100;
    const totalPending = Math.round(billable.reduce((a, r) => a + r.pendingBalancePen, 0) * 100) / 100;
    const occupiedCount = rooms.filter((r) => r.status === 'OCCUPIED').length;
    const occupancyRate = rooms.length > 0 ? occupiedCount / rooms.length : 0;

    return {
      billableCount: billable.length,
      totalBilled,
      totalCollected,
      totalPending,
      occupiedCount,
      occupancyRate,
    };
  }, [filteredReservations, rooms]);

  if (!open) return null;

  const selectedSheetsCount = [
    includeSummary,
    includeMincetur,
    includeReservations,
    includeRooms,
    includeComplaints,
  ].filter(Boolean).length;

  const handleDownloadXlsx = () => {
    if (selectedSheetsCount === 0) return;

    const sheets: ExcelSheetSpec[] = [];
    const subtitle = `Generado el ${formatDatePE(todayLima)} (Hora Lima) • Operador: ${staffName} • ${scopeTitle} • Solo Adultos (+18)`;

    // HOJA 1: RESUMEN EJECUTIVO Y BALANCE FINANCIERO
    if (includeSummary) {
      const confirmedCnt = filteredReservations.filter((r) => r.status === 'CONFIRMED').length;
      const checkedInCnt = filteredReservations.filter((r) => r.status === 'CHECKED_IN').length;
      const checkedOutCnt = filteredReservations.filter((r) => r.status === 'CHECKED_OUT').length;
      const cancelledCnt = filteredReservations.filter((r) => r.status === 'CANCELLED').length;
      const openComp = complaints.filter((c) => c.status !== 'ATENDIDO').length;

      sheets.push({
        name: 'Resumen Ejecutivo',
        freezeRow: 3,
        colWidths: [34, 20, 26, 20],
        merges: [
          { startCol: 1, startRow: 1, endCol: 4, endRow: 1 },
          { startCol: 1, startRow: 2, endCol: 4, endRow: 2 },
          { startCol: 1, startRow: 4, endCol: 4, endRow: 4 },
          { startCol: 1, startRow: 11, endCol: 4, endRow: 11 },
        ],
        rows: [
          [{ value: `TIERRA VIVA HOTELES — REPORTE EJECUTIVO (${scopeTitle.toUpperCase()})`, style: 1 }, null, null, null],
          [{ value: subtitle, style: 2 }, null, null, null],
          [null, null, null, null],
          [{ value: '1. BALANCE FINANCIERO (SOLES PEN — RESERVAS FILTRADAS)', style: 13 }, null, null, null],
          [
            { value: 'Indicador Financiero', style: 3 },
            { value: 'Importe / Valor', style: 3 },
            { value: 'Indicador Operativo', style: 3 },
            { value: 'Cantidad / %', style: 3 },
          ],
          [
            { value: 'Total Facturado (Reservas válidas)', style: 4 },
            includeReservations && filteredReservations.length > 0
              ? {
                  value: stats.totalBilled,
                  formula: `SUMIF('Reservas y Caja'!E5:E${4 + filteredReservations.length},"<>CANCELADA",'Reservas y Caja'!J5:J${4 + filteredReservations.length})`,
                  style: 6,
                }
              : { value: stats.totalBilled, style: 6 },
            { value: 'Habitaciones Totales', style: 4 },
            { value: rooms.length, style: 15 },
          ],
          [
            { value: 'Total Cobrado (Flow / Caja Recepción)', style: 5 },
            includeReservations && filteredReservations.length > 0
              ? {
                  value: stats.totalCollected,
                  formula: `SUMIF('Reservas y Caja'!E5:E${4 + filteredReservations.length},"<>CANCELADA",'Reservas y Caja'!K5:K${4 + filteredReservations.length})`,
                  style: 7,
                }
              : { value: stats.totalCollected, style: 7 },
            { value: 'Habitaciones Ocupadas Hoy', style: 5 },
            { value: stats.occupiedCount, style: 15 },
          ],
          [
            { value: 'Saldo Pendiente por Cobrar en Recepción', style: 4 },
            { value: stats.totalPending, formula: 'B6-B7', style: stats.totalPending > 0 ? 12 : 6 },
            { value: 'Tasa de Ocupación Actual', style: 4 },
            { value: stats.occupancyRate, formula: 'IFERROR(D7/D6,0)', style: 14 },
          ],
          [
            { value: 'Huéspedes Registrados (MINCETUR +18)', style: 5 },
            { value: filteredGuests.length, style: 15 },
            { value: 'Reclamos / Quejas Abiertos', style: 5 },
            { value: openComp, style: openComp > 0 ? 11 : 10 },
          ],
          [null, null, null, null],
          [{ value: '2. DESGLOSE DE RESERVAS POR ESTADO', style: 13 }, null, null, null],
          [
            { value: 'Estado de Reserva', style: 3 },
            { value: 'Cantidad', style: 3 },
            { value: 'Participación %', style: 3 },
            { value: 'Observación', style: 3 },
          ],
          [
            { value: 'Confirmadas (por ingresar)', style: 4 },
            { value: confirmedCnt, style: 15 },
            { value: filteredReservations.length ? confirmedCnt / filteredReservations.length : 0, formula: 'IFERROR(B13/$B$17,0)', style: 14 },
            { value: 'Check-in desde las 15:00 h (Lima)', style: 4 },
          ],
          [
            { value: 'En Estadía (Check-in activo)', style: 5 },
            { value: checkedInCnt, style: 15 },
            { value: filteredReservations.length ? checkedInCnt / filteredReservations.length : 0, formula: 'IFERROR(B14/$B$17,0)', style: 14 },
            { value: 'Huéspedes alojados actualmente', style: 5 },
          ],
          [
            { value: 'Finalizadas (Check-out)', style: 4 },
            { value: checkedOutCnt, style: 15 },
            { value: filteredReservations.length ? checkedOutCnt / filteredReservations.length : 0, formula: 'IFERROR(B15/$B$17,0)', style: 14 },
            { value: 'Estadías completadas', style: 4 },
          ],
          [
            { value: 'Canceladas', style: 5 },
            { value: cancelledCnt, style: 15 },
            { value: filteredReservations.length ? cancelledCnt / filteredReservations.length : 0, formula: 'IFERROR(B16/$B$17,0)', style: 14 },
            { value: 'Excluidas del balance facturado', style: 5 },
          ],
          [
            { value: 'TOTAL RESERVAS EN REPORTE', style: 8 },
            { value: filteredReservations.length, formula: 'SUM(B13:B16)', style: 8 },
            { value: 1, formula: 'IFERROR(SUM(C13:C16),0)', style: 14 },
            { value: 'Fórmulas dinámicas activas en Excel', style: 8 },
          ],
        ],
      });
    }

    // HOJA 2: REGISTRO OFICIAL DE HUÉSPEDES (D.S. N.° 001-2015-MINCETUR)
    if (includeMincetur) {
      const cols: Array<{
        header: string;
        width: number;
        getCell: (g: ExcelGuestRow, isZebra: boolean) => ExcelCell;
      }> = [
        { header: 'Código Reserva', width: 16, getCell: (g, z) => ({ value: g.reservationCode, style: z ? 5 : 4 }) },
        { header: 'Habitación', width: 24, getCell: (g, z) => ({ value: `#${g.roomNumber} ${g.roomName}`, style: z ? 5 : 4 }) },
        { header: 'Rol', width: 14, getCell: (g, z) => ({ value: g.isHolder ? 'Titular' : 'Acompañante', style: z ? 5 : 4 }) },
        { header: 'Nombres y Apellidos', width: 28, getCell: (g, z) => ({ value: g.fullName, style: z ? 5 : 4 }) },
        { header: 'Tipo Doc.', width: 12, getCell: (g) => ({ value: g.docType, style: 15 }) },
        { header: 'N.° Documento', width: 16, getCell: (g, z) => ({ value: g.docNumber, style: z ? 5 : 4 }) },
        { header: 'F. Nacimiento', width: 14, getCell: (g) => ({ value: formatDatePE(g.birthDate), style: 15 }) },
      ];

      if (colAge) {
        cols.push({
          header: 'Edad (+18)',
          width: 12,
          getCell: (g) => ({ value: calculateAgeExact(g.birthDate, todayLima), style: 15 }),
        });
      }
      if (colNationality) {
        cols.push({
          header: 'Nacionalidad',
          width: 16,
          getCell: (g, z) => ({ value: g.nationality, style: z ? 5 : 4 }),
        });
      }
      cols.push(
        { header: 'Check-In', width: 13, getCell: (g) => ({ value: formatDatePE(g.checkIn), style: 15 }) },
        { header: 'Check-Out', width: 13, getCell: (g) => ({ value: formatDatePE(g.checkOut), style: 15 }) }
      );
      if (colTax) {
        cols.push({
          header: 'Condición Tributaria',
          width: 30,
          getCell: (g, z) => ({ value: g.taxCondition, style: z ? 5 : 4 }),
        });
      }
      if (colTam) {
        cols.push({
          header: 'Código TAM',
          width: 16,
          getCell: (g) => ({ value: g.tamCode || '-', style: 15 }),
        });
      }
      if (colStatus) {
        cols.push({
          header: 'Estado Reserva',
          width: 16,
          getCell: (g) => ({
            value: translateStatus(g.reservationStatus),
            style: statusBadgeStyle(g.reservationStatus),
          }),
        });
      }

      const totalCols = cols.length;
      const dataRows = filteredGuests.map((g, idx) => {
        const isZebra = idx % 2 === 1;
        return cols.map((c) => c.getCell(g, isZebra));
      });

      const lastRow = 4 + Math.max(1, dataRows.length);
      sheets.push({
        name: 'Registro MINCETUR',
        freezeRow: 4,
        colWidths: cols.map((c) => c.width),
        merges: [
          { startCol: 1, startRow: 1, endCol: totalCols, endRow: 1 },
          { startCol: 1, startRow: 2, endCol: totalCols, endRow: 2 },
        ],
        autoFilter: {
          startCol: 1,
          startRow: 4,
          endCol: totalCols,
          endRow: lastRow,
        },
        rows: [
          [{ value: 'REGISTRO OFICIAL DE HUÉSPEDES (+18) — D.S. N.° 001-2015-MINCETUR', style: 1 }, ...new Array(totalCols - 1).fill(null)],
          [{ value: subtitle, style: 2 }, ...new Array(totalCols - 1).fill(null)],
          new Array(totalCols).fill(null),
          cols.map((c) => ({ value: c.header, style: 3 })),
          ...dataRows,
        ],
      });
    }

    // HOJA 3: RESERVAS Y CAJA (CON FÓRMULAS =SUM REALES)
    if (includeReservations) {
      const headers = [
        'Código',
        'Comprobante SUNAT',
        'Tipo',
        'Habitación',
        'Estado',
        'Titular',
        'Documento',
        'Check-In',
        'Check-Out',
        'Total (S/)',
        'Cobrado (S/)',
        'Saldo Pend. (S/)',
      ];
      const totalCols = headers.length;
      const startDataRow = 5;

      const dataRows = filteredReservations.map((r, idx) => {
        const z = idx % 2 === 1;
        return [
          { value: r.code, style: z ? 5 : 4 },
          { value: r.voucherNumber || '-', style: z ? 5 : 4 },
          { value: r.voucherType, style: 15 },
          { value: `#${r.room.roomNumber} ${r.room.name}`, style: z ? 5 : 4 },
          { value: translateStatus(r.status), style: statusBadgeStyle(r.status) },
          { value: `${r.holderFirstName} ${r.holderLastName}`, style: z ? 5 : 4 },
          { value: `${r.holderDocType} ${r.holderDocNumber || 'SIMPLE'}`, style: z ? 5 : 4 },
          { value: formatDatePE(r.checkIn), style: 15 },
          { value: formatDatePE(r.checkOut), style: 15 },
          { value: r.totalAmountPen, style: z ? 7 : 6 },
          { value: r.amountPaidPen, style: z ? 7 : 6 },
          { value: r.pendingBalancePen, style: r.pendingBalancePen > 0.009 ? 12 : z ? 7 : 6 },
        ] as ExcelCell[];
      });

      const endDataRow = startDataRow + dataRows.length - 1;
      const sumTotal = Math.round(filteredReservations.reduce((a, r) => a + r.totalAmountPen, 0) * 100) / 100;
      const sumPaid = Math.round(filteredReservations.reduce((a, r) => a + r.amountPaidPen, 0) * 100) / 100;
      const sumPending = Math.round(filteredReservations.reduce((a, r) => a + r.pendingBalancePen, 0) * 100) / 100;

      const totalRow: Array<ExcelCell | null> = [
        { value: `TOTALES (${dataRows.length} reservas)`, style: 8 },
        { value: '', style: 8 },
        { value: '', style: 8 },
        { value: '', style: 8 },
        { value: '', style: 8 },
        { value: '', style: 8 },
        { value: '', style: 8 },
        { value: '', style: 8 },
        { value: '', style: 8 },
        dataRows.length > 0
          ? { value: sumTotal, formula: `SUM(J${startDataRow}:J${endDataRow})`, style: 9 }
          : { value: 0, style: 9 },
        dataRows.length > 0
          ? { value: sumPaid, formula: `SUM(K${startDataRow}:K${endDataRow})`, style: 9 }
          : { value: 0, style: 9 },
        dataRows.length > 0
          ? { value: sumPending, formula: `SUM(L${startDataRow}:L${endDataRow})`, style: 9 }
          : { value: 0, style: 9 },
      ];

      sheets.push({
        name: 'Reservas y Caja',
        freezeRow: 4,
        colWidths: [14, 18, 18, 24, 15, 26, 18, 13, 13, 15, 15, 16],
        merges: [
          { startCol: 1, startRow: 1, endCol: totalCols, endRow: 1 },
          { startCol: 1, startRow: 2, endCol: totalCols, endRow: 2 },
        ],
        autoFilter: {
          startCol: 1,
          startRow: 4,
          endCol: totalCols,
          endRow: Math.max(4, endDataRow),
        },
        rows: [
          [{ value: `DETALLE DE RESERVAS, COMPROBANTES SUNAT Y CAJA — ${scopeTitle.toUpperCase()}`, style: 1 }, ...new Array(totalCols - 1).fill(null)],
          [{ value: subtitle, style: 2 }, ...new Array(totalCols - 1).fill(null)],
          new Array(totalCols).fill(null),
          headers.map((h) => ({ value: h, style: 3 })),
          ...dataRows,
          totalRow,
        ],
      });
    }

    // HOJA 4: INVENTARIO DE 20 HABITACIONES
    if (includeRooms) {
      const headers = ['Piso', 'N.° Hab.', 'Categoría', 'Nombre', 'Capacidad (+18)', 'Tarifa Base (S/)', 'Estado Operativo'];
      const totalCols = headers.length;
      const dataRows = rooms.map((rm, idx) => {
        const z = idx % 2 === 1;
        return [
          { value: `Piso ${rm.roomNumber.charAt(0)}`, style: 15 },
          { value: `#${rm.roomNumber}`, style: 15 },
          { value: rm.category, style: 15 },
          { value: rm.name, style: z ? 5 : 4 },
          { value: rm.maxCapacity, style: 15 },
          { value: rm.basePricePen, style: z ? 7 : 6 },
          { value: translateStatus(rm.status), style: statusBadgeStyle(rm.status) },
        ] as ExcelCell[];
      });

      sheets.push({
        name: 'Habitaciones',
        freezeRow: 4,
        colWidths: [10, 12, 16, 30, 16, 16, 18],
        merges: [
          { startCol: 1, startRow: 1, endCol: totalCols, endRow: 1 },
          { startCol: 1, startRow: 2, endCol: totalCols, endRow: 2 },
        ],
        autoFilter: {
          startCol: 1,
          startRow: 4,
          endCol: totalCols,
          endRow: 4 + Math.max(1, dataRows.length),
        },
        rows: [
          [{ value: `INVENTARIO OPERATIVO DE HABITACIONES — ${scopeTitle.toUpperCase()}`, style: 1 }, ...new Array(totalCols - 1).fill(null)],
          [{ value: subtitle, style: 2 }, ...new Array(totalCols - 1).fill(null)],
          new Array(totalCols).fill(null),
          headers.map((h) => ({ value: h, style: 3 })),
          ...dataRows,
        ],
      });
    }

    // HOJA 5: LIBRO DE RECLAMACIONES (INDECOPI)
    if (includeComplaints) {
      const headers = ['Código', 'Tipo', 'Estado', 'F. Registro', 'Límite 15d Háb.', 'Consumidor', 'Documento', 'Reserva', 'Detalle', 'Pedido'];
      const totalCols = headers.length;
      const dataRows = complaints.map((c, idx) => {
        const z = idx % 2 === 1;
        return [
          { value: c.code, style: z ? 5 : 4 },
          { value: c.type, style: 15 },
          { value: c.status, style: statusBadgeStyle(c.status) },
          { value: formatDatePE(c.filedDate), style: 15 },
          { value: formatDatePE(c.deadlineDate), style: 15 },
          { value: c.fullName, style: z ? 5 : 4 },
          { value: `${c.docType} ${c.docNumber}`, style: z ? 5 : 4 },
          { value: c.reservationCode || '-', style: 15 },
          { value: c.detail, style: z ? 5 : 4 },
          { value: c.request, style: z ? 5 : 4 },
        ] as ExcelCell[];
      });

      sheets.push({
        name: 'Libro Reclamaciones',
        freezeRow: 4,
        colWidths: [16, 12, 14, 13, 15, 24, 16, 12, 38, 32],
        merges: [
          { startCol: 1, startRow: 1, endCol: totalCols, endRow: 1 },
          { startCol: 1, startRow: 2, endCol: totalCols, endRow: 2 },
        ],
        autoFilter: {
          startCol: 1,
          startRow: 4,
          endCol: totalCols,
          endRow: 4 + Math.max(1, dataRows.length),
        },
        rows: [
          [{ value: 'LIBRO DE RECLAMACIONES VIRTUAL — LEY N.° 31435 (INDECOPI)', style: 1 }, ...new Array(totalCols - 1).fill(null)],
          [{ value: subtitle, style: 2 }, ...new Array(totalCols - 1).fill(null)],
          new Array(totalCols).fill(null),
          headers.map((h) => ({ value: h, style: 3 })),
          ...dataRows,
        ],
      });
    }

    const fileName = `TierraViva-Trujillo-Reporte-${todayLima}.xlsx`;
    downloadXlsxFile(sheets, fileName);
    setExportedFeedback(
      `✓ Excel descargado (${fileName}) con ${sheets.length} hoja(s), fórmulas activas y filtros automáticos.`
    );
  };

  const handleDownloadCsv = () => {
    const headers = [
      'Codigo Reserva',
      'Habitacion',
      'Rol',
      'Nombres y Apellidos',
      'Tipo Doc',
      'Numero Doc',
      'Fecha Nacimiento',
      ...(colAge ? ['Edad (+18)'] : []),
      ...(colNationality ? ['Nacionalidad'] : []),
      'Check-In',
      'Check-Out',
      ...(colTax ? ['Condicion Tributaria'] : []),
      ...(colTam ? ['TAM'] : []),
      ...(colStatus ? ['Estado Reserva'] : []),
    ];

    const rows = filteredGuests.map((g) => [
      g.reservationCode,
      `#${g.roomNumber} ${g.roomName}`,
      g.isHolder ? 'Titular' : 'Acompañante',
      g.fullName,
      g.docType,
      g.docNumber,
      g.birthDate,
      ...(colAge ? [String(calculateAgeExact(g.birthDate, todayLima))] : []),
      ...(colNationality ? [g.nationality] : []),
      g.checkIn,
      g.checkOut,
      ...(colTax ? [g.taxCondition] : []),
      ...(colTam ? [g.tamCode || '-'] : []),
      ...(colStatus ? [translateStatus(g.reservationStatus)] : []),
    ]);

    const csvLines = [
      headers.join(','),
      ...rows.map((r) =>
        r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')
      ),
    ];

    const blob = new Blob(['\uFEFF' + csvLines.join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `registro-mincetur-trujillo-${todayLima}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setExportedFeedback(
      `✓ Archivo CSV plano descargado con ${filteredGuests.length} huésped(es) filtrado(s).`
    );
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-charcoal-900/65 p-4 backdrop-blur-xs">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-sand-200 bg-white shadow-2xl">
        {/* Cabecera del Modal */}
        <div className="flex items-center justify-between border-b border-sand-200 bg-charcoal-900 px-6 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-olive-600 text-white">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-serif text-xl font-bold">
                Generador Interactivo de Reportes Excel (.xlsx)
              </h2>
              <p className="text-xs text-sand-300">
                Personaliza hojas, filtros y columnas — incluye fórmulas dinámicas (=SUM), AutoFilter y estilos corporativos.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-sand-300 hover:bg-white/10 hover:text-white"
            aria-label="Cerrar ventana"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Cuerpo scrollable */}
        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {/* 1. SELECCIÓN DE HOJAS DEL LIBRO EXCEL */}
          <div>
            <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-charcoal-800">
              <Sparkles className="h-3.5 w-3.5 text-terracotta-600" />
              1. Elige las pestañas (hojas) que incluirá tu libro Excel:
            </p>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
              {[
                {
                  key: 'summary',
                  label: 'Resumen Ejecutivo',
                  sub: 'KPIs + Fórmulas',
                  checked: includeSummary,
                  toggle: () => setIncludeSummary((v) => !v),
                },
                {
                  key: 'mincetur',
                  label: 'Registro MINCETUR',
                  sub: `${filteredGuests.length} huésped(es)`,
                  checked: includeMincetur,
                  toggle: () => setIncludeMincetur((v) => !v),
                },
                {
                  key: 'res',
                  label: 'Reservas y Caja',
                  sub: `${filteredReservations.length} reserva(s)`,
                  checked: includeReservations,
                  toggle: () => setIncludeReservations((v) => !v),
                },
                {
                  key: 'rooms',
                  label: 'Habitaciones',
                  sub: `${rooms.length} unidades`,
                  checked: includeRooms,
                  toggle: () => setIncludeRooms((v) => !v),
                },
                {
                  key: 'comp',
                  label: 'Reclamaciones',
                  sub: `${complaints.length} registro(s)`,
                  checked: includeComplaints,
                  toggle: () => setIncludeComplaints((v) => !v),
                },
              ].map((sheet) => (
                <button
                  key={sheet.key}
                  type="button"
                  onClick={sheet.toggle}
                  className={`rounded-xl border-2 p-3 text-left transition-all ${
                    sheet.checked
                      ? 'border-olive-600 bg-olive-50/70 text-charcoal-900'
                      : 'border-sand-200 bg-sand-50/60 text-charcoal-700 hover:border-sand-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold">{sheet.label}</span>
                    <span
                      className={`h-4 w-4 rounded-full text-center text-[10px] font-bold leading-4 ${
                        sheet.checked ? 'bg-olive-600 text-white' : 'bg-sand-300 text-charcoal-700'
                      }`}
                    >
                      {sheet.checked ? '✓' : ''}
                    </span>
                  </div>
                  <span className="mt-1 block text-[11px] text-charcoal-700">{sheet.sub}</span>
                </button>
              ))}
            </div>
          </div>

          {/* 2. FILTROS INTERACTIVOS EN VIVO */}
          <div className="rounded-xl border border-sand-200 bg-sand-50/80 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-charcoal-800">
                <Filter className="h-3.5 w-3.5 text-terracotta-600" />
                2. Filtros dinámicos (actualizan el Excel y la vista previa al instante)
              </p>
              <button
                type="button"
                onClick={() => {
                  setDatePreset('ALL');
                  setFromDate('');
                  setToDate('');
                  setStatusFilter('ALL');
                  setTaxFilter('ALL');
                  setSearchText('');
                }}
                className="text-[11px] font-semibold text-terracotta-600 hover:underline"
              >
                Restablecer filtros
              </button>
            </div>

            {/* Botones de rango rápido */}
            <div className="mt-3 flex flex-wrap gap-1.5">
              {(
                [
                  ['ALL', 'Todo el historial'],
                  ['TODAY_ACTIVE', 'Activas hoy'],
                  ['THIS_MONTH', 'Este mes'],
                  ['UPCOMING', 'Próximas llegadas'],
                  ['CUSTOM', 'Rango personalizado'],
                ] as const
              ).map(([preset, label]) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setDatePreset(preset)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                    datePreset === preset
                      ? 'bg-charcoal-900 text-white'
                      : 'border border-sand-300 bg-white text-charcoal-700 hover:bg-sand-100'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {datePreset === 'CUSTOM' && (
                <>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-charcoal-700">
                      Desde fecha
                    </label>
                    <input
                      type="date"
                      value={fromDate}
                      onChange={(e) => setFromDate(e.target.value)}
                      className="w-full rounded-lg border border-sand-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-charcoal-700">
                      Hasta fecha
                    </label>
                    <input
                      type="date"
                      value={toDate}
                      onChange={(e) => setToDate(e.target.value)}
                      className="w-full rounded-lg border border-sand-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-charcoal-700">
                  Estado de Reserva
                </label>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                  className="w-full rounded-lg border border-sand-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="ALL">Todos los estados</option>
                  <option value="CONFIRMED">Confirmadas</option>
                  <option value="CHECKED_IN">En Estadía (Check-in)</option>
                  <option value="CHECKED_OUT">Finalizadas (Check-out)</option>
                  <option value="CANCELLED">Canceladas</option>
                  <option value="PENDING_PAYMENT">Pendiente Pago Flow</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-charcoal-700">
                  Régimen Tributario (SUNAT)
                </label>
                <select
                  value={taxFilter}
                  onChange={(e) => setTaxFilter(e.target.value as TaxFilter)}
                  className="w-full rounded-lg border border-sand-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="ALL">Todos los regímenes</option>
                  <option value="RESIDENT">Residentes (IGV 18%)</option>
                  <option value="FOREIGN_EXEMPT">Turistas Extranjeros (D.L. 919 — IGV 0%)</option>
                </select>
              </div>

              <div className={datePreset === 'CUSTOM' ? 'sm:col-span-2' : 'lg:col-span-2'}>
                <label className="mb-1 block text-[11px] font-semibold text-charcoal-700">
                  Buscar por huésped, DNI, habitación o código
                </label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-charcoal-700/60" />
                  <input
                    type="text"
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    placeholder="Ej. TV-1202, 40609146, 101..."
                    className="w-full rounded-lg border border-sand-300 bg-white py-1.5 pl-8 pr-3 text-xs"
                  />
                </div>
              </div>
            </div>

            {/* Columnas opcionales de MINCETUR */}
            {includeMincetur && (
              <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-sand-200 pt-3 text-xs">
                <span className="font-semibold text-charcoal-800">
                  Columnas opcionales (MINCETUR):
                </span>
                {[
                  { label: 'Edad (+18)', val: colAge, set: setColAge },
                  { label: 'Nacionalidad', val: colNationality, set: setColNationality },
                  { label: 'Condición Tributaria', val: colTax, set: setColTax },
                  { label: 'Código TAM', val: colTam, set: setColTam },
                  { label: 'Estado Reserva', val: colStatus, set: setColStatus },
                ].map((c) => (
                  <label key={c.label} className="inline-flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={c.val}
                      onChange={(e) => c.set(e.target.checked)}
                      className="h-3.5 w-3.5 accent-olive-600"
                    />
                    <span className="text-charcoal-800">{c.label}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          {/* 3. RESUMEN EN VIVO + VISTA PREVIA DE TABLA */}
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-sand-200 bg-white p-3">
                <span className="text-[10px] font-bold uppercase text-charcoal-700">
                  Reservas a exportar
                </span>
                <p className="mt-0.5 font-serif text-xl font-bold text-charcoal-900">
                  {filteredReservations.length}
                </p>
              </div>
              <div className="rounded-xl border border-sand-200 bg-white p-3">
                <span className="text-[10px] font-bold uppercase text-charcoal-700">
                  Huéspedes MINCETUR
                </span>
                <p className="mt-0.5 font-serif text-xl font-bold text-charcoal-900">
                  {filteredGuests.length}
                </p>
              </div>
              <div className="rounded-xl border border-olive-600/25 bg-olive-50/70 p-3">
                <span className="text-[10px] font-bold uppercase text-olive-800">
                  Facturado / Cobrado
                </span>
                <p className="mt-0.5 font-serif text-lg font-bold text-olive-800">
                  S/ {stats.totalBilled.toFixed(2)}{' '}
                  <span className="text-xs font-medium text-charcoal-700">
                    (Cob. S/ {stats.totalCollected.toFixed(2)})
                  </span>
                </p>
              </div>
              <div
                className={`rounded-xl border p-3 ${
                  stats.totalPending > 0
                    ? 'border-red-300 bg-red-50/70'
                    : 'border-sand-200 bg-white'
                }`}
              >
                <span className="text-[10px] font-bold uppercase text-charcoal-700">
                  Saldo Pendiente
                </span>
                <p
                  className={`mt-0.5 font-serif text-xl font-bold ${
                    stats.totalPending > 0 ? 'text-red-700' : 'text-charcoal-900'
                  }`}
                >
                  S/ {stats.totalPending.toFixed(2)}
                </p>
              </div>
            </div>

            {/* Vista previa interactiva */}
            <div className="overflow-hidden rounded-xl border border-sand-200">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sand-200 bg-sand-100 px-3.5 py-2">
                <span className="flex items-center gap-1.5 text-xs font-bold text-charcoal-800">
                  <Table2 className="h-3.5 w-3.5 text-terracotta-600" />
                  Vista previa en vivo de los datos a exportar
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPreviewTab('MINCETUR')}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                      previewTab === 'MINCETUR'
                        ? 'bg-charcoal-900 text-white'
                        : 'bg-white text-charcoal-700 hover:bg-sand-50'
                    }`}
                  >
                    MINCETUR ({filteredGuests.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewTab('FINANZAS')}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                      previewTab === 'FINANZAS'
                        ? 'bg-charcoal-900 text-white'
                        : 'bg-white text-charcoal-700 hover:bg-sand-50'
                    }`}
                  >
                    Reservas y Caja ({filteredReservations.length})
                  </button>
                </div>
              </div>

              <div className="max-h-48 overflow-auto bg-white">
                {previewTab === 'MINCETUR' ? (
                  filteredGuests.length === 0 ? (
                    <p className="p-6 text-center text-xs text-charcoal-700">
                      Ningún huésped coincide con los filtros seleccionados.
                    </p>
                  ) : (
                    <table className="w-full text-left text-[11px]">
                      <thead className="sticky top-0 bg-sand-50 text-charcoal-800">
                        <tr>
                          <th className="px-3 py-2 font-bold">Reserva</th>
                          <th className="px-3 py-2 font-bold">Huésped</th>
                          <th className="px-3 py-2 font-bold">Documento</th>
                          <th className="px-3 py-2 font-bold">Hab.</th>
                          <th className="px-3 py-2 font-bold">Estadía</th>
                          {colStatus && <th className="px-3 py-2 font-bold">Estado</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-sand-100">
                        {filteredGuests.slice(0, 8).map((g) => (
                          <tr key={g.guestId}>
                            <td className="px-3 py-1.5 font-mono font-bold text-terracotta-700">
                              {g.reservationCode}
                            </td>
                            <td className="px-3 py-1.5 font-medium text-charcoal-900">
                              {g.fullName}
                            </td>
                            <td className="px-3 py-1.5 font-mono text-charcoal-700">
                              {g.docType} {g.docNumber}
                            </td>
                            <td className="px-3 py-1.5">#{g.roomNumber}</td>
                            <td className="px-3 py-1.5">
                              {formatDatePE(g.checkIn)} → {formatDatePE(g.checkOut)}
                            </td>
                            {colStatus && (
                              <td className="px-3 py-1.5 font-semibold">
                                {translateStatus(g.reservationStatus)}
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )
                ) : filteredReservations.length === 0 ? (
                  <p className="p-6 text-center text-xs text-charcoal-700">
                    Ninguna reserva coincide con los filtros seleccionados.
                  </p>
                ) : (
                  <table className="w-full text-left text-[11px]">
                    <thead className="sticky top-0 bg-sand-50 text-charcoal-800">
                      <tr>
                        <th className="px-3 py-2 font-bold">Código</th>
                        <th className="px-3 py-2 font-bold">Comprobante</th>
                        <th className="px-3 py-2 font-bold">Titular</th>
                        <th className="px-3 py-2 font-bold">Estado</th>
                        <th className="px-3 py-2 text-right font-bold">Total S/</th>
                        <th className="px-3 py-2 text-right font-bold">Cobrado S/</th>
                        <th className="px-3 py-2 text-right font-bold">Saldo S/</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-sand-100">
                      {filteredReservations.slice(0, 8).map((r) => (
                        <tr key={r.id}>
                          <td className="px-3 py-1.5 font-mono font-bold text-terracotta-700">
                            {r.code}
                          </td>
                          <td className="px-3 py-1.5 font-mono text-charcoal-700">
                            {r.voucherNumber || '-'}
                          </td>
                          <td className="px-3 py-1.5 font-medium text-charcoal-900">
                            {r.holderFirstName} {r.holderLastName}
                          </td>
                          <td className="px-3 py-1.5 font-semibold">
                            {translateStatus(r.status)}
                          </td>
                          <td className="px-3 py-1.5 text-right font-mono">
                            S/ {r.totalAmountPen.toFixed(2)}
                          </td>
                          <td className="px-3 py-1.5 text-right font-mono text-olive-700">
                            S/ {r.amountPaidPen.toFixed(2)}
                          </td>
                          <td
                            className={`px-3 py-1.5 text-right font-mono font-bold ${
                              r.pendingBalancePen > 0.009 ? 'text-red-700' : 'text-charcoal-700'
                            }`}
                          >
                            S/ {r.pendingBalancePen.toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>

            {exportedFeedback && (
              <div className="flex items-center gap-2 rounded-xl border border-olive-600/30 bg-olive-50 px-3.5 py-2.5 text-xs font-semibold text-olive-800">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-olive-600" />
                <span>{exportedFeedback}</span>
              </div>
            )}
          </div>
        </div>

        {/* Pie con botones de descarga */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-sand-200 bg-sand-50 px-6 py-4">
          <p className="text-[11px] text-charcoal-700">
            Incluye <strong>{selectedSheetsCount} hoja(s)</strong> • Compatible con Microsoft Excel, Google Sheets y LibreOffice.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-1.5 rounded-xl border border-sand-300 bg-white px-4 py-2.5 text-xs font-bold text-charcoal-800 hover:bg-sand-100"
            >
              <Download className="h-3.5 w-3.5" />
              CSV Plano (MINCETUR)
            </button>
            <button
              type="button"
              disabled={selectedSheetsCount === 0}
              onClick={handleDownloadXlsx}
              className="inline-flex items-center gap-2 rounded-xl bg-olive-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-olive-700 disabled:cursor-not-allowed disabled:bg-sand-300 disabled:text-charcoal-700"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Descargar Excel Profesional (.xlsx)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
