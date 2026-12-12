'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  AlertTriangle,
  Banknote,
  BedDouble,
  BookOpenCheck,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Clock,
  Crown,
  FileText,
  History,
  Loader2,
  Lock,
  LogOut,
  Printer,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react';
import { PriceDisplay } from '@/components/PriceDisplay';
import {
  calculateAgeExact,
  daysBetween,
  evaluateCheckInWindow,
  formatDatePE,
  getLimaNowParts,
  getTodayLima,
  type LimaNowParts,
} from '@/lib/peru-dates';
import {
  sanitizeTamCodeInput,
  TAM_CODE_MAX_LENGTH,
  validateTamCode,
} from '@/lib/validators';

interface StaffUser {
  id: string;
  email: string;
  name: string;
  role: string;
  locationId?: string | null;
  locationSlug?: string | null;
  locationName?: string | null;
}

interface BranchBalanceItem {
  locationId: string;
  slug: string;
  name: string;
  city: string;
  totalRooms: number;
  occupiedRooms: number;
  reservedRooms: number;
  cleaningRooms: number;
  availableRooms: number;
  occupancyRate: number;
  arrivalsTodayCount: number;
  pendingCheckInsToday: number;
  activeReservationsCount: number;
  todayRevenuePen: number;
  totalBilledPen: number;
  totalCollectedPen: number;
  totalPendingPen: number;
  openComplaintsCount: number;
}

interface LocationItem {
  id: string;
  slug: string;
  name: string;
  city: string;
}

interface RoomItem {
  id: string;
  roomNumber: string;
  name: string;
  category: string;
  maxCapacity: number;
  basePricePen: number;
  status: 'AVAILABLE' | 'RESERVED' | 'OCCUPIED' | 'CLEANING';
  location: LocationItem;
}

interface GuestItem {
  id: string;
  isHolder: boolean;
  firstName: string;
  lastName: string;
  docType: string;
  docNumber: string;
  nationality: string;
  birthDate: string;
}

interface ReservationItem {
  id: string;
  code: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  adultsCount: number;
  status: 'PENDING_PAYMENT' | 'CONFIRMED' | 'CHECKED_IN' | 'CHECKED_OUT' | 'CANCELLED';
  holderFirstName: string;
  holderLastName: string;
  holderEmail: string;
  holderPhone: string;
  holderDocType: string;
  holderDocNumber: string;
  holderNationality: string;
  taxStatus: string;
  notEnteredPeruYet: boolean;
  peruEntryDate: string | null;
  tamCode: string | null;
  daysInPeru: number | null;
  igvExempt: boolean;
  taxExemptionStatus: string;
  voucherType: string;
  voucherNumber?: string | null;
  totalAmountPen: number;
  amountPaidPen: number;
  pendingBalancePen: number;
  idVerifiedAllAdults: boolean;
  tamVerified: boolean;
  reliquidationNote: string | null;
  room: RoomItem;
  guests: GuestItem[];
}

interface GuestRegistryRow {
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

interface ComplaintItem {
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
  detail: string;
  request: string;
  status: 'PENDIENTE' | 'EN_PROCESO' | 'ATENDIDO';
  responseNote: string | null;
  filedDate: string;
  deadlineDate: string;
}

interface DailyBalanceReservationItem {
  id: string;
  code: string;
  holderName: string;
  roomNumber: string;
  locationName: string;
  locationSlug: string;
  checkIn: string;
  checkOut: string;
  status: string;
  voucherType: string;
  voucherNumber: string | null;
  totalAmountPen: number;
  amountPaidPen: number;
  pendingBalancePen: number;
}

interface DailyBalanceRow {
  date: string;
  month: string;
  period: 'PAST' | 'TODAY' | 'UPCOMING';
  reservationsCount: number;
  billedPen: number;
  collectedPen: number;
  pendingPen: number;
  items: DailyBalanceReservationItem[];
}

interface MonthlyBalanceRow {
  month: string;
  reservationsCount: number;
  billedPen: number;
  collectedPen: number;
  pendingPen: number;
  pastReservationsCount: number;
}

interface DashboardData {
  todayLima: string;
  limaNow?: LimaNowParts;
  scope?: {
    isAdmin: boolean;
    role: string;
    locationId: string | null;
    locationSlug: string | null;
    locationName: string | null;
  };
  metrics: {
    totalRooms: number;
    occupiedRooms: number;
    occupancyRate: number;
    arrivalsTodayCount: number;
    pendingCheckInsToday: number;
    todayRevenuePen: number;
    totalActiveRevenuePen: number;
    totalCollectedPen?: number;
    totalPendingPen?: number;
    previousBilledPen?: number;
    previousCollectedPen?: number;
    previousPendingPen?: number;
    openComplaintsCount: number;
  };
  branchBalances?: BranchBalanceItem[];
  historicalBalances?: {
    daily: DailyBalanceRow[];
    monthly: MonthlyBalanceRow[];
  };
  locations: LocationItem[];
  rooms: RoomItem[];
  reservations: ReservationItem[];
  guestRegistry: GuestRegistryRow[];
  complaints: ComplaintItem[];
}

type ActiveTab = 'RESERVATIONS' | 'ROOMS' | 'BALANCES' | 'MINCETUR' | 'COMPLAINTS';

interface CheckInFormState {
  idVerifiedAllAdults: boolean;
  tamVerified: boolean;
  peruEntryDate: string;
  tamCode: string;
}

export default function ReceptionPage() {
  const [authChecked, setAuthChecked] = useState(false);
  const [staffUser, setStaffUser] = useState<StaffUser | null>(null);

  // Login form (producción: sin credenciales prellenadas)
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

  // Dashboard state
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [loadingDash, setLoadingDash] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>('RESERVATIONS');
  const [locationFilter, setLocationFilter] = useState('ALL');
  const [floorFilter, setFloorFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [limaNow, setLimaNow] = useState<LimaNowParts>(() => getLimaNowParts());

  // Estado local de checkboxes + TAM por reserva para desbloquear Check-in
  const [checkInForms, setCheckInForms] = useState<Record<string, CheckInFormState>>({});
  const [complaintNotes, setComplaintNotes] = useState<Record<string, string>>({});

  // Filtros de Historial de Saldos Anteriores
  const [balancePeriod, setBalancePeriod] = useState<'PAST' | 'ALL' | 'TODAY' | 'UPCOMING'>('PAST');
  const [balanceView, setBalanceView] = useState<'DAILY' | 'MONTHLY'>('DAILY');
  const [balanceFromDate, setBalanceFromDate] = useState('');
  const [balanceToDate, setBalanceToDate] = useState('');
  const [balanceMonthFilter, setBalanceMonthFilter] = useState('ALL');
  const [expandedBalanceDate, setExpandedBalanceDate] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoadingDash(true);
    try {
      const res = await fetch('/api/reception/dashboard');
      if (res.status === 401) {
        setStaffUser(null);
        setDashboard(null);
        return;
      }
      const data: DashboardData = await res.json();
      setDashboard(data);
      if (data.limaNow) {
        setLimaNow(data.limaNow);
      } else {
        setLimaNow(getLimaNowParts());
      }

      // Inicializar formularios de verificación para cada reserva
      setCheckInForms((prev) => {
        const next: Record<string, CheckInFormState> = { ...prev };
        for (const r of data.reservations) {
          if (!next[r.id]) {
            next[r.id] = {
              idVerifiedAllAdults: r.idVerifiedAllAdults,
              tamVerified: r.tamVerified,
              peruEntryDate: r.peruEntryDate || data.todayLima,
              tamCode: r.tamCode || '',
            };
          }
        }
        return next;
      });

      setComplaintNotes((prev) => {
        const next = { ...prev };
        for (const c of data.complaints) {
          if (next[c.id] === undefined) {
            next[c.id] = c.responseNote || '';
          }
        }
        return next;
      });
    } catch {
      setToast({ type: 'err', text: 'Error al cargar datos del panel de recepción.' });
    } finally {
      setLoadingDash(false);
    }
  }, []);

  useEffect(() => {
    async function checkSession() {
      try {
        const res = await fetch('/api/auth/me');
        const data = await res.json();
        if (data.authenticated && data.user) {
          setStaffUser(data.user);
        }
      } finally {
        setAuthChecked(true);
      }
    }
    checkSession();
  }, []);

  useEffect(() => {
    if (staffUser) {
      loadDashboard();
    }
  }, [staffUser, loadDashboard]);

