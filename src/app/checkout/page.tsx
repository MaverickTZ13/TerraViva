'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Car,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  Loader2,
  Lock,
  QrCode,
  RotateCcw,
  SearchCheck,
  ShieldAlert,
  ShieldCheck,
  Tag,
  UserCheck,
  Users,
} from 'lucide-react';
import { AdultsOnlyBanner } from '@/components/AdultsOnlyBanner';
import { PriceDisplay } from '@/components/PriceDisplay';
import { VoucherView, type ReservationVoucherData } from '@/components/VoucherView';
import { useCurrency } from '@/context/CurrencyContext';
import {
  ADDON_CATALOG,
  calculateReservationPricing,
  formatPen,
} from '@/lib/pricing';
import {
  addDays,
  calculateAgeExact,
  daysBetween,
  formatDatePE,
  getTodayLima,
} from '@/lib/peru-dates';
import {
  evaluateTaxRegime,
  sanitizeTamCodeInput,
  SUNAT_BOLETA_ID_THRESHOLD_PEN,
  TAM_CODE_MAX_LENGTH,
  validateAdultBirthDate,
  validateDocumentByType,
  validateTamCode,
  type BoletaMode,
  type DocType,
  type TaxStatus,
} from '@/lib/validators';

interface RoomDetail {
  id: string;
  roomNumber: string;
  name: string;
  category: string;
  maxCapacity: number;
  basePricePen: number;
  imageUrl: string;
  location: {
    id: string;
    slug: string;
    name: string;
    city: string;
    address: string;
  };
}

interface DemoDni {
  dni: string;
  firstName: string;
  lastName: string;
  birthDate: string;
  nationality: string;
  label: string;
  isAdult: boolean;
}

interface CompanionForm {
  firstName: string;
  lastName: string;
  docType: DocType;
  docNumber: string;
  nationality: string;
  birthDate: string;
  reniecLocked?: boolean;
  birthDateLocked?: boolean;
}

const FOREIGN_COUNTRIES = [
  'Argentina',
  'Brasil',
  'Canadá',
  'Chile',
  'Colombia',
  'España',
  'Estados Unidos',
  'Francia',
  'Alemania',
  'Italia',
  'México',
  'Reino Unido',
  'Uruguay',
  'Otro país extranjero',
];

