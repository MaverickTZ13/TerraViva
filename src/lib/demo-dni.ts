import { getAlmostEighteenBirthDate, getTodayLima, calculateAgeExact } from './peru-dates';

export interface DemoDniRecord {
  dni: string;
  firstName: string;
  lastName: string;
  birthDate: string;
  nationality: string;
  label: string;
  isAdult: boolean;
}

/**
 * 3 DNIs simulados para pruebas en vivo del bloqueo +18 (Ley N.° 30802 / ESNNA):
 * - 2 mayores de edad
 * - 1 menor de 17 años y 364 días (bloqueo estricto en frontend y backend)
 */
export function getDemoDniList(): DemoDniRecord[] {
  const today = getTodayLima();
  const minorBirthDate = getAlmostEighteenBirthDate(today);

  const records: DemoDniRecord[] = [
    {
      dni: '45821930',
      firstName: 'Carlos Alberto',
      lastName: 'Mendoza Ríos',
      birthDate: '1991-05-14',
      nationality: 'Perú',
      label: 'Adulto (Mayor de edad)',
      isAdult: true,
    },
    {
      dni: '71234568',
      firstName: 'Lucía Fernanda',
      lastName: 'Paredes Salazar',
      birthDate: '1995-11-03',
      nationality: 'Perú',
      label: 'Adulto (Mayor de edad)',
      isAdult: true,
    },
    {
      dni: '78901234',
      firstName: 'Mateo Sebastián',
      lastName: 'Quispe Vargas',
      birthDate: minorBirthDate,
      nationality: 'Perú',
      label: 'Menor de edad (17 años y 364 días - Prueba de bloqueo)',
      isAdult: calculateAgeExact(minorBirthDate, today) >= 18,
    },
  ];

  return records;
}

export function lookupDemoDni(dni: string): DemoDniRecord | null {
  const clean = dni.trim();
  return getDemoDniList().find((r) => r.dni === clean) ?? null;
}
