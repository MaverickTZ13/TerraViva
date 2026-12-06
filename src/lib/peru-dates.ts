/**
 * Utilidades de fecha y hora estrictamente en zona horaria America/Lima (UTC-5, sin horario de verano).
 * Todas las fechas de negocio se manejan en formato YYYY-MM-DD para evitar desfases UTC.
 */

export const PERU_TIMEZONE = 'America/Lima';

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