function CheckoutContent() {
  const searchParams = useSearchParams();
  const { currency } = useCurrency();
  const todayLima = getTodayLima();

  const roomId = searchParams.get('roomId') || '';
  const checkIn = searchParams.get('checkIn') || addDays(todayLima, 1);
  const checkOut = searchParams.get('checkOut') || addDays(todayLima, 3);
  const [adultsCount, setAdultsCount] = useState<number>(() =>
    Math.max(1, Number(searchParams.get('adults') || '1'))
  );

  const [room, setRoom] = useState<RoomDetail | null>(null);
  const [loadingRoom, setLoadingRoom] = useState(true);
  const [roomError, setRoomError] = useState('');

  // Demo DNIs cargados del servidor + estado de consulta real RENIEC / SUNAT
  const [demoDnis, setDemoDnis] = useState<DemoDni[]>([]);
  const [showDemoPickerFor, setShowDemoPickerFor] = useState<'holder' | number | null>(null);
  const [lookingUpDniFor, setLookingUpDniFor] = useState<'holder' | number | null>(null);
  const [companionLookupMsg, setCompanionLookupMsg] = useState<Record<number, string>>({});
  const [lookingUpRuc, setLookingUpRuc] = useState(false);
  const [rucLookupMsg, setRucLookupMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [rucSunatLocked, setRucSunatLocked] = useState(false);
  const [rucAddressLocked, setRucAddressLocked] = useState(false);

  // Régimen tributario / migratorio
  const [taxStatus, setTaxStatus] = useState<TaxStatus>('RESIDENT');
  const [voucherType, setVoucherType] = useState<'BOLETA' | 'FACTURA'>('BOLETA');
  const [boletaMode, setBoletaMode] = useState<BoletaMode>('CON_DOCUMENTO');
  const [ruc, setRuc] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [fiscalAddress, setFiscalAddress] = useState('');

  // Turista extranjero D.L. 919
  const [notEnteredPeruYet, setNotEnteredPeruYet] = useState(true);
  const [peruEntryDate, setPeruEntryDate] = useState(addDays(todayLima, -5));
  const [tamCode, setTamCode] = useState('');

  // Titular
  const [holderFirstName, setHolderFirstName] = useState('');
  const [holderLastName, setHolderLastName] = useState('');
  const [holderEmail, setHolderEmail] = useState('');
  const [holderPhone, setHolderPhone] = useState('');
  const [holderDocType, setHolderDocType] = useState<DocType>('DNI');
  const [holderDocNumber, setHolderDocNumber] = useState('');
  const [holderNationality, setHolderNationality] = useState('Perú');
  const [holderBirthDate, setHolderBirthDate] = useState('');
  const [dniLookupMsg, setDniLookupMsg] = useState('');
  const [holderReniecLocked, setHolderReniecLocked] = useState(false);
  const [holderBirthDateLocked, setHolderBirthDateLocked] = useState(false);
  const [guestOverlapError, setGuestOverlapError] = useState('');

  // Acompañantes (cuando adultsCount >= 2)
  const [companions, setCompanions] = useState<CompanionForm[]>(() =>
    Array.from({ length: Math.max(0, adultsCount - 1) }, () => ({
      firstName: '',
      lastName: '',
      docType: 'DNI' as DocType,
      docNumber: '',
      nationality: 'Perú',
      birthDate: '',
    }))
  );

  // Add-ons (SIN opciones de mascotas)
  const [addonAirportTransfer, setAddonAirportTransfer] = useState(false);
  const [addonLateCheckout, setAddonLateCheckout] = useState(false);

  // Código promocional
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<{
    code: string;
    discountRate: number;
    label: string;
  } | null>(null);
  const [promoMessage, setPromoMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  // Método de pago (Flow pasarela real como método principal + opciones demo secundarias)
  const [paymentMethod, setPaymentMethod] = useState<'FLOW' | 'CARD' | 'YAPE_PLIN'>('FLOW');
  const [redirectingToFlow, setRedirectingToFlow] = useState(false);
  const [cardNumber, setCardNumber] = useState('4557 8801 2345 6789');
  const [cardHolder, setCardHolder] = useState('');
  const [cardExpiry, setCardExpiry] = useState('08/29');
  const [cardCvv, setCardCvv] = useState('412');
  const [walletPhone, setWalletPhone] = useState('987654321');
  const [walletCode, setWalletCode] = useState('482910');

  // Checkbox obligatorio INICIA DESMARCADO (Ley N.° 29733 + Política +18)
  const [acceptedTermsAndPrivacy, setAcceptedTermsAndPrivacy] = useState(false);

  // Envío y resultado
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [confirmedReservation, setConfirmedReservation] =
    useState<ReservationVoucherData | null>(null);

  useEffect(() => {
    setCompanions((prev) => {
      const targetLen = Math.max(0, adultsCount - 1);
      if (prev.length === targetLen) return prev;
      if (prev.length < targetLen) {
        return [
          ...prev,
          ...Array.from({ length: targetLen - prev.length }, () => ({
            firstName: '',
            lastName: '',
            docType: 'DNI' as DocType,
            docNumber: '',
            nationality: 'Perú',
            birthDate: '',
          })),
        ];
      }
      return prev.slice(0, targetLen);
    });
  }, [adultsCount]);

  useEffect(() => {
    async function loadData() {
      setLoadingRoom(true);
      setRoomError('');
      try {
        const [roomRes, dniRes] = await Promise.all([
          fetch(
            `/api/rooms/available?roomId=${encodeURIComponent(roomId)}&checkIn=${checkIn}&checkOut=${checkOut}&adults=1`
          ),
          fetch('/api/demo-dni'),
        ]);
        const roomData = await roomRes.json();
        const dniData = await dniRes.json();
        if (dniData.records) setDemoDnis(dniData.records);

        if (!roomRes.ok) {
          setRoomError(roomData.error || 'No se pudo cargar la habitación.');
        } else if (!roomData.rooms || roomData.rooms.length === 0) {
          setRoomError(
            'La habitación seleccionada no está disponible para esas fechas.'
          );
        } else {
          const loadedRoom: RoomDetail = roomData.rooms[0];
          setRoom(loadedRoom);
          setAdultsCount((prev) => Math.min(Math.max(1, prev), loadedRoom.maxCapacity));
        }
      } catch {
        setRoomError('Error de conexión al verificar la habitación.');
      } finally {
        setLoadingRoom(false);
      }
    }
    if (roomId) {
      loadData();
    } else {
      setLoadingRoom(false);
      setRoomError('No se especificó ninguna habitación. Selecciona una desde el catálogo.');
    }
  }, [roomId, checkIn, checkOut]);

  const resetHolderReniec = () => {
    setHolderReniecLocked(false);
    setHolderBirthDateLocked(false);
    setHolderDocNumber('');
    setHolderFirstName('');
    setHolderLastName('');
    setHolderBirthDate('');
    setHolderNationality('Perú');
    setDniLookupMsg('');
    setGuestOverlapError('');
  };

  const resetCompanionReniec = (idx: number) => {
    setCompanions((prev) =>
      prev.map((c, i) =>
        i === idx
          ? {
              ...c,
              docNumber: '',
              firstName: '',
              lastName: '',
              birthDate: '',
              nationality: 'Perú',
              reniecLocked: false,
              birthDateLocked: false,
            }
          : c
      )
    );
    setCompanionLookupMsg((prev) => ({ ...prev, [idx]: '' }));
    setGuestOverlapError('');
  };

  const resetRucSunat = () => {
    setRucSunatLocked(false);
    setRucAddressLocked(false);
    setRuc('');
    setBusinessName('');
    setFiscalAddress('');
    setRucLookupMsg(null);
  };

  const handleTaxStatusChange = (next: TaxStatus) => {
    setTaxStatus(next);
    if (next === 'FOREIGN_TOURIST') {
      if (holderReniecLocked) {
        resetHolderReniec();
      }
      setHolderDocType('PASSPORT');
      if (holderNationality === 'Perú') {
        setHolderNationality('España');
      }
    } else {
      setHolderDocType('DNI');
      setHolderNationality('Perú');
    }
  };

  // Evaluación tributaria en vivo (misma función que el backend)
  const nights = Math.max(1, daysBetween(checkIn, checkOut));

  const liveTaxEval = useMemo(() => {
    if (taxStatus === 'RESIDENT') {
      return {
        igvExempt: false,
        daysInPeru: null as number | null,
        bannerType: 'info' as const,
        bannerText:
          'Régimen Residente en Perú: aplica 18% de IGV en hospedaje y servicios adicionales.',
        voucherLabel: voucherType === 'FACTURA' ? 'Factura Electrónica' : 'Boleta de Venta Electrónica',
      };
    }

    if (notEnteredPeruYet) {
      if (nights <= 60) {
        return {
          igvExempt: true,
          daysInPeru: nights,
          bannerType: 'exempt' as const,
          bannerText: `Exoneración Provisional D.L. N.° 919 (${nights}/60 días de estadía): 0% IGV en hospedaje. Deberá validar Pasaporte + TAM en Recepción.`,
          voucherLabel: 'Factura de Exportación — Exportación de Servicios (D.L. N.° 919)',
        };
      }
      return {
        igvExempt: false,
        daysInPeru: nights,
        bannerType: 'exceeded' as const,
        bannerText: `La estadía (${nights} noches) supera los 60 días calendario permitidos por SUNAT (D.L. N.° 919). Se aplica automáticamente IGV 18%.`,
        voucherLabel: 'Boleta de Venta Electrónica (IGV 18%)',
      };
    }

    // Ya ingresó al Perú
    if (!peruEntryDate) {
      return {
        igvExempt: false,
        daysInPeru: null as number | null,
        bannerType: 'warn' as const,
        bannerText: 'Ingrese su Fecha de ingreso al Perú y Código TAM para calcular los días calendario.',
        voucherLabel: 'Por determinar según días en Perú',
      };
    }
    if (peruEntryDate > checkIn || peruEntryDate > todayLima) {
      return {
        igvExempt: false,
        daysInPeru: null as number | null,
        bannerType: 'exceeded' as const,
        bannerText:
          peruEntryDate > todayLima
            ? 'Si aún no ha ingresado al Perú, marque "Aún no ingreso al Perú (reserva anticipada)".'
            : 'La fecha de ingreso al Perú no puede ser posterior a la fecha de Check-in.',
        voucherLabel: 'Fecha de ingreso inválida',
      };
    }

    const totalDays = daysBetween(peruEntryDate, checkOut);
    if (totalDays <= 60) {
      return {
        igvExempt: true,
        daysInPeru: totalDays,
        bannerType: 'exempt' as const,
        bannerText: `Exoneración Provisional D.L. N.° 919 aplicada: ${totalDays}/60 días calendario en el Perú (IGV 0% en hospedaje, validar Pasaporte + TAM en Recepción).`,
        voucherLabel: 'Factura de Exportación — Exportación de Servicios (D.L. N.° 919)',
      };
    }
    return {
      igvExempt: false,
      daysInPeru: totalDays,
      bannerType: 'exceeded' as const,
      bannerText: `Permanencia calculada de ${totalDays} días calendario: supera los 60 días permitidos por SUNAT (D.L. N.° 919). Se cambia automáticamente a IGV 18%.`,
      voucherLabel: 'Boleta de Venta Electrónica (IGV 18%)',
    };
  }, [taxStatus, voucherType, notEnteredPeruYet, peruEntryDate, checkIn, checkOut, nights]);

  // Precios en tiempo real
  const pricing = useMemo(() => {
    return calculateReservationPricing({
      pricePerNightPen: room?.basePricePen ?? 0,
      nights,
      igvExempt: liveTaxEval.igvExempt,
      addonAirportTransfer,
      addonLateCheckout,
      promoCode: appliedPromo?.code ?? null,
    });
  }, [room, nights, liveTaxEval.igvExempt, addonAirportTransfer, addonLateCheckout, appliedPromo]);

  // Regla SUNAT (R.S. N.° 007-99/SUNAT): Boleta > S/ 700.00 exige obligatoriamente documento de identidad
  const exceedsSunat700 = pricing.totalAmountPen > SUNAT_BOLETA_ID_THRESHOLD_PEN;
  const effectiveBoletaMode: BoletaMode =
    taxStatus === 'RESIDENT' && voucherType === 'BOLETA' && !exceedsSunat700
      ? boletaMode
      : 'CON_DOCUMENTO';
  const holderDocOptional =
    taxStatus === 'RESIDENT' &&
    voucherType === 'BOLETA' &&
    effectiveBoletaMode === 'SIMPLE';

  useEffect(() => {
    if (exceedsSunat700 && boletaMode === 'SIMPLE') {
      setBoletaMode('CON_DOCUMENTO');
    }
  }, [exceedsSunat700, boletaMode]);

  // Validación en vivo de edad del titular
  const holderAgeCheck = useMemo(() => {
    if (!holderBirthDate) return null;
    return validateAdultBirthDate(holderBirthDate, 'el titular', todayLima);
  }, [holderBirthDate, todayLima]);

  const anyMinorDetected = useMemo(() => {
    if (holderAgeCheck && !holderAgeCheck.valid) return true;
    for (let i = 0; i < companions.length; i++) {
      if (companions[i].birthDate) {
        const res = validateAdultBirthDate(
          companions[i].birthDate,
          `el Huésped ${i + 2}`,
          todayLima
        );
        if (!res.valid) return true;
      }
    }
    return false;
  }, [holderAgeCheck, companions, todayLima]);

  const duplicateDocError = useMemo(() => {
    const seen = new Set<string>();
    const hType = taxStatus === 'FOREIGN_TOURIST' ? 'PASSPORT' : holderDocType;
    const hNum = holderDocNumber.trim().toUpperCase();
    if (hNum) seen.add(`${hType}:${hNum}`);
    for (let i = 0; i < companions.length; i++) {
      const cNum = companions[i].docNumber.trim().toUpperCase();
      if (!cNum) continue;
      const key = `${companions[i].docType}:${cNum}`;
      if (seen.has(key)) {
        return `Documento duplicado (${companions[i].docType} ${cNum}): cada huésped debe registrarse con su propio documento de identidad.`;
      }
      seen.add(key);
    }
    return '';
  }, [taxStatus, holderDocType, holderDocNumber, companions]);

  // Consultar DNI Demo (con fecha de nacimiento simulada para probar bloqueo +18)
  const applyDemoDni = (record: DemoDni, target: 'holder' | number) => {
    if (target === 'holder') {
      setTaxStatus('RESIDENT');
      setHolderDocType('DNI');
      setHolderDocNumber(record.dni);
      setHolderFirstName(record.firstName);
      setHolderLastName(record.lastName);
      setHolderBirthDate(record.birthDate);
      setHolderNationality(record.nationality);
      setHolderReniecLocked(true);
      setHolderBirthDateLocked(Boolean(record.birthDate));
      setCardHolder(`${record.firstName} ${record.lastName}`);
      setDniLookupMsg(
        record.isAdult
          ? `✓ DNI Demo ${record.dni} validado: ${record.firstName} ${record.lastName} (Mayor de edad — datos bloqueados contra edición).`
          : `DNI Demo ${record.dni} cargado: ${record.firstName} ${record.lastName} — MENOR DE EDAD (${calculateAgeExact(record.birthDate, todayLima)} años). Reserva bloqueada por política +18.`
      );
    } else {
      setCompanions((prev) =>
        prev.map((c, idx) =>
          idx === target
            ? {
                ...c,
                docType: 'DNI',
                docNumber: record.dni,
                firstName: record.firstName,
                lastName: record.lastName,
                birthDate: record.birthDate,
                nationality: record.nationality,
                reniecLocked: true,
                birthDateLocked: Boolean(record.birthDate),
              }
            : c
        )
      );
      setCompanionLookupMsg((prev) => ({
        ...prev,
        [target]: `✓ DNI Demo ${record.dni} validado (${record.label}) — datos bloqueados contra edición.`,
      }));
    }
    setShowDemoPickerFor(null);
  };

  // Consulta real de DNI en RENIEC (vía APIsPeru en backend) para titular o acompañante
  const handleLookupDni = async (target: 'holder' | number, rawDni?: string) => {
    const clean = (
      rawDni ??
      (target === 'holder' ? holderDocNumber : companions[target]?.docNumber || '')
    ).trim();

    if (target === 'holder') {
      setDniLookupMsg('');
    } else {
      setCompanionLookupMsg((prev) => ({ ...prev, [target]: '' }));
    }

    if (!clean) {
      if (target === 'holder') {
        setDniLookupMsg('Ingresa un número de DNI de 8 dígitos para consultar en RENIEC o elige un DNI Demo.');
        setShowDemoPickerFor('holder');
      } else {
        setCompanionLookupMsg((prev) => ({
          ...prev,
          [target]: 'Ingresa un DNI de 8 dígitos para consultar en RENIEC.',
        }));
      }
      return;
    }

    setLookingUpDniFor(target);
    try {
      const lookupDocType =
        target === 'holder'
          ? taxStatus === 'FOREIGN_TOURIST'
            ? 'PASSPORT'
            : holderDocType
          : companions[target]?.docType || 'DNI';

      const qs = new URLSearchParams({
        dni: clean,
        docType: lookupDocType,
        checkIn,
        checkOut,
      });
      const res = await fetch(`/api/demo-dni?${qs.toString()}`);
      const data = await res.json();
      if (!res.ok || !data.record) {
        const errText = data.error || 'Documento no encontrado.';
        if (target === 'holder') {
          setDniLookupMsg(errText);
        } else {
          setCompanionLookupMsg((prev) => ({ ...prev, [target]: errText }));
        }
        return;
      }

      if (data.overlapConflict?.message) {
        setGuestOverlapError(data.overlapConflict.message);
      } else {
        setGuestOverlapError('');
      }

      const rec = data.record as {
        dni: string;
        docType?: DocType;
        docNumber?: string;
        firstName: string;
        lastName: string;
        birthDate: string | null;
        nationality: string;
        email?: string | null;
        phone?: string | null;
        birthDateProvided?: boolean;
      };

      const sourceLabel =
        data.source === 'DB_CACHE'
          ? 'Cliente frecuente recuperado de BD local — sin consumir RENIEC'
          : data.source === 'RENIEC_LIVE'
            ? 'RENIEC en vivo — guardado en BD local'
            : 'Demo';

      if (target === 'holder') {
        if (lookupDocType === 'DNI') {
          setTaxStatus('RESIDENT');
          setHolderDocType('DNI');
        }
        setHolderDocNumber(rec.docNumber || rec.dni);
        setHolderFirstName(rec.firstName);
        setHolderLastName(rec.lastName);
        setHolderNationality(rec.nationality || 'Perú');
        if (rec.email && !holderEmail) setHolderEmail(rec.email);
        if (rec.phone && !holderPhone) setHolderPhone(rec.phone);
        setHolderReniecLocked(true);
        setHolderBirthDateLocked(Boolean(rec.birthDate));
        setCardHolder(`${rec.firstName} ${rec.lastName}`);
        if (rec.birthDate) {
          setHolderBirthDate(rec.birthDate);
          const age = calculateAgeExact(rec.birthDate, todayLima);
          setDniLookupMsg(
            age >= 18
              ? `✓ ${lookupDocType} ${rec.docNumber || rec.dni} validado (${sourceLabel}): ${rec.firstName} ${rec.lastName} (${age} años). Datos bloqueados contra edición.`
              : `${lookupDocType} ${rec.docNumber || rec.dni}: ${rec.firstName} ${rec.lastName} — MENOR DE EDAD (${age} años). Reserva bloqueada por política +18.`
          );
        } else {
          setDniLookupMsg(
            `✓ ${lookupDocType} ${rec.docNumber || rec.dni} validado (${sourceLabel}): ${rec.firstName} ${rec.lastName} (datos bloqueados). Ingresa tu Fecha de Nacimiento para confirmar mayoría de edad (+18).`
          );
        }
      } else {
        setCompanions((prev) =>
          prev.map((c, idx) =>
            idx === target
              ? {
                  ...c,
                  docType: lookupDocType,
                  docNumber: rec.docNumber || rec.dni,
                  firstName: rec.firstName,
                  lastName: rec.lastName,
                  nationality: rec.nationality || 'Perú',
                  reniecLocked: true,
                  birthDateLocked: Boolean(rec.birthDate),
                  ...(rec.birthDate ? { birthDate: rec.birthDate } : {}),
                }
              : c
          )
        );
        setCompanionLookupMsg((prev) => ({
          ...prev,
          [target]: rec.birthDate
            ? `✓ ${lookupDocType} ${rec.docNumber || rec.dni} validado (${sourceLabel}): ${rec.firstName} ${rec.lastName} (datos bloqueados).`
            : `✓ Validado (${sourceLabel}): ${rec.firstName} ${rec.lastName} (datos bloqueados). Ingresa la Fecha de Nacimiento (+18).`,
        }));
      }
    } catch {
      const msg = 'Error de conexión al consultar RENIEC.';
      if (target === 'holder') setDniLookupMsg(msg);
      else setCompanionLookupMsg((prev) => ({ ...prev, [target]: msg }));
    } finally {
      setLookingUpDniFor(null);
    }
  };

  // Consulta real de RUC en SUNAT (para Facturas)
  const handleLookupRuc = async () => {
    setRucLookupMsg(null);
    const clean = ruc.trim();
    if (!clean) {
      setRucLookupMsg({ type: 'err', text: 'Ingresa un RUC de 11 dígitos (10 o 20).' });
      return;
    }
    setLookingUpRuc(true);
    try {
      const res = await fetch(`/api/ruc?ruc=${encodeURIComponent(clean)}`);
      const data = await res.json();
      if (!res.ok || !data.record) {
        setRucLookupMsg({ type: 'err', text: data.error || 'RUC no encontrado en SUNAT.' });
      } else {
        const bName = String(data.record.businessName || '').trim();
        const fAddr = String(data.record.fiscalAddress || '').trim();
        setBusinessName(bName);
        setFiscalAddress(fAddr);
        setRucSunatLocked(Boolean(bName));
        setRucAddressLocked(Boolean(fAddr));
        const statusMeta = [data.record.estado, data.record.condicion]
          .filter(Boolean)
          .join(' • ');
        setRucLookupMsg({
          type: 'ok',
          text: `✓ RUC validado en SUNAT: ${bName}${statusMeta ? ` (${statusMeta})` : ''} — datos oficiales bloqueados.`,
        });
      }
    } catch {
      setRucLookupMsg({ type: 'err', text: 'Error de conexión al consultar SUNAT.' });
    } finally {
      setLookingUpRuc(false);
    }
  };

  // Validar cupón promocional
  const handleApplyPromo = async () => {
    setPromoMessage(null);
    if (!promoInput.trim()) return;
    try {
      const res = await fetch('/api/promo/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: promoInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAppliedPromo(null);
        setPromoMessage({ type: 'err', text: data.error || 'Cupón inválido.' });
      } else {
        setAppliedPromo({
          code: data.code,
          discountRate: data.discountRate,
          label: data.label,
        });
        setPromoMessage({
          type: 'ok',
          text: `Cupón ${data.code} aplicado: ${data.label}.`,
        });
      }
    } catch {
      setPromoMessage({ type: 'err', text: 'No se pudo validar el código promocional.' });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    if (!room) return;

    // Validación frontend estricta (espejo de backend)
    if (!acceptedTermsAndPrivacy) {
      setSubmitError(
        'Debe aceptar los Términos y Condiciones (+18 y Sin Mascotas) y la Política de Protección de Datos Personales (Ley N.° 29733).'
      );
      return;
    }

    const hAge = validateAdultBirthDate(holderBirthDate, 'el titular', todayLima);
    if (!hAge.valid) {
      setSubmitError(hAge.error || 'El titular debe ser mayor de 18 años.');
      return;
    }

    for (let i = 0; i < companions.length; i++) {
      const comp = companions[i];
      const cAge = validateAdultBirthDate(
        comp.birthDate,
        `el Huésped ${i + 2}`,
        todayLima
      );
      if (!cAge.valid) {
        setSubmitError(cAge.error || `El Huésped ${i + 2} debe ser mayor de 18 años.`);
        return;
      }
      const cDocErr = validateDocumentByType(comp.docType, comp.docNumber);
      if (cDocErr) {
        setSubmitError(`Huésped ${i + 2}: ${cDocErr}`);
        return;
      }
    }

    if (duplicateDocError) {
      setSubmitError(duplicateDocError);
      return;
    }

    const taxCheck = evaluateTaxRegime({
      taxStatus,
      requestedVoucherType: voucherType,
      requestedBoletaMode: effectiveBoletaMode,
      totalAmountPen: pricing.totalAmountPen,
      ruc,
      businessName,
      fiscalAddress,
      nationality: holderNationality,
      docType: taxStatus === 'FOREIGN_TOURIST' ? 'PASSPORT' : holderDocType,
      docNumber: holderDocNumber,
      notEnteredPeruYet,
      peruEntryDate,
      tamCode,
      checkIn,
      checkOut,
      todayLima,
    });
    if (!taxCheck.valid) {
      setSubmitError(taxCheck.error || 'Verifique los datos tributarios y migratorios.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/reservations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomId: room.id,
          checkIn,
          checkOut,
          adultsCount,
          holderFirstName,
          holderLastName,
          holderEmail,
          holderPhone,
          holderDocType: taxStatus === 'FOREIGN_TOURIST' ? 'PASSPORT' : holderDocType,
          holderDocNumber,
          holderNationality,
          holderBirthDate,
          companions,
          taxStatus,
          voucherType,
          boletaMode: effectiveBoletaMode,
          ruc,
          businessName,
          fiscalAddress,
          notEnteredPeruYet,
          peruEntryDate,
          tamCode,
          addonAirportTransfer,
          addonLateCheckout,
          promoCode: appliedPromo?.code ?? null,
          selectedCurrency: currency,
          paymentMethod,
          cardNumber,
          cardHolder: cardHolder || `${holderFirstName} ${holderLastName}`,
          cardExpiry,
          cardCvv,
          walletPhone,
          walletCode,
          acceptedTermsAndPrivacy,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data.error || 'No se pudo completar la reserva.');
      } else if (data.flowPaymentUrl) {
        setRedirectingToFlow(true);
        window.location.href = data.flowPaymentUrl;
      } else {
        setConfirmedReservation(data.reservation);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch {
      setSubmitError('Error de red al confirmar la reserva.');
    } finally {
      setSubmitting(false);
    }
  };

  // Vista de confirmación + comprobante legal
  if (confirmedReservation) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="no-print mb-6 rounded-2xl border border-olive-600/30 bg-olive-50 p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-7 w-7 shrink-0 text-olive-600" />
              <div>
                <h1 className="font-serif text-2xl font-bold text-charcoal-900">
                  ¡Reserva confirmada con éxito!
                </h1>
                <p className="mt-1 text-sm text-charcoal-700">
                  Tu código único de confirmación es{' '}
                  <strong className="rounded bg-white px-2 py-0.5 font-mono text-terracotta-700 ring-1 ring-sand-300">
                    {confirmedReservation.code}
                  </strong>
                  . Guarda este comprobante para tu Check-in o gestión en &quot;Mi Reserva&quot;.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href={`/comprobante/${confirmedReservation.code}`}
                className="rounded-xl border border-sand-300 bg-white px-3.5 py-2 text-xs font-semibold text-charcoal-900 hover:bg-sand-100"
              >
                Enlace permanente
              </Link>
              <Link
                href={`/mi-reserva?code=${confirmedReservation.code}&lastName=${encodeURIComponent(confirmedReservation.holderLastName)}`}
                className="rounded-xl bg-terracotta-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-terracotta-700"
              >
                Ir a Mi Reserva
              </Link>
            </div>
          </div>
        </div>

        <VoucherView reservation={confirmedReservation} />
      </div>
    );
  }

  if (loadingRoom) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center text-charcoal-700">
        <Loader2 className="h-8 w-8 animate-spin text-terracotta-600" />
        <p className="mt-3 text-sm">Preparando checkout y validando disponibilidad...</p>
      </div>
    );
  }

  if (roomError || !room) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
          <AlertCircle className="mx-auto h-10 w-10 text-red-600" />
          <h1 className="mt-3 font-serif text-xl font-bold text-charcoal-900">
            No podemos iniciar esta reserva
          </h1>
          <p className="mt-2 text-sm text-red-800">{roomError}</p>
          <Link
            href="/habitaciones"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-charcoal-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-charcoal-800"
          >
            <ArrowLeft className="h-4 w-4" />
            Volver a Habitaciones Disponibles
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-4 flex items-center justify-between">
        <Link
          href={`/habitaciones?location=${room.location.slug}&checkIn=${checkIn}&checkOut=${checkOut}&adults=${adultsCount}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-charcoal-700 hover:text-charcoal-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Volver al catálogo
        </Link>
      </div>

      {/* Aviso obligatorio INDECOPI */}
      <AdultsOnlyBanner className="mb-6" />

      <div className="grid gap-8 lg:grid-cols-12">
        {/* FORMULARIO DE CHECKOUT */}
        <form onSubmit={handleSubmit} className="space-y-6 lg:col-span-8">
          {/* PASO 1: Condición Migratoria y Tributaria (D.L. N.° 919 / SUNAT) */}
          <section className="rounded-2xl border border-sand-200 bg-white p-6 shadow-sm">
            <h2 className="font-serif text-xl font-bold text-charcoal-900">
              1. Condición Migratoria y Tributaria (SUNAT / D.L. N.° 919)
            </h2>
            <p className="mt-1 text-xs text-charcoal-700">
              Selecciona tu condición para aplicar correctamente el régimen de IGV y emitir el comprobante legal correspondiente.
            </p>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => handleTaxStatusChange('RESIDENT')}
                className={`rounded-xl border-2 p-4 text-left transition-all ${
                  taxStatus === 'RESIDENT'
                    ? 'border-terracotta-600 bg-terracotta-50/60'
                    : 'border-sand-200 bg-sand-50/40 hover:border-sand-300'
                }`}
              >
                <p className="text-sm font-bold text-charcoal-900">
                  Peruano o Extranjero Residente en Perú
                </p>
                <p className="mt-1 text-xs text-charcoal-700">
                  DNI / Carné de Extranjería • Aplica <strong>18% IGV</strong> obligatorio (Boleta o Factura con RUC).
                </p>
              </button>

              <button
                type="button"
                onClick={() => handleTaxStatusChange('FOREIGN_TOURIST')}
                className={`rounded-xl border-2 p-4 text-left transition-all ${
                  taxStatus === 'FOREIGN_TOURIST'
                    ? 'border-olive-600 bg-olive-50/70'
                    : 'border-sand-200 bg-sand-50/40 hover:border-sand-300'
                }`}
              >
                <p className="text-sm font-bold text-charcoal-900">
                  Turista Extranjero No Domiciliado
                </p>
                <p className="mt-1 text-xs text-charcoal-700">
                  Pasaporte + TAM, permanencia ≤ 60 días • <strong>0% IGV en hospedaje</strong> (D.L. N.° 919).
                </p>
              </button>
            </div>

            {/* Banner dinámico del estado tributario */}
            <div
              className={`mt-4 rounded-xl border p-3.5 text-xs ${
                liveTaxEval.bannerType === 'exempt'
                  ? 'border-olive-600/30 bg-olive-50 text-olive-800'
                  : liveTaxEval.bannerType === 'exceeded'
                    ? 'border-red-300 bg-red-50 text-red-800'
                    : 'border-sand-300 bg-sand-50 text-charcoal-800'
              }`}
            >
              <p className="font-semibold">{liveTaxEval.bannerText}</p>
              <p className="mt-1 opacity-90">
                Comprobante a emitir: <strong>{liveTaxEval.voucherLabel}</strong>
              </p>
            </div>

            {/* Opciones específicas para Residente (Boleta / Factura) */}
            {taxStatus === 'RESIDENT' && (
              <div className="mt-4 space-y-4 rounded-xl border border-sand-200 bg-sand-50/60 p-4">
                <div>
                  <label className="text-xs font-bold uppercase tracking-wider text-charcoal-700">
                    Tipo de comprobante SUNAT
                  </label>
                  <div className="mt-2 flex gap-3">
                    <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-sand-300 bg-white px-3.5 py-2 text-sm font-medium">
                      <input
                        type="radio"
                        name="voucherType"
                        checked={voucherType === 'BOLETA'}
                        onChange={() => setVoucherType('BOLETA')}
                        className="accent-terracotta-600"
                      />
                      Boleta de Venta
                    </label>
                    <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-sand-300 bg-white px-3.5 py-2 text-sm font-medium">
                      <input
                        type="radio"
                        name="voucherType"
                        checked={voucherType === 'FACTURA'}
                        onChange={() => setVoucherType('FACTURA')}
                        className="accent-terracotta-600"
                      />
                      Factura (con RUC)
                    </label>
                  </div>
                </div>

                {voucherType === 'BOLETA' && (
                  <div className="space-y-2.5 border-t border-sand-200 pt-3">
                    <label className="text-xs font-bold uppercase tracking-wider text-charcoal-700">
                      Modalidad de Boleta de Venta (Regla SUNAT S/ 700.00)
                    </label>
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <button
                        type="button"
                        disabled={exceedsSunat700}
                        onClick={() => setBoletaMode('SIMPLE')}
                        className={`rounded-xl border-2 p-3 text-left transition-all ${
                          effectiveBoletaMode === 'SIMPLE'
                            ? 'border-olive-600 bg-olive-50/70'
                            : exceedsSunat700
                              ? 'cursor-not-allowed border-sand-200 bg-sand-100/80 opacity-65'
                              : 'border-sand-200 bg-white hover:border-sand-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-charcoal-900">
                            Boleta Simple (Clientes Varios)
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              exceedsSunat700
                                ? 'bg-red-100 text-red-700'
                                : 'bg-olive-100 text-olive-800'
                            }`}
                          >
                            {exceedsSunat700 ? 'Bloqueada > S/ 700' : 'Disponible ≤ S/ 700'}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-charcoal-700">
                          Sin documento en el comprobante. Solo permitida cuando el total no excede S/ 700.00.
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => setBoletaMode('CON_DOCUMENTO')}
                        className={`rounded-xl border-2 p-3 text-left transition-all ${
                          effectiveBoletaMode === 'CON_DOCUMENTO'
                            ? 'border-terracotta-600 bg-terracotta-50/60'
                            : 'border-sand-200 bg-white hover:border-sand-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-charcoal-900">
                            Boleta con DNI / CE / Pasaporte
                          </span>
                          {exceedsSunat700 && (
                            <span className="rounded-full bg-terracotta-600 px-2 py-0.5 text-[10px] font-bold text-white">
                              Obligatoria
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-[11px] text-charcoal-700">
                          Identifica al titular en el comprobante. Obligatoria cuando el total supera S/ 700.00.
                        </p>
                      </button>
                    </div>

                    {exceedsSunat700 ? (
                      <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                        <span>
                          <strong>Regla SUNAT (R.S. N.° 007-99/SUNAT):</strong> Tu total actual (
                          <strong>{formatPen(pricing.totalAmountPen)}</strong>) supera los{' '}
                          <strong>S/ 700.00</strong>, por lo que es obligatorio consignar DNI, Carné de Extranjería o Pasaporte en la Boleta de Venta.
                        </span>
                      </div>
                    ) : (
                      <p className="text-[11px] text-olive-800">
                        Total actual ({formatPen(pricing.totalAmountPen)}) ≤ S/ 700.00: puedes elegir Boleta Simple o Boleta con Documento.
                      </p>
                    )}
                  </div>
                )}

                {voucherType === 'FACTURA' && (
                  <div className="space-y-2.5">
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-charcoal-800">
                          RUC (11 dígitos: 10 o 20) *
                        </label>
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            maxLength={11}
                            value={ruc}
                            readOnly={rucSunatLocked}
                            onChange={(e) => {
                              if (rucSunatLocked) return;
                              setRuc(e.target.value.replace(/\D/g, ''));
                              setRucLookupMsg(null);
                            }}
                            placeholder="20100047218"
                            required
                            className={`w-full rounded-lg border px-3 py-2 text-sm font-mono focus:outline-none ${
                              rucSunatLocked
                                ? 'cursor-not-allowed border-olive-600/30 bg-sand-100 text-charcoal-800'
                                : 'border-sand-300 bg-white focus:border-terracotta-500'
                            }`}
                          />
                          {rucSunatLocked ? (
                            <button
                              type="button"
                              onClick={resetRucSunat}
                              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-sand-300 bg-white px-2.5 py-2 text-xs font-semibold text-charcoal-800 hover:bg-sand-100"
                              title="Limpiar y consultar otro RUC"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              Cambiar
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={lookingUpRuc}
                              onClick={handleLookupRuc}
                              className="shrink-0 rounded-lg bg-charcoal-900 px-3 py-2 text-xs font-semibold text-white hover:bg-charcoal-800 disabled:opacity-50"
                              title="Consultar Razón Social y Dirección Fiscal en SUNAT"
                            >
                              {lookingUpRuc ? '...' : 'SUNAT'}
                            </button>
                          )}
                        </div>
                      </div>
                      <div>
                        <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-charcoal-800">
                          <span>Razón Social *</span>
                          {rucSunatLocked && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-olive-700">
                              <Lock className="h-3 w-3" /> SUNAT
                            </span>
                          )}
                        </label>
                        <input
                          type="text"
                          value={businessName}
                          readOnly={rucSunatLocked}
                          onChange={(e) => {
                            if (!rucSunatLocked) setBusinessName(e.target.value);
                          }}
                          placeholder="EMPRESA EJEMPLO S.A.C."
                          required
                          className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${
                            rucSunatLocked
                              ? 'cursor-not-allowed border-olive-600/30 bg-sand-100 font-medium text-charcoal-800'
                              : 'border-sand-300 bg-white focus:border-terracotta-500'
                          }`}
                        />
                      </div>
                      <div>
                        <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-charcoal-800">
                          <span>Dirección Fiscal *</span>
                          {rucAddressLocked && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-olive-700">
                              <Lock className="h-3 w-3" /> SUNAT
                            </span>
                          )}
                        </label>
                        <input
                          type="text"
                          value={fiscalAddress}
                          readOnly={rucAddressLocked}
                          onChange={(e) => {
                            if (!rucAddressLocked) setFiscalAddress(e.target.value);
                          }}
                          placeholder="Av. Pardo 450, Miraflores"
                          required
                          className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${
                            rucAddressLocked
                              ? 'cursor-not-allowed border-olive-600/30 bg-sand-100 text-charcoal-800'
                              : 'border-sand-300 bg-white focus:border-terracotta-500'
                          }`}
                        />
                      </div>
                    </div>
                    {rucLookupMsg && (
                      <p
                        className={`text-xs font-semibold ${
                          rucLookupMsg.type === 'ok' ? 'text-olive-700' : 'text-red-700'
                        }`}
                      >
                        {rucLookupMsg.text}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Opciones específicas para Turista Extranjero */}
            {taxStatus === 'FOREIGN_TOURIST' && (
              <div className="mt-4 space-y-4 rounded-xl border border-olive-600/25 bg-olive-50/40 p-4">
                <label className="flex cursor-pointer items-start gap-2.5 text-sm font-medium text-charcoal-900">
                  <input
                    type="checkbox"
                    checked={notEnteredPeruYet}
                    onChange={(e) => setNotEnteredPeruYet(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded accent-olive-600"
                  />
                  <span>
                    <strong>Aún no ingreso al Perú (reserva anticipada)</strong>
                    <span className="block text-xs font-normal text-charcoal-700">
                      Si marcas esta opción, no se exige fecha de ingreso ni código TAM ahora; el beneficio queda en estado provisional y se valida físicamente en Recepción.
                    </span>
                  </span>
                </label>

                {!notEnteredPeruYet && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-charcoal-800">
                        Fecha de ingreso al Perú (sello Migraciones) *
                      </label>
                      <input
                        type="date"
                        max={todayLima}
                        value={peruEntryDate}
                        onChange={(e) => setPeruEntryDate(e.target.value)}
                        required
                        className="w-full rounded-lg border border-sand-300 bg-white px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <div className="mb-1 flex items-center justify-between">
                        <label className="block text-xs font-semibold text-charcoal-800">
                          Código TAM (Tarjeta Andina de Migración) *
                        </label>
                        <span className="font-mono text-[10px] text-charcoal-700">
                          {tamCode.length}/{TAM_CODE_MAX_LENGTH}
                        </span>
                      </div>
                      <input
                        type="text"
                        maxLength={TAM_CODE_MAX_LENGTH}
                        value={tamCode}
                        onChange={(e) => setTamCode(sanitizeTamCodeInput(e.target.value))}
                        placeholder="Ej. TAM-2026-98421"
                        required
                        className={`w-full rounded-lg border bg-white px-3 py-2 text-sm font-mono focus:outline-none ${
                          tamCode && validateTamCode(tamCode)
                            ? 'border-red-400 bg-red-50/40 focus:border-red-500'
                            : 'border-sand-300 focus:border-olive-600'
                        }`}
                      />
                      {tamCode ? (
                        validateTamCode(tamCode) ? (
                          <p className="mt-1 text-[11px] font-semibold text-red-700">
                            ✕ {validateTamCode(tamCode)}
                          </p>
                        ) : (
                          <p className="mt-1 text-[11px] font-semibold text-olive-700">
                            ✓ Formato de Código TAM válido (6 a 16 caracteres).
                          </p>
                        )
                      ) : (
                        <p className="mt-1 text-[11px] text-charcoal-700">
                          Solo letras mayúsculas, números y guiones (6 a 16 caracteres).
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* PASO 2: Datos del Titular + Selector editable de huéspedes + Validación +18 + Consultar DNI (Demo) */}
          <section className="rounded-2xl border border-sand-200 bg-white p-6 shadow-sm">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-serif text-xl font-bold text-charcoal-900">
                  2. Huéspedes y Datos del Titular (Huésped 1 — +18)
                </h2>
                <p className="mt-0.5 text-xs text-charcoal-700">
                  Validación estricta de mayoría de edad por año, mes y día (zona horaria America/Lima).
                </p>
              </div>
              {taxStatus === 'RESIDENT' && holderDocType === 'DNI' && (
                holderReniecLocked ? (
                  <button
                    type="button"
                    onClick={resetHolderReniec}
                    className="inline-flex items-center gap-1.5 self-start rounded-xl border border-sand-300 bg-sand-50 px-3.5 py-2 text-xs font-bold text-charcoal-800 transition-colors hover:bg-sand-100"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Cambiar DNI / Limpiar datos RENIEC
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={lookingUpDniFor === 'holder'}
                    onClick={() => handleLookupDni('holder')}
                    className="inline-flex items-center gap-1.5 self-start rounded-xl border border-terracotta-500/40 bg-terracotta-50 px-3.5 py-2 text-xs font-bold text-terracotta-700 transition-colors hover:bg-terracotta-100 disabled:opacity-60"
                  >
                    {lookingUpDniFor === 'holder' ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <SearchCheck className="h-4 w-4" />
                    )}
                    Consultar DNI (RENIEC / Demo)
                  </button>
                )
              )}
            </div>

            {/* Selector editable de cantidad de adultos (+18) dentro del checkout */}
            <div className="mt-4 flex flex-col gap-2 rounded-xl border border-olive-600/25 bg-olive-50/50 p-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-bold text-charcoal-900">
                  Cantidad de huéspedes adultos (+18) en esta habitación
                </p>
                <p className="text-[11px] text-charcoal-700">
                  Capacidad máxima: {room.maxCapacity}{' '}
                  {room.maxCapacity === 1 ? 'adulto' : 'adultos'}. Si viajas solo, selecciona{' '}
                  <strong>1 Adulto (+18)</strong> y no se solicitarán acompañantes.
                </p>
              </div>
              <select
                value={adultsCount}
                onChange={(e) => setAdultsCount(Number(e.target.value))}
                aria-label="Cantidad de huéspedes adultos"
                className="rounded-xl border border-sand-300 bg-white px-3.5 py-2 text-sm font-semibold text-charcoal-900 focus:border-olive-600 focus:outline-none"
              >
                {Array.from({ length: room.maxCapacity }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? 'Adulto (+18)' : 'Adultos (+18)'}
                  </option>
                ))}
              </select>
            </div>

            {/* Panel selector de los 3 DNIs simulados (solo visible cuando el documento es DNI) */}
            {taxStatus === 'RESIDENT' && holderDocType === 'DNI' ? (
              <div className="mt-3 rounded-xl border border-sand-200 bg-sand-50 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-charcoal-700">
                    Padrón Demo RENIEC (clic para autocompletar y probar bloqueo +18 en vivo):
                  </span>
                  {showDemoPickerFor === 'holder' && (
                    <button
                      type="button"
                      onClick={() => setShowDemoPickerFor(null)}
                      className="text-[11px] text-charcoal-700 underline"
                    >
                      Ocultar
                    </button>
                  )}
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {demoDnis.map((d) => (
                    <button
                      key={d.dni}
                      type="button"
                      onClick={() => applyDemoDni(d, 'holder')}
                      className={`rounded-lg border px-2.5 py-1.5 text-left text-xs transition-colors ${
                        d.isAdult
                          ? 'border-olive-600/30 bg-white text-charcoal-800 hover:bg-olive-50'
                          : 'border-red-300 bg-red-50/80 text-red-800 hover:bg-red-100'
                      }`}
                    >
                      <span className="font-mono font-bold">{d.dni}</span> — {d.firstName.split(' ')[0]}{' '}
                      {d.lastName.split(' ')[0]}{' '}
                      <span className="block text-[10px] opacity-80">{d.label}</span>
                    </button>
                  ))}
                </div>
                {dniLookupMsg && (
                  <p className="mt-2 text-xs font-medium text-charcoal-800">{dniLookupMsg}</p>
                )}
              </div>
            ) : (
              <div className="mt-3 rounded-xl border border-sand-200 bg-sand-50 px-3.5 py-2.5 text-xs text-charcoal-700">
                Para <strong>Carné de Extranjería</strong> o <strong>Pasaporte</strong>, ingresa los nombres, apellidos y fecha de nacimiento tal como figuran en tu documento físico (verificación obligatoria +18 en Recepción).
              </div>
            )}

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-charcoal-800">
                  <span>Tipo de documento *</span>
                  {holderReniecLocked && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-olive-700">
                      <Lock className="h-3 w-3" /> RENIEC
                    </span>
                  )}
                </label>
                {taxStatus === 'FOREIGN_TOURIST' ? (
                  <input
                    type="text"
                    value="PASAPORTE"
                    disabled
                    className="w-full rounded-lg border border-sand-200 bg-sand-100 px-3 py-2 text-sm font-semibold text-charcoal-700"
                  />
                ) : (
                  <select
                    value={holderDocType}
                    disabled={holderReniecLocked}
                    onChange={(e) => {
                      if (holderReniecLocked) return;
                      setHolderDocType(e.target.value as DocType);
                      setDniLookupMsg('');
                    }}
                    className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${
                      holderReniecLocked
                        ? 'cursor-not-allowed border-olive-600/30 bg-sand-100 font-semibold text-charcoal-800'
                        : 'border-sand-300 bg-white focus:border-terracotta-500'
                    }`}
                  >
                    <option value="DNI">DNI (8 dígitos)</option>
                    <option value="CE">Carné de Extranjería (CE)</option>
                    <option value="PASSPORT">Pasaporte</option>
                  </select>
                )}
              </div>

              <div>
                <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-charcoal-800">
                  <span>
                    Número de{' '}
                    {taxStatus === 'FOREIGN_TOURIST' || holderDocType === 'PASSPORT'
                      ? 'Pasaporte'
                      : holderDocType}{' '}
                    {holderDocOptional ? (
                      <span className="font-normal text-olive-700">(opcional — Boleta Simple ≤ S/ 700)</span>
                    ) : (
                      '*'
                    )}
                  </span>
                  {holderReniecLocked && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-olive-700">
                      <Lock className="h-3 w-3" /> Validado
                    </span>
                  )}
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    maxLength={
                      taxStatus === 'FOREIGN_TOURIST' || holderDocType === 'PASSPORT'
                        ? 15
                        : holderDocType === 'DNI'
                          ? 8
                          : 12
                    }
                    value={holderDocNumber}
                    readOnly={holderReniecLocked}
                    onChange={(e) => {
                      if (!holderReniecLocked) {
                        setHolderDocNumber(e.target.value);
                        if (guestOverlapError) setGuestOverlapError('');
                      }
                    }}
                    placeholder={
                      taxStatus === 'FOREIGN_TOURIST' || holderDocType === 'PASSPORT'
                        ? 'Ej. PE9081234 / ES8923410A'
                        : holderDocType === 'DNI'
                          ? holderDocOptional
                            ? 'Opcional en Boleta Simple (≤ S/ 700)'
                            : '8 dígitos reales o demo'
                          : 'Ej. 001234567'
                    }
                    required={!holderDocOptional}
                    className={`w-full rounded-lg border px-3 py-2 text-sm font-mono focus:outline-none ${
                      holderReniecLocked
                        ? 'cursor-not-allowed border-olive-600/30 bg-sand-100 font-semibold text-charcoal-800'
                        : 'border-sand-300 bg-white focus:border-terracotta-500'
                    }`}
                  />
                  {taxStatus === 'RESIDENT' && holderDocType === 'DNI' && (
                    holderReniecLocked ? (
                      <button
                        type="button"
                        onClick={resetHolderReniec}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-sand-300 bg-white px-2.5 py-2 text-xs font-semibold text-charcoal-800 hover:bg-sand-100"
                        title="Limpiar y consultar otro DNI"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Cambiar
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={lookingUpDniFor === 'holder'}
                        onClick={() => handleLookupDni('holder')}
                        className="shrink-0 rounded-lg bg-olive-600 px-3 py-2 text-xs font-bold text-white hover:bg-olive-700 disabled:opacity-50"
                        title="Validar DNI real en RENIEC y autocompletar nombres y apellidos"
                      >
                        {lookingUpDniFor === 'holder' ? '...' : 'RENIEC'}
                      </button>
                    )
                  )}
                </div>
              </div>

              <div>
                <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-charcoal-800">
                  <span>Nombres *</span>
                  {holderReniecLocked && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-olive-700">
                      <Lock className="h-3 w-3" /> RENIEC (no modificable)
                    </span>
                  )}
                </label>
                <input
                  type="text"
                  value={holderFirstName}
                  readOnly={holderReniecLocked}
                  onChange={(e) => {
                    if (!holderReniecLocked) setHolderFirstName(e.target.value);
                  }}
                  required
                  className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${
                    holderReniecLocked
                      ? 'cursor-not-allowed border-olive-600/30 bg-sand-100 font-medium text-charcoal-800'
                      : 'border-sand-300 bg-white focus:border-terracotta-500'
                  }`}
                />
              </div>

              <div>
                <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-charcoal-800">
                  <span>Apellidos *</span>
                  {holderReniecLocked && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-olive-700">
                      <Lock className="h-3 w-3" /> RENIEC (no modificable)
                    </span>
                  )}
                </label>
                <input
                  type="text"
                  value={holderLastName}
                  readOnly={holderReniecLocked}
                  onChange={(e) => {
                    if (!holderReniecLocked) setHolderLastName(e.target.value);
                  }}
                  required
                  className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${
                    holderReniecLocked
                      ? 'cursor-not-allowed border-olive-600/30 bg-sand-100 font-medium text-charcoal-800'
                      : 'border-sand-300 bg-white focus:border-terracotta-500'
                  }`}
                />
              </div>

              <div>
                <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-charcoal-800">
                  <span>Fecha de Nacimiento (obligatoria +18) *</span>
                  {holderBirthDateLocked && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-olive-700">
                      <Lock className="h-3 w-3" /> RENIEC
                    </span>
                  )}
                </label>
                <input
                  type="date"
                  max={todayLima}
                  value={holderBirthDate}
                  readOnly={holderBirthDateLocked}
                  disabled={holderBirthDateLocked}
                  onChange={(e) => {
                    if (!holderBirthDateLocked) setHolderBirthDate(e.target.value);
                  }}
                  required
                  className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${
                    holderAgeCheck && !holderAgeCheck.valid
                      ? 'border-red-500 bg-red-50 text-red-900'
                      : holderBirthDateLocked
                        ? 'cursor-not-allowed border-olive-600/30 bg-sand-100 text-charcoal-800'
                        : 'border-sand-300 bg-white focus:border-terracotta-500'
                  }`}
                />
                {holderAgeCheck && (
                  <p
                    className={`mt-1 text-xs font-semibold ${
                      holderAgeCheck.valid ? 'text-olive-700' : 'text-red-700'
                    }`}
                  >
                    {holderAgeCheck.valid
                      ? `✓ Mayor de edad verificado (${holderAgeCheck.age} años)`
                      : `✕ ${holderAgeCheck.error}`}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-charcoal-800">
                  <span>País de Nacionalidad *</span>
                  {holderReniecLocked && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-olive-700">
                      <Lock className="h-3 w-3" /> RENIEC
                    </span>
                  )}
                </label>
                {taxStatus === 'FOREIGN_TOURIST' ? (
                  <select
                    value={holderNationality}
                    onChange={(e) => setHolderNationality(e.target.value)}
                    required
                    className="w-full rounded-lg border border-sand-300 bg-white px-3 py-2 text-sm focus:border-olive-600 focus:outline-none"
                  >
                    {FOREIGN_COUNTRIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={holderNationality}
                    readOnly={holderReniecLocked}
                    onChange={(e) => {
                      if (!holderReniecLocked) setHolderNationality(e.target.value);
                    }}
                    required
                    className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${
                      holderReniecLocked
                        ? 'cursor-not-allowed border-olive-600/30 bg-sand-100 text-charcoal-800'
                        : 'border-sand-300 bg-white focus:border-terracotta-500'
                    }`}
                  />
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-charcoal-800">
                  Correo electrónico *
                </label>
                <input
                  type="email"
                  value={holderEmail}
                  onChange={(e) => setHolderEmail(e.target.value)}
                  placeholder="nombre@correo.com"
                  required
                  className="w-full rounded-lg border border-sand-300 bg-white px-3 py-2 text-sm focus:border-terracotta-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-charcoal-800">
                  Teléfono / WhatsApp *
                </label>
                <input
                  type="tel"
                  value={holderPhone}
                  onChange={(e) => setHolderPhone(e.target.value)}
                  placeholder="+51 987 654 321"
                  required
                  className="w-full rounded-lg border border-sand-300 bg-white px-3 py-2 text-sm focus:border-terracotta-500 focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* PASO 2B: Acompañantes obligatorios cuando adultsCount >= 2 */}
          {companions.length > 0 && (
            <section className="rounded-2xl border border-sand-200 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-terracotta-600" />
                <h2 className="font-serif text-xl font-bold text-charcoal-900">
                  Datos Obligatorios de Acompañantes (+18)
                </h2>
              </div>
              <p className="mt-1 text-xs text-charcoal-700">
                Por disposición del D.S. N.° 001-2015-MINCETUR y la Ley N.° 30802 (ESNNA), cada acompañante debe ser mayor de 18 años. La reserva será rechazada si cualquier huésped es menor de edad.
              </p>

              <div className="mt-4 space-y-5">
                {companions.map((comp, idx) => {
                  const compAge = comp.birthDate
                    ? validateAdultBirthDate(
                        comp.birthDate,
                        `el Huésped ${idx + 2}`,
                        todayLima
                      )
                    : null;

                  return (
                    <div
                      key={idx}
                      className="rounded-xl border border-sand-200 bg-sand-50/70 p-4"
                    >
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-charcoal-900">
                          Huésped {idx + 2} (Adulto +18)
                        </h3>
                        <div className="flex flex-wrap gap-1.5">
                          {demoDnis.map((d) => (
                            <button
                              key={d.dni}
                              type="button"
                              onClick={() => applyDemoDni(d, idx)}
                              className={`rounded-md border px-2 py-1 text-[11px] font-medium ${
                                d.isAdult
                                  ? 'border-sand-300 bg-white text-charcoal-700 hover:bg-olive-50'
                                  : 'border-red-300 bg-red-50 text-red-700 hover:bg-red-100'
                              }`}
                            >
                              Demo {d.dni} ({d.isAdult ? '+18' : '17 años'})
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        <div>
                          <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-charcoal-800">
                            <span>Nombres *</span>
                            {comp.reniecLocked && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-olive-700">
                                <Lock className="h-3 w-3" /> RENIEC
                              </span>
                            )}
                          </label>
                          <input
                            type="text"
                            value={comp.firstName}
                            readOnly={Boolean(comp.reniecLocked)}
                            onChange={(e) => {
                              if (comp.reniecLocked) return;
                              setCompanions((prev) =>
                                prev.map((c, i) =>
                                  i === idx ? { ...c, firstName: e.target.value } : c
                                )
                              );
                            }}
                            required
                            className={`w-full rounded-lg border px-3 py-2 text-sm ${
                              comp.reniecLocked
                                ? 'cursor-not-allowed border-olive-600/30 bg-sand-100 font-medium text-charcoal-800'
                                : 'border-sand-300 bg-white'
                            }`}
                          />
                        </div>
                        <div>
                          <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-charcoal-800">
                            <span>Apellidos *</span>
                            {comp.reniecLocked && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-olive-700">
                                <Lock className="h-3 w-3" /> RENIEC
                              </span>
                            )}
                          </label>
                          <input
                            type="text"
                            value={comp.lastName}
                            readOnly={Boolean(comp.reniecLocked)}
                            onChange={(e) => {
                              if (comp.reniecLocked) return;
                              setCompanions((prev) =>
                                prev.map((c, i) =>
                                  i === idx ? { ...c, lastName: e.target.value } : c
                                )
                              );
                            }}
                            required
                            className={`w-full rounded-lg border px-3 py-2 text-sm ${
                              comp.reniecLocked
                                ? 'cursor-not-allowed border-olive-600/30 bg-sand-100 font-medium text-charcoal-800'
                                : 'border-sand-300 bg-white'
                            }`}
                          />
                        </div>
                        <div>
                          <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-charcoal-800">
                            <span>Fecha de Nacimiento (+18) *</span>
                            {comp.birthDateLocked && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-olive-700">
                                <Lock className="h-3 w-3" /> RENIEC
                              </span>
                            )}
                          </label>
                          <input
                            type="date"
                            max={todayLima}
                            value={comp.birthDate}
                            readOnly={Boolean(comp.birthDateLocked)}
                            disabled={Boolean(comp.birthDateLocked)}
                            onChange={(e) => {
                              if (comp.birthDateLocked) return;
                              setCompanions((prev) =>
                                prev.map((c, i) =>
                                  i === idx ? { ...c, birthDate: e.target.value } : c
                                )
                              );
                            }}
                            required
                            className={`w-full rounded-lg border px-3 py-2 text-sm ${
                              compAge && !compAge.valid
                                ? 'border-red-500 bg-red-50 text-red-900'
                                : comp.birthDateLocked
                                  ? 'cursor-not-allowed border-olive-600/30 bg-sand-100 text-charcoal-800'
                                  : 'border-sand-300 bg-white'
                            }`}
                          />
                        </div>
                        <div>
                          <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-charcoal-800">
                            <span>Tipo de documento *</span>
                            {comp.reniecLocked && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-olive-700">
                                <Lock className="h-3 w-3" /> RENIEC
                              </span>
                            )}
                          </label>
                          <select
                            value={comp.docType}
                            disabled={Boolean(comp.reniecLocked)}
                            onChange={(e) => {
                              if (comp.reniecLocked) return;
                              setCompanions((prev) =>
                                prev.map((c, i) =>
                                  i === idx
                                    ? { ...c, docType: e.target.value as DocType }
                                    : c
                                )
                              );
                            }}
                            className={`w-full rounded-lg border px-3 py-2 text-sm ${
                              comp.reniecLocked
                                ? 'cursor-not-allowed border-olive-600/30 bg-sand-100 font-semibold text-charcoal-800'
                                : 'border-sand-300 bg-white'
                            }`}
                          >
                            <option value="DNI">DNI</option>
                            <option value="CE">Carné de Extranjería</option>
                            <option value="PASSPORT">Pasaporte</option>
                          </select>
                        </div>
                        <div>
                          <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-charcoal-800">
                            <span>Número de documento *</span>
                            {comp.reniecLocked && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-olive-700">
                                <Lock className="h-3 w-3" /> Validado
                              </span>
                            )}
                          </label>
                          <div className="flex gap-1.5">
                            <input
                              type="text"
                              maxLength={
                                comp.docType === 'DNI'
                                  ? 8
                                  : comp.docType === 'CE'
                                    ? 12
                                    : 15
                              }
                              value={comp.docNumber}
                              readOnly={Boolean(comp.reniecLocked)}
                              onChange={(e) => {
                                if (comp.reniecLocked) return;
                                setCompanions((prev) =>
                                  prev.map((c, i) =>
                                    i === idx ? { ...c, docNumber: e.target.value } : c
                                  )
                                );
                              }}
                              required
                              className={`w-full rounded-lg border px-3 py-2 text-sm font-mono ${
                                comp.reniecLocked
                                  ? 'cursor-not-allowed border-olive-600/30 bg-sand-100 font-semibold text-charcoal-800'
                                  : 'border-sand-300 bg-white'
                              }`}
                            />
                            {comp.docType === 'DNI' && (
                              comp.reniecLocked ? (
                                <button
                                  type="button"
                                  onClick={() => resetCompanionReniec(idx)}
                                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-sand-300 bg-white px-2.5 py-2 text-[11px] font-semibold text-charcoal-800 hover:bg-sand-100"
                                  title="Limpiar y consultar otro DNI"
                                >
                                  <RotateCcw className="h-3 w-3" />
                                  Cambiar
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={lookingUpDniFor === idx}
                                  onClick={() => handleLookupDni(idx, comp.docNumber)}
                                  className="shrink-0 rounded-lg bg-olive-600 px-2.5 py-2 text-[11px] font-bold text-white hover:bg-olive-700 disabled:opacity-50"
                                  title="Consultar DNI real en RENIEC"
                                >
                                  {lookingUpDniFor === idx ? '...' : 'RENIEC'}
                                </button>
                              )
                            )}
                          </div>
                        </div>
                        <div>
                          <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-charcoal-800">
                            <span>Nacionalidad *</span>
                            {comp.reniecLocked && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-olive-700">
                                <Lock className="h-3 w-3" /> RENIEC
                              </span>
                            )}
                          </label>
                          <input
                            type="text"
                            value={comp.nationality}
                            readOnly={Boolean(comp.reniecLocked)}
                            onChange={(e) => {
                              if (comp.reniecLocked) return;
                              setCompanions((prev) =>
                                prev.map((c, i) =>
                                  i === idx ? { ...c, nationality: e.target.value } : c
                                )
                              );
                            }}
                            required
                            className={`w-full rounded-lg border px-3 py-2 text-sm ${
                              comp.reniecLocked
                                ? 'cursor-not-allowed border-olive-600/30 bg-sand-100 text-charcoal-800'
                                : 'border-sand-300 bg-white'
                            }`}
                          />
                        </div>
                      </div>

                      {companionLookupMsg[idx] && (
                        <p className="mt-2 text-xs font-medium text-charcoal-800">
                          {companionLookupMsg[idx]}
                        </p>
                      )}

                      {compAge && (
                        <p
                          className={`mt-2 text-xs font-semibold ${
                            compAge.valid ? 'text-olive-700' : 'text-red-700'
                          }`}
                        >
                          {compAge.valid
                            ? `✓ Huésped ${idx + 2} verificado mayor de edad (${compAge.age} años)`
                            : `✕ ${compAge.error}`}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* PASO 3: Servicios Adicionales (Add-ons — siempre 18% IGV, sin mascotas) */}
          <section className="rounded-2xl border border-sand-200 bg-white p-6 shadow-sm">
            <h2 className="font-serif text-xl font-bold text-charcoal-900">
              3. Servicios Adicionales Opcionales
            </h2>
            <p className="mt-1 text-xs text-charcoal-700">
              <strong>Nota tributaria SUNAT:</strong> Los servicios adicionales NO están comprendidos en la exoneración del D.L. N.° 919; siempre llevan <strong>18% de IGV</strong> desglosado por separado, incluso cuando el hospedaje tenga 0% de IGV. No contamos con servicio de mascotas.
            </p>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 p-4 transition-colors ${
                  addonAirportTransfer
                    ? 'border-terracotta-600 bg-terracotta-50/50'
                    : 'border-sand-200 bg-sand-50/40 hover:border-sand-300'
                }`}
              >
                <input
                  type="checkbox"
                  checked={addonAirportTransfer}
                  onChange={(e) => setAddonAirportTransfer(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-terracotta-600"
                />
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-sm font-bold text-charcoal-900">
                      <Car className="h-4 w-4 text-terracotta-600" />
                      Traslado al aeropuerto
                    </span>
                    <PriceDisplay
                      amountPen={ADDON_CATALOG.airportTransfer.pricePen}
                      className="text-sm font-bold text-charcoal-900"
                      align="right"
                    />
                  </div>
                  <p className="mt-1 text-xs text-charcoal-700">
                    {ADDON_CATALOG.airportTransfer.description}
                  </p>
                </div>
              </label>

              <label
                className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 p-4 transition-colors ${
                  addonLateCheckout
                    ? 'border-terracotta-600 bg-terracotta-50/50'
                    : 'border-sand-200 bg-sand-50/40 hover:border-sand-300'
                }`}
              >
                <input
                  type="checkbox"
                  checked={addonLateCheckout}
                  onChange={(e) => setAddonLateCheckout(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-terracotta-600"
                />
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-sm font-bold text-charcoal-900">
                      <Clock className="h-4 w-4 text-olive-600" />
                      Late Check-out
                    </span>
                    <PriceDisplay
                      amountPen={ADDON_CATALOG.lateCheckout.pricePen}
                      className="text-sm font-bold text-charcoal-900"
                      align="right"
                    />
                  </div>
                  <p className="mt-1 text-xs text-charcoal-700">
                    {ADDON_CATALOG.lateCheckout.description}
                  </p>
                </div>
              </label>
            </div>
          </section>

          {/* PASO 4: Método de Pago (Flow Pasarela Real como método principal) */}
          <section className="rounded-2xl border border-sand-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-serif text-xl font-bold text-charcoal-900">
                4. Método de Pago
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-olive-50 px-2.5 py-0.5 text-[11px] font-bold text-olive-700 ring-1 ring-olive-600/30">
                <ShieldCheck className="h-3.5 w-3.5" />
                Pasarela Flow Activa (S/ 1.00 referencial)
              </span>
            </div>

            <div className="mt-4 flex flex-wrap gap-2 border-b border-sand-200 pb-3">
              <button
                type="button"
                onClick={() => setPaymentMethod('FLOW')}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
                  paymentMethod === 'FLOW'
                    ? 'bg-terracotta-600 text-white shadow-sm'
                    : 'border border-sand-300 bg-sand-50 text-charcoal-700 hover:bg-sand-100'
                }`}
              >
                <ShieldCheck className="h-4 w-4" />
                Flow — Pasarela Real (Principal)
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod('CARD')}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
                  paymentMethod === 'CARD'
                    ? 'bg-charcoal-900 text-white'
                    : 'border border-sand-300 bg-sand-50 text-charcoal-700 hover:bg-sand-100'
                }`}
              >
                <CreditCard className="h-4 w-4" />
                Tarjeta (Demo)
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod('YAPE_PLIN')}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
                  paymentMethod === 'YAPE_PLIN'
                    ? 'bg-purple-700 text-white'
                    : 'border border-sand-300 bg-sand-50 text-charcoal-700 hover:bg-sand-100'
                }`}
              >
                <QrCode className="h-4 w-4" />
                Yape / Plin (Demo)
              </button>
            </div>

            {paymentMethod === 'FLOW' ? (
              <div className="mt-4 space-y-3 rounded-xl border border-terracotta-200 bg-terracotta-50/40 p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-bold text-charcoal-900">
                      Pago en línea seguro con Flow Perú (Garantía referencial de S/ 1.00)
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-charcoal-700">
                      Al continuar, serás redirigido a la pasarela oficial de <strong>Flow</strong> para realizar un{' '}
                      <strong>pago referencial de S/ 1.00 (PEN)</strong> que valida y confirma tu reserva en tiempo real.
                      El saldo restante de tu estadía quedará detallado en tu comprobante para abonar al llegar a Recepción.
                    </p>
                  </div>
                  <div className="shrink-0 rounded-xl border border-terracotta-300 bg-white px-4 py-2.5 text-center shadow-xs">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-charcoal-700">
                      Cargo hoy en Flow
                    </span>
                    <span className="font-serif text-2xl font-extrabold text-terracotta-600">
                      S/ 1.00
                    </span>
                    <span className="block text-[10px] text-charcoal-700">PEN referencial</span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-terracotta-200/70 pt-3 text-[11px] text-charcoal-700">
                  <span>
                    • Saldo restante a abonar en Recepción:{' '}
                    <strong className="text-charcoal-900">
                      {formatPen(Math.max(0, pricing.totalAmountPen - 1))}
                    </strong>
                  </span>
                  <span>
                    • Importante: ingresa un <strong>correo electrónico real</strong> (Flow valida el dominio).
                  </span>
                </div>
              </div>
            ) : paymentMethod === 'CARD' ? (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-charcoal-800">
                    Número de Tarjeta (Visa / Mastercard / Amex) *
                  </label>
                  <input
                    type="text"
                    value={cardNumber}
                    onChange={(e) => setCardNumber(e.target.value)}
                    required
                    className="w-full rounded-lg border border-sand-300 bg-white px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-charcoal-800">
                    Nombre en la tarjeta (opcional si coincide con el titular)
                  </label>
                  <input
                    type="text"
                    value={cardHolder}
                    onChange={(e) => setCardHolder(e.target.value)}
                    placeholder={
                      holderFirstName || holderLastName
                        ? `${holderFirstName} ${holderLastName}`.trim()
                        : 'Como figura en el plástico'
                    }
                    className="w-full rounded-lg border border-sand-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-charcoal-800">
                    Vencimiento (MM/AA) *
                  </label>
                  <input
                    type="text"
                    maxLength={5}
                    value={cardExpiry}
                    onChange={(e) => setCardExpiry(e.target.value)}
                    placeholder="08/29"
                    required
                    className="w-full rounded-lg border border-sand-300 bg-white px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-charcoal-800">
                    CVV *
                  </label>
                  <input
                    type="password"
                    maxLength={4}
                    value={cardCvv}
                    onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, ''))}
                    required
                    className="w-full rounded-lg border border-sand-300 bg-white px-3 py-2 text-sm font-mono"
                  />
                </div>
              </div>
            ) : (
              <div className="mt-4 grid gap-5 sm:grid-cols-2 sm:items-center">
                <div className="flex flex-col items-center rounded-xl border border-purple-200 bg-purple-50/70 p-4 text-center">
                  <div className="flex h-28 w-28 items-center justify-center rounded-xl border-2 border-dashed border-purple-400 bg-white">
                    <QrCode className="h-16 w-16 text-purple-700" />
                  </div>
                  <p className="mt-2 text-xs font-bold text-purple-900">
                    Tierra Viva Hoteles Perú S.A.C.
                  </p>
                  <p className="text-[11px] text-purple-800">
                    Monto a transferir: <strong>{formatPen(pricing.totalAmountPen)}</strong>
                  </p>
                </div>
                <div className="space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-charcoal-800">
                      Número celular Yape / Plin (9 dígitos) *
                    </label>
                    <input
                      type="text"
                      maxLength={9}
                      value={walletPhone}
                      onChange={(e) => setWalletPhone(e.target.value.replace(/\D/g, ''))}
                      required
                      className="w-full rounded-lg border border-sand-300 bg-white px-3 py-2 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-charcoal-800">
                      Código de aprobación (6 dígitos) *
                    </label>
                    <input
                      type="text"
                      maxLength={6}
                      value={walletCode}
                      onChange={(e) => setWalletCode(e.target.value.replace(/\D/g, ''))}
                      required
                      className="w-full rounded-lg border border-sand-300 bg-white px-3 py-2 text-sm font-mono"
                    />
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* PASO 5: Consentimiento Legal Obligatorio (Inicia DESMARCADO) */}
          <section className="rounded-2xl border border-sand-200 bg-white p-6 shadow-sm">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={acceptedTermsAndPrivacy}
                onChange={(e) => setAcceptedTermsAndPrivacy(e.target.checked)}
                className="mt-1 h-4 w-4 shrink-0 rounded accent-terracotta-600"
              />
              <span className="text-xs leading-relaxed text-charcoal-800">
                <strong>Declaración obligatoria:</strong> He leído y acepto los{' '}
                <strong>Términos y Condiciones de Reserva</strong>, incluyendo expresamente la{' '}
                <strong>Política de Hotel Exclusivo para Adultos (+18) y No Admisión de Mascotas</strong>{' '}
                (declarando bajo responsabilidad que todos los huéspedes son mayores de 18 años), y autorizo el tratamiento de mis datos personales conforme a la{' '}
                <strong>Política de Protección de Datos Personales (Ley N.° 29733)</strong> y el registro de huéspedes (D.S. N.° 001-2015-MINCETUR).
              </span>
            </label>

            {anyMinorDetected && (
              <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-300 bg-red-50 p-3.5 text-xs font-semibold text-red-800">
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                <span>
                  BLOQUEO ACTIVO (+18 / Ley N.° 30802): Se ha detectado al menos un huésped menor de 18 años. Tierra Viva Hoteles no admite menores de edad bajo ninguna circunstancia.
                </span>
              </div>
            )}

            {duplicateDocError && (
              <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs font-semibold text-amber-900">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                <span>{duplicateDocError}</span>
              </div>
            )}

            {guestOverlapError && (
              <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-400 bg-red-50 p-3.5 text-xs font-semibold text-red-800">
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                <span>{guestOverlapError}</span>
              </div>
            )}

            {submitError && (
              <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-300 bg-red-50 p-3.5 text-xs font-semibold text-red-800">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                <span>{submitError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || redirectingToFlow || anyMinorDetected || Boolean(guestOverlapError)}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-terracotta-600 px-6 py-3.5 text-base font-bold text-white shadow-sm transition-colors hover:bg-terracotta-700 disabled:cursor-not-allowed disabled:bg-sand-300 disabled:text-charcoal-700"
            >
              {redirectingToFlow ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  Redirigiendo a la pasarela segura Flow...
                </>
              ) : submitting ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  {paymentMethod === 'FLOW'
                    ? 'Validando reserva y generando orden en Flow...'
                    : 'Validando y confirmando reserva...'}
                </>
              ) : paymentMethod === 'FLOW' ? (
                <>
                  <ExternalLink className="h-5 w-5" />
                  Ir a Pagar S/ 1.00 con Flow y Confirmar
                </>
              ) : (
                <>
                  <BadgeCheck className="h-5 w-5" />
                  Confirmar Reserva y Emitir Comprobante
                </>
              )}
            </button>
          </section>
        </form>

        {/* RESUMEN LATERAL FIJO */}
        <aside className="lg:col-span-4">
          <div className="sticky top-28 space-y-4 rounded-2xl border border-sand-200 bg-white p-5 shadow-md">
            <div className="flex gap-3">
              <img
                src={room.imageUrl}
                alt={room.name}
                className="h-20 w-20 shrink-0 rounded-xl object-cover"
              />
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-terracotta-600">
                  {room.location.name}
                </span>
                <h3 className="font-serif text-base font-bold text-charcoal-900">
                  {room.name}
                </h3>
                <p className="mt-0.5 text-xs text-charcoal-700">
                  Hab. #{room.roomNumber} • Máx. {room.maxCapacity} adultos (+18)
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-xl bg-sand-50 p-3 text-xs">
              <div>
                <span className="block text-[10px] uppercase text-charcoal-700/75">Check-in</span>
                <strong className="text-charcoal-900">{formatDatePE(checkIn)}</strong>
              </div>
              <div>
                <span className="block text-[10px] uppercase text-charcoal-700/75">Check-out</span>
                <strong className="text-charcoal-900">{formatDatePE(checkOut)}</strong>
              </div>
              <div className="col-span-2 border-t border-sand-200 pt-2">
                <span className="flex items-center gap-1.5 font-medium text-charcoal-800">
                  <UserCheck className="h-3.5 w-3.5 text-olive-600" />
                  {nights} {nights === 1 ? 'noche' : 'noches'} • {adultsCount}{' '}
                  {adultsCount === 1 ? 'adulto (+18)' : 'adultos (+18)'}
                </span>
              </div>
            </div>

            {/* Cupón promocional */}
            <div className="border-t border-sand-200 pt-4">
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-charcoal-800">
                <Tag className="h-3.5 w-3.5 text-terracotta-600" />
                Código promocional
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                  placeholder="BIENVENIDO10"
                  className="flex-1 rounded-lg border border-sand-300 bg-sand-50 px-3 py-2 text-xs font-mono uppercase focus:border-terracotta-500 focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleApplyPromo}
                  className="rounded-lg bg-charcoal-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-charcoal-800"
                >
                  Aplicar
                </button>
              </div>
              {promoMessage && (
                <p
                  className={`mt-1.5 text-xs font-medium ${
                    promoMessage.type === 'ok' ? 'text-olive-700' : 'text-red-700'
                  }`}
                >
                  {promoMessage.text}
                </p>
              )}
              {!appliedPromo && (
                <p className="mt-1 text-[11px] text-charcoal-700/75">
                  Tip: Usa <strong>BIENVENIDO10</strong> para 10% dcto. en hospedaje.
                </p>
              )}
            </div>

            {/* Desglose exacto de impuestos */}
            <div className="space-y-2 border-t border-sand-200 pt-4 text-xs">
              <div className="flex items-start justify-between">
                <span className="text-charcoal-700">
                  Hospedaje ({nights} {nights === 1 ? 'noche' : 'noches'})
                </span>
                <PriceDisplay amountPen={pricing.lodgingGrossPen} align="right" />
              </div>

              {pricing.discountAmountPen > 0 && (
                <div className="flex items-start justify-between text-olive-700">
                  <span>Descuento ({pricing.promoCode})</span>
                  <span className="font-semibold">
                    - <PriceDisplay amountPen={pricing.discountAmountPen} className="font-semibold text-olive-700" align="right" />
                  </span>
                </div>
              )}

              <div className="flex items-start justify-between">
                <span className="text-charcoal-700">
                  IGV Hospedaje{' '}
                  {pricing.igvExempt ? (
                    <span className="font-semibold text-olive-700">(0% D.L. 919)</span>
                  ) : (
                    '(18%)'
                  )}
                </span>
                <PriceDisplay
                  amountPen={pricing.lodgingIgvPen}
                  className={pricing.igvExempt ? 'font-semibold text-olive-700' : 'font-medium text-charcoal-800'}
                  align="right"
                />
              </div>

              {pricing.addonsSubtotalPen > 0 && (
                <>
                  <div className="flex items-start justify-between border-t border-dashed border-sand-200 pt-2">
                    <span className="text-charcoal-700">Servicios adicionales (base)</span>
                    <PriceDisplay amountPen={pricing.addonsSubtotalPen} align="right" />
                  </div>
                  <div className="flex items-start justify-between">
                    <span className="text-charcoal-700">
                      IGV Adicionales <span className="font-semibold text-terracotta-700">(18% obligatorio)</span>
                    </span>
                    <PriceDisplay amountPen={pricing.addonsIgvPen} align="right" />
                  </div>
                </>
              )}

              <div className="border-t border-sand-200 pt-2">
                <div className="flex items-start justify-between text-charcoal-800">
                  <span>Subtotal general</span>
                  <PriceDisplay amountPen={pricing.totalSubtotalPen} align="right" />
                </div>
                <div className="mt-1 flex items-start justify-between text-charcoal-800">
                  <span>IGV total</span>
                  <PriceDisplay amountPen={pricing.totalIgvPen} align="right" />
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between rounded-xl bg-charcoal-900 px-4 py-3 text-white">
                <span className="text-sm font-bold">Total Final</span>
                <PriceDisplay
                  amountPen={pricing.totalAmountPen}
                  className="text-lg font-bold text-white"
                  subClassName="text-[11px] text-sand-300"
                  align="right"
                />
              </div>

              {paymentMethod === 'FLOW' && (
                <div className="space-y-1 rounded-xl border border-terracotta-200 bg-terracotta-50/60 p-3 text-[11px]">
                  <div className="flex items-center justify-between font-bold text-terracotta-800">
                    <span>Pago hoy en línea (Flow referencial)</span>
                    <span>S/ 1.00</span>
                  </div>
                  <div className="flex items-center justify-between text-charcoal-700">
                    <span>Saldo restante en Recepción</span>
                    <span className="font-semibold">
                      {formatPen(Math.max(0, pricing.totalAmountPen - 1))}
                    </span>
                  </div>
                </div>
              )}

              {pricing.igvExempt && (
                <div className="flex items-start gap-2 rounded-lg bg-amber-50 p-2.5 text-[11px] text-amber-900">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <span>
                    Exoneración provisional sujeta a presentación física de Pasaporte + TAM (≤ 60 días) en Recepción.
                  </span>
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[50vh] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-terracotta-600" />
        </div>
      }
    >
      <CheckoutContent />
    </Suspense>
  );
}
