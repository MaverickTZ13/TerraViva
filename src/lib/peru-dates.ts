/**
 * Utilidades de fecha y hora estrictamente en zona horaria America/Lima (UTC-5, sin horario de verano).
 * Todas las fechas de negocio se manejan en formato YYYY-MM-DD para evitar desfases UTC.
 */

export const PERU_TIMEZONE = 'America/Lima';

/** Hora oficial de ingreso hotelero en Tierra Viva Hoteles (15:00 h hora Lima) */
export const CHECK_IN_HOUR_LIMA = 15;
/** Hora estándar de salida hotelera (12:00 h hora Lima; Late Check-out 16:00 h) */
export const CHECK_OUT_HOUR_LIMA = 12;

export interface LimaNowParts {
  dateStr: string;
  hour: number;
  minute: number;
  timeStr: string;
}

/**
 * Devuelve fecha (YYYY-MM-DD), hora (0-23) y minuto (0-59) actuales estrictamente en America/Lima.
 */
export function getLimaNowParts(date: Date = new Date()): LimaNowParts {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: PERU_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);

  const get = (type: string) => parts.find((p) => p.type === type)?.value || '00';
  const year = get('year');
  const month = get('month');
  const day = get('day');
  const hourNum = Number(get('hour')) % 24;
  const minuteNum = Number(get('minute'));

  const hourStr = String(hourNum).padStart(2, '0');
  const minuteStr = String(minuteNum).padStart(2, '0');

  return {
    dateStr: `${year}-${month}-${day}`,
    hour: hourNum,
    minute: minuteNum,
    timeStr: `${hourStr}:${minuteStr}`,
  };
}

export interface CheckInWindowResult {
  allowed: boolean;
  code: 'OK' | 'TOO_EARLY_DATE' | 'TOO_EARLY_TIME' | 'EXPIRED';
  reason?: string;
}

/**
 * Evalúa si una reserva se encuentra dentro de la ventana válida de fecha y hora de Check-in
 * en zona horaria America/Lima:
 * - Antes de la fecha de check-in -> BLOQUEADO
 * - El mismo día antes de las 15:00 h -> BLOQUEADO
 * - A partir del día de check-out (inclusive) -> BLOQUEADO (vencida / No-Show)
 */
export function evaluateCheckInWindow(
  checkIn: string,
  checkOut: string,
  now: LimaNowParts = getLimaNowParts()
): CheckInWindowResult {
  if (now.dateStr < checkIn) {
    return {
      allowed: false,
      code: 'TOO_EARLY_DATE',
      reason: `Check-in bloqueado por fecha: el ingreso está programado para el ${formatDatePE(checkIn)} a partir de las ${String(CHECK_IN_HOUR_LIMA).padStart(2, '0')}:00 h (hoy es ${formatDatePE(now.dateStr)}, hora Lima).`,
    };
  }

  if (now.dateStr >= checkOut) {
    return {
      allowed: false,
      code: 'EXPIRED',
      reason: `Reserva vencida (No-Show): la fecha de salida era el ${formatDatePE(checkOut)}. No procede Check-in; debe cancelar la reserva.`,
    };
  }

  if (now.dateStr === checkIn && now.hour < CHECK_IN_HOUR_LIMA) {
    return {
      allowed: false,
      code: 'TOO_EARLY_TIME',
      reason: `Check-in bloqueado por horario: el ingreso se habilita hoy a partir de las ${String(CHECK_IN_HOUR_LIMA).padStart(2, '0')}:00 h (hora actual en Lima: ${now.timeStr} h).`,
    };
  }

  return { allowed: true, code: 'OK' };
}

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(dateStr: string): boolean {
  if (!dateStr || !DATE_REGEX.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Devuelve la fecha actual en formato YYYY-MM-DD en zona horaria America/Lima.
 */
export function getTodayLima(): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: PERU_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(new Date());
}

/**
 * Devuelve la fecha y hora formateada legible en America/Lima.
 */
export function formatDateTimeLima(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat('es-PE', {
    timeZone: PERU_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

/**
 * Formatea YYYY-MM-DD a DD/MM/YYYY legible en español (Perú).
 */
export function formatDatePE(dateStr: string): string {
  if (!isValidIsoDate(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}

/**
 * Suma o resta días calendario exactos a un YYYY-MM-DD.
 */
export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

/**
 * Diferencia exacta en días calendario entre start y end (end - start).
 */
export function daysBetween(startStr: string, endStr: string): number {
  const [sy, sm, sd] = startStr.split('-').map(Number);
  const [ey, em, ed] = endStr.split('-').map(Number);
  const startUtc = Date.UTC(sy, sm - 1, sd);
  const endUtc = Date.UTC(ey, em - 1, ed);
  return Math.round((endUtc - startUtc) / (1000 * 60 * 60 * 24));
}

/**
 * Calcula la edad exacta en años cumplidos por año, mes y día en una fecha de referencia (por defecto hoy en America/Lima).
 * Ejemplo: si hoy es 2026-12-06 y nació el 2008-12-07 -> retorna 17 (17 años y 364 días -> BLOQUEADO).
 */
export function calculateAgeExact(
  birthDateStr: string,
  referenceDateStr: string = getTodayLima()
): number {
  if (!isValidIsoDate(birthDateStr) || !isValidIsoDate(referenceDateStr)) {
    return -1;
  }
  const [by, bm, bd] = birthDateStr.split('-').map(Number);
  const [ry, rm, rd] = referenceDateStr.split('-').map(Number);

  let age = ry - by;
  if (rm < bm || (rm === bm && rd < bd)) {
    age -= 1;
  }
  return age;
}

/**
 * Suma días hábiles (lunes a viernes) para el plazo legal de 15 días hábiles improrrogables (Ley N.° 31435).
 */
export function addBusinessDays(startStr: string, businessDays: number): string {
  let current = startStr;
  let added = 0;
  while (added < businessDays) {
    current = addDays(current, 1);
    const [y, m, d] = current.split('-').map(Number);
    const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    if (dow !== 0 && dow !== 6) {
      added += 1;
    }
  }
  return current;
}

/**
 * Devuelve una fecha de nacimiento que representa exactamente 17 años y 364 días en la fecha actual de Lima.
 * Garantiza pruebas exactas de límite +18 en cualquier fecha calendario.
 */
export function getAlmostEighteenBirthDate(referenceDateStr: string = getTodayLima()): string {
  const [ry, rm, rd] = referenceDateStr.split('-').map(Number);
  const exactly18 = `${ry - 18}-${String(rm).padStart(2, '0')}-${String(rd).padStart(2, '0')}`;
  // +1 día después de hace 18 años => cumple 18 mañana (17 años y 364 días)
  return addDays(exactly18, 1);
}