  // Actualizar reloj oficial America/Lima cada 30 segundos para habilitar/bloquear Check-in a las 15:00 h
  useEffect(() => {
    const timer = setInterval(() => {
      setLimaNow(getLimaNowParts());
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoginLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginError(data.error || 'Error de autenticación.');
      } else {
        setStaffUser(data.user);
      }
    } catch {
      setLoginError('Error de conexión.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    setStaffUser(null);
    setDashboard(null);
    setLocationFilter('ALL');
    setFloorFilter('ALL');
    setSearchQuery('');
  };

  const handleRoomStatusChange = async (roomId: string, status: RoomItem['status']) => {
    setBusyId(roomId);
    setToast(null);
    try {
      const res = await fetch(`/api/reception/rooms/${roomId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast({ type: 'err', text: data.error || 'Error al actualizar habitación.' });
      } else {
        setToast({ type: 'ok', text: `Habitación #${data.room.roomNumber} actualizada a ${status}.` });
        await loadDashboard();
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleReservationAction = async (
    reservation: ReservationItem,
    action: 'CHECK_IN' | 'CHECK_OUT' | 'CANCEL' | 'RELIQUIDATE_IGV18' | 'SETTLE_BALANCE'
  ) => {
    setBusyId(reservation.id);
    setToast(null);
    const form = checkInForms[reservation.id] || {
      idVerifiedAllAdults: false,
      tamVerified: false,
      peruEntryDate: '',
      tamCode: '',
    };

    try {
      const res = await fetch(`/api/reception/reservations/${reservation.id}/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          idVerifiedAllAdults: form.idVerifiedAllAdults,
          tamVerified: form.tamVerified,
          peruEntryDate: form.peruEntryDate,
          tamCode: form.tamCode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast({ type: 'err', text: data.error || 'No se pudo completar la operación.' });
      } else {
        setToast({ type: 'ok', text: data.message || 'Operación ejecutada.' });
        await loadDashboard();
      }
    } catch {
      setToast({ type: 'err', text: 'Error de red.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleUpdateComplaint = async (
    complaintId: string,
    status: ComplaintItem['status']
  ) => {
    setBusyId(complaintId);
    setToast(null);
    try {
      const res = await fetch(`/api/reception/complaints/${complaintId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status,
          responseNote: complaintNotes[complaintId] ?? '',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast({ type: 'err', text: data.error || 'No se pudo actualizar.' });
      } else {
        setToast({
          type: 'ok',
          text: `Hoja ${data.complaint.code} actualizada a ${data.complaint.status}.`,
        });
        await loadDashboard();
      }
    } finally {
      setBusyId(null);
    }
  };

  const isAdmin = dashboard?.scope?.isAdmin ?? staffUser?.role === 'ADMIN';

  const selectedBranchBalance = useMemo(() => {
    if (!dashboard?.branchBalances || dashboard.branchBalances.length === 0) return null;
    if (!isAdmin) return dashboard.branchBalances[0];
    if (locationFilter === 'ALL') return null;
    return dashboard.branchBalances.find((b) => b.slug === locationFilter) ?? null;
  }, [dashboard, isAdmin, locationFilter]);

  const filteredGuestRegistry = useMemo(() => {
    if (!dashboard) return [];
    if (!isAdmin || locationFilter === 'ALL') return dashboard.guestRegistry;
    const locObj = dashboard.locations.find((l) => l.slug === locationFilter);
    if (!locObj) return dashboard.guestRegistry;
    return dashboard.guestRegistry.filter((g) => g.locationName === locObj.name);
  }, [dashboard, isAdmin, locationFilter]);

  const filteredComplaints = useMemo(() => {
    if (!dashboard) return [];
    if (!isAdmin || locationFilter === 'ALL') return dashboard.complaints;
    const locObj = dashboard.locations.find((l) => l.slug === locationFilter);
    if (!locObj) return dashboard.complaints;
    return dashboard.complaints.filter((c) => c.locationName === locObj.name);
  }, [dashboard, isAdmin, locationFilter]);

  const availableBalanceMonths = useMemo(() => {
    const months = dashboard?.historicalBalances?.monthly ?? [];
    return months.map((m) => m.month);
  }, [dashboard]);

  const filteredDailyBalances = useMemo(() => {
    const rawDaily = dashboard?.historicalBalances?.daily ?? [];
    return rawDaily
      .map((day) => {
        const scopedItems =
          locationFilter === 'ALL'
            ? day.items
            : day.items.filter((it) => it.locationSlug === locationFilter);
        if (scopedItems.length === 0) return null;
        const billedPen = Math.round(scopedItems.reduce((s, it) => s + it.totalAmountPen, 0) * 100) / 100;
        const collectedPen = Math.round(scopedItems.reduce((s, it) => s + it.amountPaidPen, 0) * 100) / 100;
        const pendingPen = Math.round(scopedItems.reduce((s, it) => s + it.pendingBalancePen, 0) * 100) / 100;
        return {
          ...day,
          reservationsCount: scopedItems.length,
          billedPen,
          collectedPen,
          pendingPen,
          items: scopedItems,
        };
      })
      .filter((d): d is DailyBalanceRow => d !== null)
      .filter((day) => {
        if (balancePeriod !== 'ALL' && day.period !== balancePeriod) return false;
        if (balanceMonthFilter !== 'ALL' && day.month !== balanceMonthFilter) return false;
        if (balanceFromDate && day.date < balanceFromDate) return false;
        if (balanceToDate && day.date > balanceToDate) return false;
        return true;
      });
  }, [dashboard, locationFilter, balancePeriod, balanceMonthFilter, balanceFromDate, balanceToDate]);

  const filteredMonthlyBalances = useMemo(() => {
    const map = new Map<string, MonthlyBalanceRow>();
    for (const day of filteredDailyBalances) {
      const existing = map.get(day.month) ?? {
        month: day.month,
        reservationsCount: 0,
        billedPen: 0,
        collectedPen: 0,
        pendingPen: 0,
        pastReservationsCount: 0,
      };
      existing.reservationsCount += day.reservationsCount;
      if (day.period === 'PAST') existing.pastReservationsCount += day.reservationsCount;
      existing.billedPen = Math.round((existing.billedPen + day.billedPen) * 100) / 100;
      existing.collectedPen = Math.round((existing.collectedPen + day.collectedPen) * 100) / 100;
      existing.pendingPen = Math.round((existing.pendingPen + day.pendingPen) * 100) / 100;
      map.set(day.month, existing);
    }
    return Array.from(map.values()).sort((a, b) => b.month.localeCompare(a.month));
  }, [filteredDailyBalances]);

  const filteredBalancesSummary = useMemo(() => {
    const billedPen =
      Math.round(filteredDailyBalances.reduce((s, d) => s + d.billedPen, 0) * 100) / 100;
    const collectedPen =
      Math.round(filteredDailyBalances.reduce((s, d) => s + d.collectedPen, 0) * 100) / 100;
    const pendingPen =
      Math.round(filteredDailyBalances.reduce((s, d) => s + d.pendingPen, 0) * 100) / 100;
    const reservationsCount = filteredDailyBalances.reduce(
      (s, d) => s + d.reservationsCount,
      0
    );
    return { billedPen, collectedPen, pendingPen, reservationsCount };
  }, [filteredDailyBalances]);

  const filteredReservations = useMemo(() => {
    if (!dashboard) return [];
    const q = searchQuery.trim().toLowerCase();
    return dashboard.reservations.filter((r) => {
      if (locationFilter !== 'ALL' && r.room.location.slug !== locationFilter) {
        return false;
      }
      if (!q) return true;
      return (
        r.code.toLowerCase().includes(q) ||
        `${r.holderFirstName} ${r.holderLastName}`.toLowerCase().includes(q) ||
        r.holderDocNumber.toLowerCase().includes(q) ||
        r.room.location.name.toLowerCase().includes(q)
      );
    });
  }, [dashboard, locationFilter, searchQuery]);

  const filteredRooms = useMemo(() => {
    if (!dashboard) return [];
    return dashboard.rooms.filter((r) => {
      if (locationFilter !== 'ALL' && r.location.slug !== locationFilter) return false;
      if (floorFilter !== 'ALL' && !r.roomNumber.startsWith(floorFilter)) return false;
      return true;
    });
  }, [dashboard, locationFilter, floorFilter]);

  // Agrupar habitaciones por Sede y luego por Piso (4 por piso: 101-104 ... 501-504)
  const roomsGroupedByHotelAndFloor = useMemo(() => {
    const byHotel = new Map<
      string,
      { location: LocationItem; floors: Map<string, RoomItem[]> }
    >();
    for (const room of filteredRooms) {
      let entry = byHotel.get(room.location.id);
      if (!entry) {
        entry = { location: room.location, floors: new Map() };
        byHotel.set(room.location.id, entry);
      }
      const floor = room.roomNumber.charAt(0) || '1';
      const list = entry.floors.get(floor) || [];
      list.push(room);
      entry.floors.set(floor, list);
    }
    return Array.from(byHotel.values()).map((h) => ({
      location: h.location,
      floors: Array.from(h.floors.entries())
        .sort(([a], [b]) => Number(a) - Number(b))
        .map(([floor, rooms]) => ({
          floor,
          rooms: rooms.sort((a, b) => a.roomNumber.localeCompare(b.roomNumber)),
        })),
    }));
  }, [filteredRooms]);

  if (!authChecked) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-terracotta-600" />
      </div>
    );
  }

  // PANTALLA DE LOGIN (SIN CREDENCIALES DEMO EXPUESTAS)
  if (!staffUser) {
    return (
      <div className="mx-auto max-w-md px-4 py-14 sm:px-6">
        <div className="rounded-2xl border border-sand-200 bg-white p-7 shadow-md">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-olive-600 text-white">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h1 className="font-serif text-2xl font-bold text-charcoal-900">
                Acceso a Paneles — Recepción y Administración
              </h1>
              <p className="text-xs text-charcoal-700">
                Tierra Viva Trujillo (+18) — Ingreso restringido para personal autorizado.
              </p>
            </div>
          </div>

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-charcoal-800">
                Correo institucional
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="usuario@tierraviva.pe"
                required
                className="w-full rounded-xl border border-sand-300 bg-sand-50 px-3.5 py-2.5 text-sm focus:border-olive-600 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-charcoal-800">
                Contraseña
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="w-full rounded-xl border border-sand-300 bg-sand-50 px-3.5 py-2.5 text-sm focus:border-olive-600 focus:bg-white focus:outline-none"
              />
            </div>

            {loginError && (
              <div className="flex items-center gap-2 rounded-xl bg-red-50 px-3 py-2.5 text-xs font-semibold text-red-700">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {loginError}
              </div>
            )}

            <button
              type="submit"
              disabled={loginLoading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-charcoal-900 px-4 py-3 text-sm font-bold text-white hover:bg-charcoal-800 disabled:opacity-60"
            >
              {loginLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ShieldCheck className="h-4 w-4" />
              )}
              Ingresar al Panel
            </button>
          </form>
        </div>
      </div>
    );
  }

  const roomStatusMeta: Record<
    RoomItem['status'],
    { label: string; badge: string }
  > = {
    AVAILABLE: { label: 'Disponible', badge: 'bg-olive-50 text-olive-700 ring-olive-600/30' },
    RESERVED: { label: 'Reservada', badge: 'bg-amber-50 text-amber-800 ring-amber-600/30' },
    OCCUPIED: { label: 'Ocupada', badge: 'bg-terracotta-50 text-terracotta-700 ring-terracotta-600/30' },
    CLEANING: { label: 'En Limpieza', badge: 'bg-blue-50 text-blue-700 ring-blue-600/30' },
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Cabecera */}
      <div className="no-print flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            {isAdmin ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-charcoal-900 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                <Crown className="h-3.5 w-3.5" />
                Administrador General — Tierra Viva Trujillo (20 hab.)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-terracotta-600 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">
                <Building2 className="h-3.5 w-3.5" />
                Recepción Exclusiva • {dashboard?.scope?.locationName || staffUser.locationName || 'Mi Sede'}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-olive-600">
              <Clock className="h-3.5 w-3.5" />
              Lima: {formatDatePE(limaNow.dateStr || dashboard?.todayLima || getTodayLima())} • {limaNow.timeStr} h (Check-in 15:00 h)
            </span>
          </div>
          <h1 className="mt-1.5 font-serif text-3xl font-bold text-charcoal-900">
            {isAdmin
              ? 'Panel de Administración General — Balance por Sede'
              : `Panel de Recepción — ${dashboard?.scope?.locationName || staffUser.locationName || 'Sede'}`}
          </h1>
          <p className="text-xs text-charcoal-700">
            Sesión activa: <strong>{staffUser.name}</strong> ({staffUser.email})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadDashboard}
            disabled={loadingDash}
            className="inline-flex items-center gap-1.5 rounded-xl border border-sand-300 bg-white px-3.5 py-2 text-xs font-semibold text-charcoal-800 hover:bg-sand-100"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingDash ? 'animate-spin' : ''}`} />
            Actualizar
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-xl bg-charcoal-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-charcoal-800"
          >
            <LogOut className="h-3.5 w-3.5" />
            Cerrar sesión
          </button>
        </div>
      </div>

      {/* Notificaciones */}
      {toast && (
        <div
          className={`no-print mt-4 flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs font-semibold ${
            toast.type === 'ok'
              ? 'border-olive-600/30 bg-olive-50 text-olive-800'
              : 'border-red-300 bg-red-50 text-red-800'
          }`}
        >
          {toast.type === 'ok' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* DASHBOARD DIARIO Y BALANCE POR SEDE */}
      {dashboard && (
        <>
          {/* VISTA ADMINISTRADOR GENERAL: Balance de Tierra Viva Trujillo (20 hab.) */}
          {isAdmin && dashboard.branchBalances && dashboard.branchBalances.length > 0 && (
            <section className="no-print mt-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-serif text-xl font-bold text-charcoal-900">
                    Balance Financiero y Operativo — Tierra Viva Trujillo
                  </h2>
                  <p className="text-xs text-charcoal-700">
                    Resumen consolidado de las 20 habitaciones (5 pisos: 101–504), caja cobrada y saldo pendiente por cobrar.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setBalancePeriod('PAST');
                    setActiveTab('BALANCES');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-terracotta-50 px-3.5 py-2 text-xs font-bold text-terracotta-700 ring-1 ring-terracotta-500/30 transition-colors hover:bg-terracotta-100"
                >
                  <History className="h-4 w-4" />
                  Ver saldos anteriores →
                </button>
              </div>

              <div className="grid gap-4 md:grid-cols-1">
                {dashboard.branchBalances.map((branch) => {
                  const isSelected = locationFilter === branch.slug;
                  return (
                    <div
                      key={branch.locationId}
                      className={`flex flex-col justify-between rounded-2xl border-2 bg-white p-5 shadow-sm transition-all ${
                        isSelected
                          ? 'border-terracotta-600 ring-2 ring-terracotta-500/20'
                          : 'border-sand-200 hover:border-sand-300'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-terracotta-600">
                              Sede {branch.city}
                            </span>
                            <h3 className="font-serif text-base font-bold text-charcoal-900">
                              {branch.name}
                            </h3>
                          </div>
                          <span className="rounded-full bg-sand-100 px-2 py-0.5 text-[11px] font-bold text-charcoal-800">
                            {branch.occupancyRate}% ocup.
                          </span>
                        </div>

                        <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-sand-50 p-2.5 text-[11px]">
                          <div>
                            <span className="block text-charcoal-700/80">Habitaciones</span>
                            <strong className="text-charcoal-900">
                              {branch.occupiedRooms}/{branch.totalRooms} ocup.
                            </strong>
                            <span className="block text-[10px] text-charcoal-700">
                              {branch.availableRooms} disp. • {branch.cleaningRooms} limp.
                            </span>
                          </div>
                          <div>
                            <span className="block text-charcoal-700/80">Llegadas hoy</span>
                            <strong className="text-charcoal-900">
                              {branch.arrivalsTodayCount} llegada(s)
                            </strong>
                            <span className="block text-[10px] text-charcoal-700">
                              {branch.pendingCheckInsToday} pend. check-in
                            </span>
                          </div>
                        </div>

                        <div className="mt-3 space-y-1.5 border-t border-sand-200 pt-3 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="text-charcoal-700">Ingresos de hoy</span>
                            <PriceDisplay
                              amountPen={branch.todayRevenuePen}
                              className="font-bold text-charcoal-900"
                              align="right"
                            />
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-charcoal-700">Facturado sede</span>
                            <PriceDisplay
                              amountPen={branch.totalBilledPen}
                              className="font-semibold text-charcoal-900"
                              align="right"
                            />
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-olive-700">Cobrado (Caja/Flow)</span>
                            <PriceDisplay
                              amountPen={branch.totalCollectedPen}
                              className="font-bold text-olive-700"
                              align="right"
                            />
                          </div>
                          <div className="flex items-center justify-between">
                            <span className={branch.totalPendingPen > 0 ? 'font-semibold text-red-700' : 'text-charcoal-700'}>
                              Saldo pendiente
                            </span>
                            <PriceDisplay
                              amountPen={branch.totalPendingPen}
                              className={branch.totalPendingPen > 0 ? 'font-bold text-red-700' : 'font-medium text-charcoal-700'}
                              align="right"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-sand-100 pt-3">
                        <span className="text-[11px] text-charcoal-700">
                          Reclamos abiertos: <strong>{branch.openComplaintsCount}</strong>
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setLocationFilter(isSelected ? 'ALL' : branch.slug)
                          }
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                            isSelected
                              ? 'bg-terracotta-600 text-white'
                              : 'bg-charcoal-900 text-white hover:bg-charcoal-800'
                          }`}
                        >
                          {isSelected ? 'Filtrando sede ✓' : 'Ver sede →'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Resumen Consolidado del Administrador (solo cuando existen múltiples sedes) */}
              {dashboard.branchBalances.length > 1 && (
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-charcoal-900/15 bg-charcoal-900 px-5 py-4 text-white">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-amber-300">
                    Consolidado Cadena Tierra Viva (Suma de las 4 sedes)
                  </span>
                  <p className="text-xs text-sand-300">
                    {dashboard.metrics.occupiedRooms}/{dashboard.metrics.totalRooms} habitaciones ocupadas ({dashboard.metrics.occupancyRate}%) • {dashboard.metrics.arrivalsTodayCount} llegada(s) hoy • {dashboard.metrics.openComplaintsCount} reclamo(s) abiertos
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-6 text-right">
                  <div>
                    <span className="block text-[10px] uppercase text-sand-300">Facturado Total</span>
                    <PriceDisplay
                      amountPen={dashboard.metrics.totalActiveRevenuePen}
                      className="text-sm font-bold text-white"
                      subClassName="text-[10px] text-sand-300"
                      align="right"
                    />
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase text-olive-200">Cobrado Total</span>
                    <PriceDisplay
                      amountPen={dashboard.metrics.totalCollectedPen ?? 0}
                      className="text-sm font-bold text-olive-200"
                      subClassName="text-[10px] text-sand-300"
                      align="right"
                    />
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase text-amber-300">Saldo Pendiente</span>
                    <PriceDisplay
                      amountPen={dashboard.metrics.totalPendingPen ?? 0}
                      className="text-sm font-bold text-amber-300"
                      subClassName="text-[10px] text-sand-300"
                      align="right"
                    />
                  </div>
                </div>
              </div>
              )}
            </section>
          )}

          {/* VISTA DE RECEPCIONISTA DE SEDE (o detalle de sede filtrada por Admin) */}
          {(!isAdmin || selectedBranchBalance) && (() => {
            const b = selectedBranchBalance;
            const scopeTitle = b ? b.name : dashboard.scope?.locationName || 'Mi Sede';
            const occRate = b ? b.occupancyRate : dashboard.metrics.occupancyRate;
            const occRooms = b ? b.occupiedRooms : dashboard.metrics.occupiedRooms;
            const totRooms = b ? b.totalRooms : dashboard.metrics.totalRooms;
            const arrivals = b ? b.arrivalsTodayCount : dashboard.metrics.arrivalsTodayCount;
            const pendCheckIn = b ? b.pendingCheckInsToday : dashboard.metrics.pendingCheckInsToday;
            const todayRev = b ? b.todayRevenuePen : dashboard.metrics.todayRevenuePen;
            const billed = b ? b.totalBilledPen : dashboard.metrics.totalActiveRevenuePen;
            const collected = b ? b.totalCollectedPen : (dashboard.metrics.totalCollectedPen ?? 0);
            const pending = b ? b.totalPendingPen : (dashboard.metrics.totalPendingPen ?? 0);
            const openComp = b ? b.openComplaintsCount : dashboard.metrics.openComplaintsCount;

            return (
              <section className="no-print mt-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-serif text-lg font-bold text-charcoal-900">
                    Balance Operativo y Financiero — {scopeTitle}
                  </h2>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setBalancePeriod('PAST');
                        setActiveTab('BALANCES');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full bg-terracotta-50 px-3 py-1 text-[11px] font-bold text-terracotta-700 ring-1 ring-terracotta-500/30 transition-colors hover:bg-terracotta-100"
                    >
                      <History className="h-3.5 w-3.5" />
                      Ver saldos anteriores →
                    </button>
                    <span className="rounded-full bg-olive-50 px-3 py-0.5 text-[11px] font-bold text-olive-800 ring-1 ring-olive-600/30">
                      Datos exclusivos de esta sede
                    </span>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-2xl border border-sand-200 bg-white p-5 shadow-sm">
                    <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-charcoal-700">
                      <span>Ocupación Sede</span>
                      <BedDouble className="h-4 w-4 text-terracotta-600" />
                    </div>
                    <p className="mt-2 font-serif text-3xl font-bold text-charcoal-900">
                      {occRate}%
                    </p>
                    <p className="mt-1 text-xs text-charcoal-700">
                      {occRooms} de {totRooms} habitaciones ocupadas
                    </p>
                  </div>

                  <div className="rounded-2xl border border-sand-200 bg-white p-5 shadow-sm">
                    <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-charcoal-700">
                      <span>Llegadas Hoy</span>
                      <Users className="h-4 w-4 text-olive-600" />
                    </div>
                    <p className="mt-2 font-serif text-3xl font-bold text-charcoal-900">
                      {arrivals}
                    </p>
                    <p className="mt-1 text-xs text-charcoal-700">
                      {pendCheckIn} pendiente(s) de Check-in
                    </p>
                  </div>

                  <div className="rounded-2xl border border-sand-200 bg-white p-5 shadow-sm">
                    <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-charcoal-700">
                      <span>Ingresos del Día</span>
                      <TrendingUp className="h-4 w-4 text-terracotta-600" />
                    </div>
                    <div className="mt-2">
                      <PriceDisplay
                        amountPen={todayRev}
                        className="font-serif text-2xl font-bold text-charcoal-900"
                      />
                    </div>
                    <p className="mt-1 text-[11px] text-charcoal-700">
                      Estancias activas hoy en {scopeTitle}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-sand-200 bg-white p-5 shadow-sm">
                    <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-charcoal-700">
                      <span>Reclamaciones Sede</span>
                      <BookOpenCheck className="h-4 w-4 text-amber-600" />
                    </div>
                    <p className="mt-2 font-serif text-3xl font-bold text-charcoal-900">
                      {openComp}
                    </p>
                    <p className="mt-1 text-xs text-charcoal-700">
                      Pendientes/en proceso (máx. 15 días hábiles)
                    </p>
                  </div>
                </div>

                {/* Balance de Caja exclusivo de la sede */}
                <div className="grid gap-3 rounded-2xl border border-sand-200 bg-sand-50 p-4 sm:grid-cols-3">
                  <div className="rounded-xl bg-white p-3.5 ring-1 ring-sand-200">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-charcoal-700">
                      Facturado Total ({scopeTitle})
                    </span>
                    <div className="mt-1">
                      <PriceDisplay
                        amountPen={billed}
                        className="font-serif text-xl font-bold text-charcoal-900"
                      />
                    </div>
                  </div>
                  <div className="rounded-xl bg-olive-50/70 p-3.5 ring-1 ring-olive-600/25">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-olive-800">
                      Cobrado en Caja / Flow
                    </span>
                    <div className="mt-1">
                      <PriceDisplay
                        amountPen={collected}
                        className="font-serif text-xl font-bold text-olive-700"
                      />
                    </div>
                  </div>
                  <div className={`rounded-xl p-3.5 ring-1 ${pending > 0 ? 'bg-red-50/70 ring-red-300' : 'bg-white ring-sand-200'}`}>
                    <span className={`text-[11px] font-bold uppercase tracking-wider ${pending > 0 ? 'text-red-800' : 'text-charcoal-700'}`}>
                      Saldo Pendiente por Cobrar
                    </span>
                    <div className="mt-1">
                      <PriceDisplay
                        amountPen={pending}
                        className={`font-serif text-xl font-bold ${pending > 0 ? 'text-red-700' : 'text-charcoal-900'}`}
                      />
                    </div>
                  </div>
                </div>
              </section>
            );
          })()}

          {/* PESTAÑAS DEL PANEL */}
          <div className="no-print mt-8 flex flex-wrap gap-2 border-b border-sand-200 pb-3">
            <button
              type="button"
              onClick={() => setActiveTab('RESERVATIONS')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
                activeTab === 'RESERVATIONS'
                  ? 'bg-charcoal-900 text-white'
                  : 'border border-sand-300 bg-white text-charcoal-700 hover:bg-sand-100'
              }`}
            >
              <ClipboardList className="h-4 w-4" />
              Gestión de Reservas ({filteredReservations.length})
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('ROOMS')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
                activeTab === 'ROOMS'
                  ? 'bg-charcoal-900 text-white'
                  : 'border border-sand-300 bg-white text-charcoal-700 hover:bg-sand-100'
              }`}
            >
              <BedDouble className="h-4 w-4" />
              Gestión de Habitaciones ({filteredRooms.length})
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('BALANCES')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
                activeTab === 'BALANCES'
                  ? 'bg-charcoal-900 text-white'
                  : 'border border-sand-300 bg-white text-charcoal-700 hover:bg-sand-100'
              }`}
            >
              <History className="h-4 w-4" />
              Historial de Saldos ({dashboard.historicalBalances?.daily.length ?? 0})
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('MINCETUR')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
                activeTab === 'MINCETUR'
                  ? 'bg-charcoal-900 text-white'
                  : 'border border-sand-300 bg-white text-charcoal-700 hover:bg-sand-100'
              }`}
            >
              <FileText className="h-4 w-4" />
              Registro de Huéspedes (MINCETUR) ({filteredGuestRegistry.length})
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('COMPLAINTS')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
                activeTab === 'COMPLAINTS'
                  ? 'bg-charcoal-900 text-white'
                  : 'border border-sand-300 bg-white text-charcoal-700 hover:bg-sand-100'
              }`}
            >
              <BookOpenCheck className="h-4 w-4" />
              Libro de Reclamaciones ({filteredComplaints.length})
            </button>
          </div>

          {/* ================= TAB 1: GESTIÓN DE RESERVAS ================= */}
          {activeTab === 'RESERVATIONS' && (
            <div className="mt-6 space-y-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar por código (ej. TV-8401), nombre o documento..."
                  className="w-full rounded-xl border border-sand-300 bg-white px-4 py-2 text-sm sm:max-w-md"
                />
                {isAdmin && dashboard.locations.length > 1 && (
                  <select
                    value={locationFilter}
                    onChange={(e) => setLocationFilter(e.target.value)}
                    className="rounded-xl border border-sand-300 bg-white px-3.5 py-2 text-sm"
                  >
                    <option value="ALL">Todas las sedes</option>
                    {dashboard.locations.map((loc) => (
                      <option key={loc.id} value={loc.slug}>
                        {loc.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="space-y-4">
                {filteredReservations.map((res) => {
                  const form = checkInForms[res.id] || {
                    idVerifiedAllAdults: res.idVerifiedAllAdults,
                    tamVerified: res.tamVerified,
                    peruEntryDate: res.peruEntryDate || dashboard.todayLima,
                    tamCode: res.tamCode || '',
                  };

                  const liveTamDays =
                    res.igvExempt && form.peruEntryDate
                      ? daysBetween(form.peruEntryDate, res.checkOut)
                      : null;

                  // Regla de bloqueo estricto en botón "Confirmar Check-in":
                  // 1) Fecha y hora oficial de ingreso en America/Lima (>= checkIn 15:00 h y < checkOut)
                  // 2) Habitación lista (no puede estar Ocupada ni En Limpieza)
                  // 3) Siempre requiere idVerifiedAllAdults === true (ESNNA +18)
                  // 4) Si igvExempt === true, requiere tamVerified === true, tamCode >= 4, fecha válida y <= 60 días
                  const checkInWindow = evaluateCheckInWindow(
                    res.checkIn,
                    res.checkOut,
                    limaNow
                  );
                  const roomReadyForCheckIn =
                    res.room.status !== 'OCCUPIED' && res.room.status !== 'CLEANING';

                  const tamValidationError = res.igvExempt
                    ? validateTamCode(form.tamCode)
                    : null;

                  const canConfirmCheckIn =
                    checkInWindow.allowed &&
                    roomReadyForCheckIn &&
                    form.idVerifiedAllAdults &&
                    (!res.igvExempt ||
                      (form.tamVerified &&
                        tamValidationError === null &&
                        Boolean(form.peruEntryDate) &&
                        liveTamDays !== null &&
                        liveTamDays <= 60));

                  const statusStyles: Record<string, string> = {
                    PENDING_PAYMENT: 'bg-purple-50 text-purple-800 ring-purple-600/30',
                    CONFIRMED: 'bg-amber-50 text-amber-800 ring-amber-600/30',
                    CHECKED_IN: 'bg-olive-50 text-olive-700 ring-olive-600/30',
                    CHECKED_OUT: 'bg-sand-200 text-charcoal-800 ring-charcoal-700/20',
                    CANCELLED: 'bg-red-50 text-red-700 ring-red-600/30',
                  };

                  return (
                    <div
                      key={res.id}
                      className="rounded-2xl border border-sand-200 bg-white p-5 shadow-sm"
                    >
                      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-lg bg-charcoal-900 px-2.5 py-0.5 font-mono text-xs font-bold text-white">
                              {res.code}
                            </span>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ${statusStyles[res.status]}`}
                            >
                              {res.status}
                            </span>
                            {res.igvExempt && (
                              <span className="rounded-full bg-olive-50 px-2.5 py-0.5 text-[11px] font-bold text-olive-700 ring-1 ring-olive-600/30">
                                D.L. N.° 919 • IGV 0% Hospedaje
                              </span>
                            )}
                            {res.taxExemptionStatus === 'RELIQUIDATED_IGV18' && (
                              <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-bold text-red-700 ring-1 ring-red-600/30">
                                Re-liquidada IGV 10.5%
                              </span>
                            )}
                          </div>

                          <h3 className="font-serif text-lg font-bold text-charcoal-900">
                            {res.holderFirstName} {res.holderLastName}{' '}
                            <span className="text-xs font-normal text-charcoal-700">
                              ({res.holderDocType} {res.holderDocNumber} • {res.holderNationality})
                            </span>
                          </h3>
                          <p className="text-xs text-charcoal-700">
                            <strong>{res.room.location.name}</strong> — {res.room.name} (Hab. #
                            {res.room.roomNumber}) • {formatDatePE(res.checkIn)} al{' '}
                            {formatDatePE(res.checkOut)} ({res.nights} noches, {res.adultsCount}{' '}
                            adulto/s)
                          </p>

                          {/* Lista rápida de huéspedes de esta reserva */}
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {res.guests.map((g) => (
                              <span
                                key={g.id}
                                className="rounded-md bg-sand-100 px-2 py-0.5 text-[11px] text-charcoal-800"
                              >
                                {g.isHolder ? 'Titular' : 'Acomp.'}: {g.firstName} {g.lastName} (
                                {g.docType} {g.docNumber} •{' '}
                                {calculateAgeExact(g.birthDate, dashboard.todayLima)} años)
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="flex flex-col items-start gap-1 lg:items-end">
                          <PriceDisplay
                            amountPen={res.totalAmountPen}
                            className="text-lg font-bold text-charcoal-900"
                            align="right"
                          />
                          <span className="text-[11px] text-charcoal-700">
                            Comprobante: <strong>{res.voucherType}</strong>
                            {res.voucherNumber ? (
                              <span className="ml-1 rounded bg-sand-100 px-1.5 py-0.5 font-mono font-bold text-terracotta-700">
                                {res.voucherNumber}
                              </span>
                            ) : null}
                          </span>
                          {res.pendingBalancePen > 0 && (
                            <span className="rounded-lg bg-red-50 px-2.5 py-1 text-xs font-bold text-red-700 ring-1 ring-red-300">
                              Saldo pendiente: S/ {res.pendingBalancePen.toFixed(2)}
                            </span>
                          )}
                          <Link
                            href={`/comprobante/${res.code}`}
                            className="mt-1 text-xs font-semibold text-terracotta-600 hover:underline"
                          >
                            Ver comprobante imprimible →
                          </Link>
                        </div>
                      </div>

                      {/* AVISO PARA RESERVAS CON PAGO PENDIENTE EN FLOW */}
                      {res.status === 'PENDING_PAYMENT' && (
                        <div className="mt-4 flex flex-col gap-3 rounded-xl border border-purple-200 bg-purple-50/70 p-4 text-xs text-purple-900 sm:flex-row sm:items-center sm:justify-between">
                          <div className="flex items-start gap-2">
                            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-purple-700" />
                            <span>
                              <strong>Pago pendiente en Flow (S/ 1.00 referencial):</strong> esta reserva aún no se ha confirmado y no bloquea la habitación ni permite Check-in hasta acreditarse el pago.
                            </span>
                          </div>
                          <button
                            type="button"
                            disabled={busyId === res.id}
                            onClick={() => handleReservationAction(res, 'CANCEL')}
                            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                          >
                            Anular orden pendiente
                          </button>
                        </div>
                      )}

                      {/* CONTROLES DE VERIFICACIÓN OBLIGATORIA PARA CHECK-IN */}
                      {res.status === 'CONFIRMED' && (
                        <div className="mt-4 space-y-3 rounded-xl border border-sand-200 bg-sand-50 p-4">
                          {/* Alerta de bloqueo por fecha/hora oficial de Check-in (15:00 h Lima) */}
                          {!checkInWindow.allowed && (
                            <div
                              className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
                                checkInWindow.code === 'EXPIRED'
                                  ? 'border-red-300 bg-red-50 text-red-800'
                                  : 'border-amber-300 bg-amber-50 text-amber-900'
                              }`}
                            >
                              <Clock className="mt-0.5 h-4 w-4 shrink-0" />
                              <span>{checkInWindow.reason}</span>
                            </div>
                          )}

                          {/* Alerta si la habitación sigue Ocupada o En Limpieza */}
                          {checkInWindow.allowed && !roomReadyForCheckIn && (
                            <div className="flex items-start gap-2.5 rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-800">
                              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                              <span>
                                Habitación #{res.room.roomNumber} no lista para ingreso: estado actual{' '}
                                <strong>
                                  {res.room.status === 'OCCUPIED' ? 'Ocupada' : 'En Limpieza'}
                                </strong>
                                . Libérala en la pestaña &quot;Gestión de Habitaciones&quot; antes de confirmar Check-in.
                              </span>
                            </div>
                          )}

                          {/* Checklist ESNNA +18 obligatorio */}
                          <label className="flex cursor-pointer items-start gap-2.5 text-xs font-semibold text-charcoal-900">
                            <input
                              type="checkbox"
                              checked={form.idVerifiedAllAdults}
                              onChange={(e) =>
                                setCheckInForms((prev) => ({
                                  ...prev,
                                  [res.id]: {
                                    ...form,
                                    idVerifiedAllAdults: e.target.checked,
                                  },
                                }))
                              }
                              className="mt-0.5 h-4 w-4 accent-olive-600"
                            />
                            <span>
                              [Obligatorio ESNNA / Ley N.° 30802] Documento de identidad físico verificado para todos los huéspedes (todos mayores de 18 años)
                            </span>
                          </label>

                          {/* Bloque de validación física de Pasaporte + TAM si tiene IGV 0% D.L. 919 */}
                          {res.igvExempt && (
                            <div className="rounded-xl border border-amber-300 bg-amber-50/80 p-3.5">
                              <p className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                                Verificación obligatoria D.L. N.° 919 (Exoneración IGV 0% en Hospedaje)
                              </p>
                              <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
                                <div>
                                  <label className="mb-1 block text-[11px] font-semibold text-charcoal-800">
                                    Fecha de ingreso al Perú (sello Migraciones)
                                  </label>
                                  <input
                                    type="date"
                                    max={res.checkIn}
                                    value={form.peruEntryDate}
                                    onChange={(e) =>
                                      setCheckInForms((prev) => ({
                                        ...prev,
                                        [res.id]: {
                                          ...form,
                                          peruEntryDate: e.target.value,
                                        },
                                      }))
                                    }
                                    className="w-full rounded-lg border border-sand-300 bg-white px-2.5 py-1.5 text-xs"
                                  />
                                </div>
                                <div>
                                  <div className="mb-1 flex items-center justify-between">
                                    <label className="block text-[11px] font-semibold text-charcoal-800">
                                      Código TAM verificado físicamente
                                    </label>
                                    <span className="font-mono text-[10px] text-charcoal-700">
                                      {form.tamCode.length}/{TAM_CODE_MAX_LENGTH}
                                    </span>
                                  </div>
                                  <input
                                    type="text"
                                    maxLength={TAM_CODE_MAX_LENGTH}
                                    value={form.tamCode}
                                    onChange={(e) =>
                                      setCheckInForms((prev) => ({
                                        ...prev,
                                        [res.id]: {
                                          ...form,
                                          tamCode: sanitizeTamCodeInput(e.target.value),
                                        },
                                      }))
                                    }
                                    placeholder="Ej. TAM-2026-44109"
                                    className={`w-full rounded-lg border px-2.5 py-1.5 text-xs font-mono ${
                                      form.tamCode && tamValidationError
                                        ? 'border-red-400 bg-red-50'
                                        : 'border-sand-300 bg-white'
                                    }`}
                                  />
                                  {form.tamCode && tamValidationError && (
                                    <p className="mt-1 text-[11px] font-semibold text-red-700">
                                      ✕ {tamValidationError}
                                    </p>
                                  )}
                                </div>
                              </div>

                              {liveTamDays !== null && (
                                <p
                                  className={`mt-2 text-xs font-semibold ${
                                    liveTamDays <= 60 ? 'text-olive-700' : 'text-red-700'
                                  }`}
                                >
                                  {liveTamDays <= 60
                                    ? `✓ Permanencia calculada: ${liveTamDays}/60 días calendario (cumple D.L. N.° 919).`
                                    : `✕ Permanencia calculada: ${liveTamDays} días (> 60 días). No aplica IGV 0%: debe pulsar "Re-liquidar con IGV 10.5%".`}
                                </p>
                              )}

                              <label className="mt-2.5 flex cursor-pointer items-start gap-2 text-xs font-semibold text-charcoal-900">
                                <input
                                  type="checkbox"
                                  checked={form.tamVerified}
                                  onChange={(e) =>
                                    setCheckInForms((prev) => ({
                                      ...prev,
                                      [res.id]: {
                                        ...form,
                                        tamVerified: e.target.checked,
                                      },
                                    }))
                                  }
                                  className="mt-0.5 h-4 w-4 accent-olive-600"
                                />
                                <span>
                                  Confirmo verificación física de Pasaporte + código TAM vigente (permanencia ≤ 60 días)
                                </span>
                              </label>
                            </div>
                          )}

                          {/* Botonera operativa */}
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <button
                              type="button"
                              disabled={!canConfirmCheckIn || busyId === res.id}
                              onClick={() => handleReservationAction(res, 'CHECK_IN')}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-olive-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-olive-700 disabled:cursor-not-allowed disabled:bg-sand-300 disabled:text-charcoal-700"
                            >
                              {!canConfirmCheckIn ? (
                                <Lock className="h-3.5 w-3.5" />
                              ) : (
                                <CheckCircle2 className="h-3.5 w-3.5" />
                              )}
                              Confirmar Check-in
                            </button>

                            {res.pendingBalancePen > 0.009 && (
                              <button
                                type="button"
                                disabled={busyId === res.id}
                                onClick={() => handleReservationAction(res, 'SETTLE_BALANCE')}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-charcoal-900 px-4 py-2 text-xs font-bold text-white hover:bg-charcoal-800 disabled:opacity-50"
                              >
                                <Banknote className="h-3.5 w-3.5" />
                                Registrar Cobro de Saldo (S/ {res.pendingBalancePen.toFixed(2)})
                              </button>
                            )}

                            {res.igvExempt && (
                              <button
                                type="button"
                                disabled={busyId === res.id}
                                onClick={() => handleReservationAction(res, 'RELIQUIDATE_IGV18')}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-terracotta-600 px-4 py-2 text-xs font-bold text-white hover:bg-terracotta-700 disabled:opacity-50"
                              >
                                <AlertTriangle className="h-3.5 w-3.5" />
                                Re-liquidar con IGV 10.5%
                              </button>
                            )}

                            <button
                              type="button"
                              disabled={busyId === res.id}
                              onClick={() => handleReservationAction(res, 'CANCEL')}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-red-300 bg-white px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                            >
                              Cancelar Reserva
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Acciones para CHECKED_IN */}
                      {res.status === 'CHECKED_IN' && (
                        <div className="mt-4 space-y-2.5 border-t border-sand-100 pt-3">
                          {res.pendingBalancePen > 0.009 && (
                            <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
                              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                              <span>
                                Check-out bloqueado por saldo pendiente de{' '}
                                <strong>S/ {res.pendingBalancePen.toFixed(2)}</strong>. Registra el cobro en Recepción antes de finalizar la estadía.
                              </span>
                            </div>
                          )}
                          <div className="flex flex-wrap items-center gap-2">
                            {res.pendingBalancePen > 0.009 && (
                              <button
                                type="button"
                                disabled={busyId === res.id}
                                onClick={() => handleReservationAction(res, 'SETTLE_BALANCE')}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-olive-600 px-4 py-2 text-xs font-bold text-white hover:bg-olive-700 disabled:opacity-50"
                              >
                                <Banknote className="h-3.5 w-3.5" />
                                Registrar Cobro de Saldo (S/ {res.pendingBalancePen.toFixed(2)})
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={busyId === res.id || res.pendingBalancePen > 0.009}
                              onClick={() => handleReservationAction(res, 'CHECK_OUT')}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-charcoal-900 px-4 py-2 text-xs font-bold text-white hover:bg-charcoal-800 disabled:cursor-not-allowed disabled:bg-sand-300 disabled:text-charcoal-700"
                            >
                              {res.pendingBalancePen > 0.009 && <Lock className="h-3.5 w-3.5" />}
                              Registrar Check-out (enviar habitación a Limpieza)
                            </button>
                            {res.igvExempt && (
                              <button
                                type="button"
                                disabled={busyId === res.id}
                                onClick={() => handleReservationAction(res, 'RELIQUIDATE_IGV18')}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-terracotta-500/40 bg-terracotta-50 px-3.5 py-2 text-xs font-bold text-terracotta-700 hover:bg-terracotta-100"
                              >
                                Re-liquidar con IGV 10.5%
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ================= TAB 2: GESTIÓN DE HABITACIONES ================= */}
          {activeTab === 'ROOMS' && (
            <div className="mt-6 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-charcoal-700">
                  Inventario organizado por sede y piso (<strong>20 habitaciones por hotel, 4 por piso</strong>: 101–104 hasta 501–504). Cambia el estado operativo en tiempo real.
                </p>
                <div className="flex flex-wrap gap-2">
                  {isAdmin && dashboard.locations.length > 1 && (
                    <select
                      value={locationFilter}
                      onChange={(e) => setLocationFilter(e.target.value)}
                      className="rounded-xl border border-sand-300 bg-white px-3.5 py-2 text-sm"
                    >
                      <option value="ALL">Todas las sedes</option>
                      {dashboard.locations.map((loc) => (
                        <option key={loc.id} value={loc.slug}>
                          {loc.name} (20 hab.)
                        </option>
                      ))}
                    </select>
                  )}
                  <select
                    value={floorFilter}
                    onChange={(e) => setFloorFilter(e.target.value)}
                    className="rounded-xl border border-sand-300 bg-white px-3.5 py-2 text-sm"
                  >
                    <option value="ALL">Todos los pisos (1–5)</option>
                    <option value="1">Piso 1 (101–104)</option>
                    <option value="2">Piso 2 (201–204)</option>
                    <option value="3">Piso 3 (301–304)</option>
                    <option value="4">Piso 4 (401–404)</option>
                    <option value="5">Piso 5 (501–504)</option>
                  </select>
                </div>
              </div>

              {roomsGroupedByHotelAndFloor.map((hotelGroup) => (
                <div
                  key={hotelGroup.location.id}
                  className="space-y-4 rounded-2xl border border-sand-200 bg-sand-50/70 p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sand-200 pb-3">
                    <h2 className="font-serif text-xl font-bold text-charcoal-900">
                      {hotelGroup.location.name}
                    </h2>
                    <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-charcoal-700 ring-1 ring-sand-300">
                      {hotelGroup.floors.reduce((acc, f) => acc + f.rooms.length, 0)} habitaciones mostradas
                    </span>
                  </div>

                  {hotelGroup.floors.map(({ floor, rooms }) => (
                    <div key={floor} className="space-y-2.5">
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-olive-700">
                        Piso {floor} ({rooms.map((r) => `#${r.roomNumber}`).join(' • ')})
                      </h3>
                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        {rooms.map((room) => {
                          const meta = roomStatusMeta[room.status];
                          return (
                            <div
                              key={room.id}
                              className="rounded-2xl border border-sand-200 bg-white p-4 shadow-sm"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <span className="text-[11px] font-semibold text-terracotta-600">
                                    Piso {floor} • {room.category}
                                  </span>
                                  <h4 className="font-serif text-base font-bold text-charcoal-900">
                                    Hab. #{room.roomNumber}
                                  </h4>
                                </div>
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ${meta.badge}`}
                                >
                                  {meta.label}
                                </span>
                              </div>

                              <p className="mt-1 text-xs text-charcoal-700">{room.name}</p>
                              <p className="mt-1 text-xs text-charcoal-700">
                                Cap.: {room.maxCapacity} adulto(s) •{' '}
                                <strong>S/ {room.basePricePen.toFixed(2)}</strong>
                              </p>

                              <div className="mt-3 border-t border-sand-100 pt-3">
                                {room.status === 'OCCUPIED' && (
                                  <div className="space-y-2">
                                    <p className="flex items-center gap-1 text-[11px] font-semibold text-terracotta-700">
                                      <Lock className="h-3.5 w-3.5 shrink-0" />
                                      Ocupada: requiere Check-out validado antes de pasar a Limpieza / Disponible.
                                    </p>
                                    <button
                                      type="button"
                                      onClick={() => setActiveTab('RESERVATIONS')}
                                      className="w-full rounded-lg border border-terracotta-300 bg-terracotta-50 px-2.5 py-1.5 text-[11px] font-bold text-terracotta-800 hover:bg-terracotta-100"
                                    >
                                      Ir a Gestión de Reservas (Check-out) →
                                    </button>
                                  </div>
                                )}

                                {room.status === 'CLEANING' && (
                                  <div className="space-y-2">
                                    <p className="text-[11px] text-blue-800">
                                      Check-out validado. Oculta en el catálogo hasta confirmar limpieza.
                                    </p>
                                    <button
                                      type="button"
                                      disabled={busyId === room.id}
                                      onClick={() => handleRoomStatusChange(room.id, 'AVAILABLE')}
                                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-olive-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-olive-700 disabled:opacity-50"
                                    >
                                      <CheckCircle2 className="h-3.5 w-3.5" />
                                      Confirmar Limpieza → Disponible
                                    </button>
                                  </div>
                                )}

                                {room.status === 'AVAILABLE' && (
                                  <div className="space-y-2">
                                    <p className="text-[11px] text-olive-700">
                                      Visible en el catálogo. Pasa a Ocupada automáticamente al hacer Check-in.
                                    </p>
                                    <button
                                      type="button"
                                      disabled={busyId === room.id}
                                      onClick={() => handleRoomStatusChange(room.id, 'CLEANING')}
                                      className="w-full rounded-lg border border-sand-300 bg-sand-50 px-2.5 py-1.5 text-[11px] font-semibold text-charcoal-800 hover:bg-sand-100 disabled:opacity-50"
                                    >
                                      Enviar a Limpieza / Mantenimiento
                                    </button>
                                  </div>
                                )}

                                {room.status === 'RESERVED' && (
                                  <div className="space-y-2">
                                    <p className="flex items-center gap-1 text-[11px] font-semibold text-amber-800">
                                      <Lock className="h-3.5 w-3.5 shrink-0" />
                                      Reservada para hoy: gestiona Check-in o Cancelación en Reservas.
                                    </p>
                                    <button
                                      type="button"
                                      onClick={() => setActiveTab('RESERVATIONS')}
                                      className="w-full rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-amber-900 hover:bg-amber-100"
                                    >
                                      Ir a Gestión de Reservas →
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}

          {/* ================= TAB 3: REGISTRO DE HUÉSPEDES (D.S. N.° 001-2015-MINCETUR) ================= */}
          {activeTab === 'MINCETUR' && (
            <div className="print-container mt-6 rounded-2xl border border-sand-200 bg-white p-6 shadow-sm">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="font-serif text-2xl font-bold text-charcoal-900">
                    Registro Oficial de Huéspedes (D.S. N.° 001-2015-MINCETUR)
                  </h2>
                  <p className="text-xs text-charcoal-700">
                    Relación completa de titulares y acompañantes (+18) alojados o con reserva en Tierra Viva Hoteles Perú S.A.C.
                  </p>
                </div>
                <div className="no-print flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-charcoal-900 px-4 py-2 text-xs font-bold text-white hover:bg-charcoal-800"
                  >
                    <Printer className="h-4 w-4" />
                    Imprimir Registro
                  </button>
                </div>
              </div>

              <div className="mt-5 overflow-x-auto rounded-xl border border-sand-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-sand-100 text-charcoal-800">
                    <tr>
                      <th className="px-3 py-2.5 font-bold">Reserva / Sede</th>
                      <th className="px-3 py-2.5 font-bold">Nombres y Apellidos</th>
                      <th className="px-3 py-2.5 font-bold">Nacionalidad</th>
                      <th className="px-3 py-2.5 font-bold">Documento</th>
                      <th className="px-3 py-2.5 font-bold">F. Nacimiento</th>
                      <th className="px-3 py-2.5 font-bold">Ingreso / Salida</th>
                      <th className="px-3 py-2.5 font-bold">Condición Tributaria</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sand-200">
                    {filteredGuestRegistry.map((row) => (
                      <tr key={row.guestId} className="hover:bg-sand-50/70">
                        <td className="px-3 py-2.5">
                          <span className="font-mono font-bold text-terracotta-700">
                            {row.reservationCode}
                          </span>
                          <span className="block text-[11px] text-charcoal-700">
                            {row.locationName} (#{row.roomNumber})
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="font-semibold text-charcoal-900">
                            {row.fullName}
                          </span>
                          <span className="block text-[10px] uppercase text-charcoal-700/75">
                            {row.isHolder ? 'Titular' : 'Acompañante'}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-charcoal-800">{row.nationality}</td>
                        <td className="px-3 py-2.5 font-mono text-charcoal-800">
                          {row.docType} {row.docNumber}
                        </td>
                        <td className="px-3 py-2.5 text-charcoal-800">
                          {formatDatePE(row.birthDate)} (
                          {calculateAgeExact(row.birthDate, dashboard.todayLima)}a)
                        </td>
                        <td className="px-3 py-2.5 text-charcoal-800">
                          {formatDatePE(row.checkIn)} → {formatDatePE(row.checkOut)}
                        </td>
                        <td className="px-3 py-2.5 text-charcoal-800">
                          {row.taxCondition}
                          {row.tamCode && (
                            <span className="block font-mono text-[10px] text-olive-700">
                              TAM: {row.tamCode}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ================= TAB 4: LIBRO DE RECLAMACIONES ================= */}
          {activeTab === 'COMPLAINTS' && (
            <div className="mt-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-serif text-2xl font-bold text-charcoal-900">
                    Libro de Reclamaciones — Gestión INDECOPI
                  </h2>
                  <p className="text-xs text-charcoal-700">
                    Plazo máximo legal de atención: 15 días hábiles improrrogables (Ley N.° 31435).
                  </p>
                </div>
                <Link
                  href="/libro-reclamaciones"
                  className="rounded-xl border border-sand-300 bg-white px-3.5 py-2 text-xs font-semibold text-charcoal-900 hover:bg-sand-100"
                >
                  Abrir formulario público →
                </Link>
              </div>

              {filteredComplaints.length === 0 ? (
                <div className="rounded-2xl border border-sand-200 bg-white p-8 text-center text-sm text-charcoal-700">
                  No existen reclamos ni quejas registrados en esta sede.
                </div>
              ) : (
                filteredComplaints.map((c) => (
                <div
                  key={c.id}
                  className="rounded-2xl border border-sand-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-lg bg-charcoal-900 px-2.5 py-0.5 font-mono text-xs font-bold text-white">
                          {c.code}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            c.type === 'RECLAMO'
                              ? 'bg-terracotta-50 text-terracotta-700'
                              : 'bg-sand-200 text-charcoal-900'
                          }`}
                        >
                          {c.type}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            c.status === 'ATENDIDO'
                              ? 'bg-olive-50 text-olive-700'
                              : c.status === 'EN_PROCESO'
                                ? 'bg-amber-50 text-amber-800'
                                : 'bg-red-50 text-red-700'
                          }`}
                        >
                          {c.status}
                        </span>
                      </div>

                      <h3 className="mt-2 font-semibold text-charcoal-900">
                        {c.fullName}{' '}
                        <span className="text-xs font-normal text-charcoal-700">
                          ({c.docType} {c.docNumber} • {c.email} • {c.phone})
                        </span>
                      </h3>
                      <p className="text-xs text-charcoal-700">
                        Sede: <strong>{c.locationName}</strong>
                        {c.reservationCode ? ` • Reserva: ${c.reservationCode}` : ''}
                      </p>
                    </div>

                    <div className="text-xs text-charcoal-700 sm:text-right">
                      <p>
                        Registro: <strong>{formatDatePE(c.filedDate)}</strong>
                      </p>
                      <p className="font-semibold text-terracotta-700">
                        Vence (15 días háb.): {formatDatePE(c.deadlineDate)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 grid gap-3 rounded-xl bg-sand-50 p-3.5 text-xs sm:grid-cols-2">
                    <div>
                      <strong className="uppercase text-charcoal-700">Detalle:</strong>
                      <p className="mt-1 text-charcoal-900">{c.detail}</p>
                    </div>
                    <div>
                      <strong className="uppercase text-charcoal-700">Pedido:</strong>
                      <p className="mt-1 text-charcoal-900">{c.request}</p>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                    <input
                      type="text"
                      value={complaintNotes[c.id] ?? ''}
                      onChange={(e) =>
                        setComplaintNotes((prev) => ({
                          ...prev,
                          [c.id]: e.target.value,
                        }))
                      }
                      placeholder="Nota interna / respuesta al consumidor..."
                      className="flex-1 rounded-lg border border-sand-300 bg-white px-3 py-1.5 text-xs"
                    />
                    <div className="flex gap-1.5">
                      {(['PENDIENTE', 'EN_PROCESO', 'ATENDIDO'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          disabled={busyId === c.id}
                          onClick={() => handleUpdateComplaint(c.id, st)}
                          className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                            c.status === st
                              ? 'bg-charcoal-900 text-white'
                              : 'border border-sand-300 bg-sand-50 text-charcoal-800 hover:bg-sand-100'
                          }`}
                        >
                          {st.replace('_', ' ')}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )))}
            </div>
          )}

          {/* ================= TAB 5: HISTORIAL DE SALDOS ANTERIORES ================= */}
          {activeTab === 'BALANCES' && (
            <div className="print-container mt-6 space-y-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="font-serif text-2xl font-bold text-charcoal-900">
                    Historial de Saldos y Cierres Anteriores
                  </h2>
                  <p className="text-xs text-charcoal-700">
                    Consulta facturación, montos cobrados y saldos pendientes por fecha o mes (hoy en Lima:{' '}
                    <strong>{formatDatePE(dashboard.todayLima)}</strong>).
                  </p>
                </div>
                <div className="no-print flex flex-wrap items-center gap-2">
                  <div className="inline-flex rounded-xl border border-sand-300 bg-sand-50 p-0.5 text-xs font-bold">
                    <button
                      type="button"
                      onClick={() => setBalanceView('DAILY')}
                      className={`rounded-lg px-3 py-1.5 transition-colors ${
                        balanceView === 'DAILY'
                          ? 'bg-charcoal-900 text-white'
                          : 'text-charcoal-700 hover:text-charcoal-900'
                      }`}
                    >
                      Por Día
                    </button>
                    <button
                      type="button"
                      onClick={() => setBalanceView('MONTHLY')}
                      className={`rounded-lg px-3 py-1.5 transition-colors ${
                        balanceView === 'MONTHLY'
                          ? 'bg-charcoal-900 text-white'
                          : 'text-charcoal-700 hover:text-charcoal-900'
                      }`}
                    >
                      Por Mes
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-charcoal-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-charcoal-800"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Imprimir Saldos
                  </button>
                </div>
              </div>

              {/* Barra de Filtros */}
              <div className="no-print flex flex-wrap items-end gap-3 rounded-2xl border border-sand-200 bg-white p-4 shadow-sm">
                <div>
                  <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-charcoal-700">
                    Periodo
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'PAST', label: 'Solo Anteriores' },
                        { id: 'ALL', label: 'Todos' },
                        { id: 'TODAY', label: 'Hoy' },
                        { id: 'UPCOMING', label: 'Próximos' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setBalancePeriod(opt.id)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                          balancePeriod === opt.id
                            ? 'bg-terracotta-600 text-white'
                            : 'border border-sand-300 bg-sand-50 text-charcoal-700 hover:bg-sand-100'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-charcoal-700">
                    Mes
                  </label>
                  <select
                    value={balanceMonthFilter}
                    onChange={(e) => setBalanceMonthFilter(e.target.value)}
                    className="rounded-lg border border-sand-300 bg-white px-3 py-1.5 text-xs font-semibold text-charcoal-900"
                  >
                    <option value="ALL">Todos los meses</option>
                    {availableBalanceMonths.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-charcoal-700">
                    Desde
                  </label>
                  <input
                    type="date"
                    value={balanceFromDate}
                    onChange={(e) => setBalanceFromDate(e.target.value)}
                    className="rounded-lg border border-sand-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-charcoal-700">
                    Hasta
                  </label>
                  <input
                    type="date"
                    value={balanceToDate}
                    onChange={(e) => setBalanceToDate(e.target.value)}
                    className="rounded-lg border border-sand-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>

                {(balanceMonthFilter !== 'ALL' || balanceFromDate || balanceToDate || balancePeriod !== 'PAST') && (
                  <button
                    type="button"
                    onClick={() => {
                      setBalancePeriod('PAST');
                      setBalanceMonthFilter('ALL');
                      setBalanceFromDate('');
                      setBalanceToDate('');
                    }}
                    className="rounded-lg border border-sand-300 bg-sand-50 px-3 py-1.5 text-xs font-semibold text-charcoal-800 hover:bg-sand-100"
                  >
                    Limpiar filtros
                  </button>
                )}
              </div>

              {/* Resumen del periodo filtrado */}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl border border-sand-200 bg-white p-4 shadow-sm">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-charcoal-700">
                    Facturado en Periodo
                  </span>
                  <div className="mt-1.5">
                    <PriceDisplay
                      amountPen={filteredBalancesSummary.billedPen}
                      className="font-serif text-xl font-bold text-charcoal-900"
                    />
                  </div>
                </div>
                <div className="rounded-2xl border border-olive-600/25 bg-olive-50/70 p-4 shadow-sm">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-olive-800">
                    Cobrado en Caja / Flow
                  </span>
                  <div className="mt-1.5">
                    <PriceDisplay
                      amountPen={filteredBalancesSummary.collectedPen}
                      className="font-serif text-xl font-bold text-olive-700"
                    />
                  </div>
                </div>
                <div
                  className={`rounded-2xl border p-4 shadow-sm ${
                    filteredBalancesSummary.pendingPen > 0
                      ? 'border-red-200 bg-red-50/70'
                      : 'border-sand-200 bg-white'
                  }`}
                >
                  <span
                    className={`text-[11px] font-bold uppercase tracking-wider ${
                      filteredBalancesSummary.pendingPen > 0
                        ? 'text-red-800'
                        : 'text-charcoal-700'
                    }`}
                  >
                    Saldo Pendiente
                  </span>
                  <div className="mt-1.5">
                    <PriceDisplay
                      amountPen={filteredBalancesSummary.pendingPen}
                      className={`font-serif text-xl font-bold ${
                        filteredBalancesSummary.pendingPen > 0
                          ? 'text-red-700'
                          : 'text-charcoal-900'
                      }`}
                    />
                  </div>
                </div>
                <div className="rounded-2xl border border-sand-200 bg-white p-4 shadow-sm">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-charcoal-700">
                    Reservas en Periodo
                  </span>
                  <p className="mt-1.5 font-serif text-2xl font-bold text-charcoal-900">
                    {filteredBalancesSummary.reservationsCount}
                  </p>
                  <p className="text-[11px] text-charcoal-600">
                    {filteredDailyBalances.length} fecha(s) con movimiento
                  </p>
                </div>
              </div>

              {/* Tabla de Saldos Diarios o Mensuales */}
              {balanceView === 'DAILY' ? (
                filteredDailyBalances.length === 0 ? (
                  <div className="rounded-2xl border border-sand-200 bg-white p-8 text-center text-sm text-charcoal-700">
                    No existen saldos registrados para los filtros seleccionados. Prueba seleccionar{' '}
                    <strong>&ldquo;Todos&rdquo;</strong> o ampliar el rango de fechas.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredDailyBalances.map((day) => {
                      const isExpanded = expandedBalanceDate === day.date;
                      const periodBadge =
                        day.period === 'PAST'
                          ? { label: 'Anterior', cls: 'bg-sand-200 text-charcoal-800' }
                          : day.period === 'TODAY'
                            ? { label: 'Hoy', cls: 'bg-terracotta-50 text-terracotta-700' }
                            : { label: 'Próximo', cls: 'bg-blue-50 text-blue-700' };

                      return (
                        <div
                          key={day.date}
                          className="overflow-hidden rounded-2xl border border-sand-200 bg-white shadow-sm"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                            <div className="flex items-center gap-3">
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sand-100 text-terracotta-600">
                                <Calendar className="h-5 w-5" />
                              </div>
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="font-serif text-base font-bold text-charcoal-900">
                                    {formatDatePE(day.date)}
                                  </span>
                                  <span
                                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${periodBadge.cls}`}
                                  >
                                    {periodBadge.label}
                                  </span>
                                </div>
                                <p className="text-xs text-charcoal-600">
                                  {day.reservationsCount}{' '}
                                  {day.reservationsCount === 1
                                    ? 'reserva facturable'
                                    : 'reservas facturables'}
                                </p>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-5 text-right text-xs">
                              <div>
                                <span className="block text-[10px] font-semibold uppercase text-charcoal-600">
                                  Facturado
                                </span>
                                <PriceDisplay
                                  amountPen={day.billedPen}
                                  className="font-bold text-charcoal-900"
                                  align="right"
                                />
                              </div>
                              <div>
                                <span className="block text-[10px] font-semibold uppercase text-olive-700">
                                  Cobrado
                                </span>
                                <PriceDisplay
                                  amountPen={day.collectedPen}
                                  className="font-bold text-olive-700"
                                  align="right"
                                />
                              </div>
                              <div>
                                <span
                                  className={`block text-[10px] font-semibold uppercase ${
                                    day.pendingPen > 0 ? 'text-red-700' : 'text-charcoal-600'
                                  }`}
                                >
                                  Saldo Pendiente
                                </span>
                                <PriceDisplay
                                  amountPen={day.pendingPen}
                                  className={
                                    day.pendingPen > 0
                                      ? 'font-bold text-red-700'
                                      : 'font-semibold text-charcoal-700'
                                  }
                                  align="right"
                                />
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedBalanceDate(isExpanded ? null : day.date)
                                }
                                className="no-print inline-flex items-center gap-1 rounded-lg border border-sand-300 bg-sand-50 px-3 py-1.5 text-xs font-semibold text-charcoal-800 hover:bg-sand-100"
                              >
                                {isExpanded ? (
                                  <>
                                    Ocultar <ChevronUp className="h-3.5 w-3.5" />
                                  </>
                                ) : (
                                  <>
                                    Ver detalle <ChevronDown className="h-3.5 w-3.5" />
                                  </>
                                )}
                              </button>
                            </div>
                          </div>

                          {isExpanded && (
                            <div className="overflow-x-auto border-t border-sand-200 bg-sand-50/70">
                              <table className="w-full text-left text-xs">
                                <thead className="bg-sand-100 text-[11px] uppercase text-charcoal-700">
                                  <tr>
                                    <th className="px-4 py-2.5">Código</th>
                                    <th className="px-4 py-2.5">Huésped Titular</th>
                                    <th className="px-4 py-2.5">Hab. / Estadía</th>
                                    <th className="px-4 py-2.5">Comprobante</th>
                                    <th className="px-4 py-2.5 text-right">Total</th>
                                    <th className="px-4 py-2.5 text-right">Cobrado</th>
                                    <th className="px-4 py-2.5 text-right">Pendiente</th>
                                    <th className="no-print px-4 py-2.5 text-right">Voucher</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-sand-200 bg-white">
                                  {day.items.map((it) => (
                                    <tr key={it.id}>
                                      <td className="px-4 py-2.5 font-mono font-bold text-charcoal-900">
                                        {it.code}
                                      </td>
                                      <td className="px-4 py-2.5 font-medium text-charcoal-900">
                                        {it.holderName}
                                      </td>
                                      <td className="px-4 py-2.5 text-charcoal-700">
                                        Hab. #{it.roomNumber} • {formatDatePE(it.checkIn)} →{' '}
                                        {formatDatePE(it.checkOut)}
                                      </td>
                                      <td className="px-4 py-2.5 font-mono text-charcoal-700">
                                        {it.voucherNumber || it.voucherType}
                                      </td>
                                      <td className="px-4 py-2.5 text-right font-semibold text-charcoal-900">
                                        S/ {it.totalAmountPen.toFixed(2)}
                                      </td>
                                      <td className="px-4 py-2.5 text-right font-semibold text-olive-700">
                                        S/ {it.amountPaidPen.toFixed(2)}
                                      </td>
                                      <td
                                        className={`px-4 py-2.5 text-right font-semibold ${
                                          it.pendingBalancePen > 0
                                            ? 'text-red-700'
                                            : 'text-charcoal-600'
                                        }`}
                                      >
                                        S/ {it.pendingBalancePen.toFixed(2)}
                                      </td>
                                      <td className="no-print px-4 py-2.5 text-right">
                                        <Link
                                          href={`/comprobante/${it.code}`}
                                          className="font-semibold text-terracotta-700 hover:underline"
                                        >
                                          Ver →
                                        </Link>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )
              ) : filteredMonthlyBalances.length === 0 ? (
                <div className="rounded-2xl border border-sand-200 bg-white p-8 text-center text-sm text-charcoal-700">
                  No existen cierres mensuales para los filtros seleccionados.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-sand-200 bg-white shadow-sm">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-sand-100 text-[11px] uppercase text-charcoal-700">
                      <tr>
                        <th className="px-4 py-3">Mes (YYYY-MM)</th>
                        <th className="px-4 py-3">Reservas</th>
                        <th className="px-4 py-3 text-right">Facturado</th>
                        <th className="px-4 py-3 text-right">Cobrado</th>
                        <th className="px-4 py-3 text-right">Saldo Pendiente</th>
                        <th className="no-print px-4 py-3 text-right">Detalle</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-sand-200">
                      {filteredMonthlyBalances.map((m) => (
                        <tr key={m.month} className="hover:bg-sand-50/70">
                          <td className="px-4 py-3 font-mono text-sm font-bold text-charcoal-900">
                            {m.month}
                          </td>
                          <td className="px-4 py-3 text-charcoal-700">
                            {m.reservationsCount} reserva(s) ({m.pastReservationsCount} anteriores)
                          </td>
                          <td className="px-4 py-3 text-right font-bold text-charcoal-900">
                            <PriceDisplay amountPen={m.billedPen} align="right" />
                          </td>
                          <td className="px-4 py-3 text-right font-bold text-olive-700">
                            <PriceDisplay
                              amountPen={m.collectedPen}
                              className="font-bold text-olive-700"
                              align="right"
                            />
                          </td>
                          <td className="px-4 py-3 text-right">
                            <PriceDisplay
                              amountPen={m.pendingPen}
                              className={
                                m.pendingPen > 0
                                  ? 'font-bold text-red-700'
                                  : 'font-semibold text-charcoal-700'
                              }
                              align="right"
                            />
                          </td>
                          <td className="no-print px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setBalanceMonthFilter(m.month);
                                setBalanceView('DAILY');
                              }}
                              className="font-semibold text-terracotta-700 hover:underline"
                            >
                              Ver días →
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
