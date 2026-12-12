import {
  calculateAgeExact,
  daysBetween,
  getTodayLima,
  isValidIsoDate,
} from './peru-dates';

export type TaxStatus = 'RESIDENT' | 'FOREIGN_TOURIST';
export type VoucherType = 'BOLETA' | 'FACTURA' | 'FACTURA_EXPORTACION';
export type BoletaMode = 'SIMPLE' | 'CON_DOCUMENTO';
export type DocType = 'DNI' | 'CE' | 'PASSPORT';

/**
 * Monto umbral SUNAT (R.S. N.° 007-99/SUNAT Art. 8° num. 3.10):
 * - Boleta <= S/ 700.00: puede ser Simple (Clientes Varios) o con DNI/CE/Pasaporte.
 * - Boleta > S/ 700.00: OBLIGATORIO identificar al adquirente con documento de identidad.
 */
export const SUNAT_BOLETA_ID_THRESHOLD_PEN = 700;

export interface GuestInput {
  firstName: string;
  lastName: string;
  docType: DocType;
  docNumber: string;
  nationality: string;
  birthDate: string;
}

export interface TaxEvaluationResult {
  valid: boolean;
  error?: string;
  igvExempt: boolean;
  taxExemptionStatus:
    | 'NOT_APPLICABLE'
    | 'PROVISIONAL_PENDING_TAM'
    | 'EXCEEDED_60_DAYS';
  daysInPeru: number | null;
  voucherType: VoucherType;
  boletaMode?: BoletaMode;
  warningMessage?: string;
}

export function validateDni(dni: string): boolean {
  return /^\d{8}$/.test(dni.trim());
}

export function validateCe(ce: string): boolean {
  return /^[A-Za-z0-9]{9,12}$/.test(ce.trim());
}

export function validatePassport(passport: string): boolean {
  return /^[A-Za-z0-9-]{6,15}$/.test(passport.trim());
}

export const TAM_CODE_MIN_LENGTH = 6;
export const TAM_CODE_MAX_LENGTH = 16;

export function validateRuc(ruc: string): boolean {
  return /^(10|20)\d{9}$/.test(ruc.trim());
}

/**
 * Sanitiza la entrada de Código TAM en tiempo real:
 * solo mayúsculas A-Z, dígitos 0-9 y guiones, sin guiones dobles, máximo 16 caracteres.
 */
export function sanitizeTamCodeInput(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .replace(/-{2,}/g, '-')
    .slice(0, TAM_CODE_MAX_LENGTH);
}

/**
 * Valida estrictamente el Código TAM (Tarjeta Andina de Migración — Migraciones Perú):
 * - Entre 6 y 16 caracteres (nunca infinito).
 * - Solo letras mayúsculas A-Z, números 0-9 y guiones simples (sin guión al inicio o final).
 * - Debe incluir al menos un número y no ser un solo carácter repetido (ej. 000000).
 * Ejemplos válidos: TAM-2026-98421, 202604819203, TAM-44109.
 */
export function validateTamCode(rawTam: string): string | null {
  const clean = (rawTam || '').trim().toUpperCase();
  if (!clean) {
    return 'Debe ingresar un Código TAM (Tarjeta Andina de Migración) válido.';
  }
  if (clean.length < TAM_CODE_MIN_LENGTH || clean.length > TAM_CODE_MAX_LENGTH) {
    return `El Código TAM debe tener entre ${TAM_CODE_MIN_LENGTH} y ${TAM_CODE_MAX_LENGTH} caracteres (ingresó ${clean.length}).`;
  }
  if (!/^[A-Z0-9]+(?:-[A-Z0-9]+)*$/.test(clean)) {
    return 'El Código TAM solo permite letras (A-Z), números (0-9) y guiones intermedios (ej. TAM-2026-98421 o 202604819203).';
  }
  if (!/\d/.test(clean)) {
    return 'El Código TAM debe contener al menos un dígito numérico (ej. TAM-2026-98421).';
  }
  const withoutHyphens = clean.replace(/-/g, '');
  if (/^(.)\1+$/.test(withoutHyphens)) {
    return 'El Código TAM ingresado no es válido (no puede repetir el mismo carácter).';
  }
  return null;
}

export function validateDocumentByType(docType: string, docNumber: string): string | null {
  const clean = (docNumber || '').trim();
  if (!clean) return 'El número de documento es obligatorio.';
  if (docType === 'DNI') {
    if (!validateDni(clean)) {
      return 'El DNI debe contener exactamente 8 dígitos numéricos.';
    }
    return null;
  }
  if (docType === 'CE') {
    if (!validateCe(clean)) {
      return 'El Carné de Extranjería debe tener entre 9 y 12 caracteres alfanuméricos.';
    }
    return null;
  }
  if (docType === 'PASSPORT') {
    if (!validatePassport(clean)) {
      return 'El número de Pasaporte debe tener entre 6 y 15 caracteres alfanuméricos.';
    }
    return null;
  }
  return 'Tipo de documento no válido.';
}

/**
 * Valida estrictamente fechas de reserva en zona horaria America/Lima.
 */
export function validateStayDates(
  checkIn: string,
  checkOut: string,
  todayLima: string = getTodayLima()
): { valid: boolean; nights: number; error?: string } {
  if (!isValidIsoDate(checkIn) || !isValidIsoDate(checkOut)) {
    return { valid: false, nights: 0, error: 'Las fechas de Check-in y Check-out deben tener un formato válido (YYYY-MM-DD).' };
  }
  if (checkIn < todayLima) {
    return {
      valid: false,
      nights: 0,
      error: `La fecha de Check-in (${checkIn}) no puede ser anterior a hoy (${todayLima}, hora de Lima).`,
    };
  }
  const nights = daysBetween(checkIn, checkOut);
  if (nights <= 0) {
    return {
      valid: false,
      nights: 0,
      error: 'La fecha de Check-out debe ser posterior a la fecha de Check-in (mínimo 1 noche).',
    };
  }
  if (nights > 90) {
    return {
      valid: false,
      nights: 0,
      error: 'La estadía máxima por reserva web es de 90 noches.',
    };
  }
  return { valid: true, nights };
}

/**
 * Validación estricta de mayoría de edad (+18) para el titular o cualquier acompañante (Ley N.° 30802 / ESNNA).
 */
export function validateAdultBirthDate(
  birthDate: string,
  personLabel: string,
  todayLima: string = getTodayLima()
): { valid: boolean; age: number; error?: string } {
  if (!isValidIsoDate(birthDate)) {
    return {
      valid: false,
      age: -1,
      error: `La fecha de nacimiento de ${personLabel} es obligatoria y debe ser válida.`,
    };
  }
  if (birthDate > todayLima) {
    return {
      valid: false,
      age: -1,
      error: `La fecha de nacimiento de ${personLabel} no puede ser una fecha futura.`,
    };
  }
  const age = calculateAgeExact(birthDate, todayLima);
  if (age < 18) {
    return {
      valid: false,
      age,
      error: `Reserva bloqueada por política Solo Adultos (+18) y normativa ESNNA (Ley N.° 30802): ${personLabel} tiene ${age} años. Todos los huéspedes deben tener 18 años cumplidos.`,
    };
  }
  if (age > 120) {
    return {
      valid: false,
      age,
      error: `La fecha de nacimiento de ${personLabel} no es válida.`,
    };
  }
  return { valid: true, age };
}

/**
 * Evalúa la condición tributaria y migratoria según D.L. N.° 919 / SUNAT.
 */
export function evaluateTaxRegime(params: {
  taxStatus: TaxStatus;
  requestedVoucherType?: string;
  requestedBoletaMode?: string;
  totalAmountPen?: number;
  ruc?: string;
  businessName?: string;
  fiscalAddress?: string;
  nationality?: string;
  docType?: string;
  docNumber?: string;
  notEnteredPeruYet?: boolean;
  peruEntryDate?: string;
  tamCode?: string;
  checkIn: string;
  checkOut: string;
  todayLima?: string;
}): TaxEvaluationResult {
  const today = params.todayLima ?? getTodayLima();
  const nights = daysBetween(params.checkIn, params.checkOut);

  if (params.taxStatus === 'RESIDENT') {
    const voucher: VoucherType = params.requestedVoucherType === 'FACTURA' ? 'FACTURA' : 'BOLETA';
    const docType = params.docType ?? 'DNI';
    if (docType !== 'DNI' && docType !== 'CE' && docType !== 'PASSPORT') {
      return {
        valid: false,
        error: 'Debe seleccionar un tipo de documento válido: DNI, Carné de Extranjería (CE) o Pasaporte.',
        igvExempt: false,
        taxExemptionStatus: 'NOT_APPLICABLE',
        daysInPeru: null,
        voucherType: voucher,
        boletaMode: 'CON_DOCUMENTO',
      };
    }

    const totalPen = typeof params.totalAmountPen === 'number' ? params.totalAmountPen : 0;
    const isSimpleRequested = voucher === 'BOLETA' && params.requestedBoletaMode === 'SIMPLE';
    const cleanDoc = (params.docNumber ?? '').trim();

    if (voucher === 'BOLETA') {
      if (isSimpleRequested && totalPen > SUNAT_BOLETA_ID_THRESHOLD_PEN) {
        return {
          valid: false,
          error: `El monto total (S/ ${totalPen.toFixed(2)}) supera los S/ ${SUNAT_BOLETA_ID_THRESHOLD_PEN.toFixed(2)}. Conforme a SUNAT (R.S. N.° 007-99/SUNAT), es obligatorio emitir la Boleta de Venta con DNI, Carné de Extranjería o Pasaporte.`,
          igvExempt: false,
          taxExemptionStatus: 'NOT_APPLICABLE',
          daysInPeru: null,
          voucherType: 'BOLETA',
          boletaMode: 'CON_DOCUMENTO',
        };
      }

      if (isSimpleRequested) {
        // Boleta Simple (<= S/ 700): documento opcional en el comprobante; si lo ingresó, validar formato
        if (cleanDoc) {
          const docErr = validateDocumentByType(docType, cleanDoc);
          if (docErr) {
            return {
              valid: false,
              error: docErr,
              igvExempt: false,
              taxExemptionStatus: 'NOT_APPLICABLE',
              daysInPeru: null,
              voucherType: 'BOLETA',
              boletaMode: 'SIMPLE',
            };
          }
        }
        return {
          valid: true,
          igvExempt: false,
          taxExemptionStatus: 'NOT_APPLICABLE',
          daysInPeru: null,
          voucherType: 'BOLETA',
          boletaMode: 'SIMPLE',
        };
      }

      // Boleta con Documento (elegida por el usuario u obligatoria > S/ 700)
      const docErr = validateDocumentByType(docType, cleanDoc);
      if (docErr) {
        return {
          valid: false,
          error:
            totalPen > SUNAT_BOLETA_ID_THRESHOLD_PEN
              ? `Monto supera S/ ${SUNAT_BOLETA_ID_THRESHOLD_PEN.toFixed(2)} (SUNAT): ${docErr}`
              : docErr,
          igvExempt: false,
          taxExemptionStatus: 'NOT_APPLICABLE',
          daysInPeru: null,
          voucherType: 'BOLETA',
          boletaMode: 'CON_DOCUMENTO',
        };
      }

      return {
        valid: true,
        igvExempt: false,
        taxExemptionStatus: 'NOT_APPLICABLE',
        daysInPeru: null,
        voucherType: 'BOLETA',
        boletaMode: 'CON_DOCUMENTO',
      };
    }

    // FACTURA
    const docErr = validateDocumentByType(docType, cleanDoc);
    if (docErr) {
      return {
        valid: false,
        error: docErr,
        igvExempt: false,
        taxExemptionStatus: 'NOT_APPLICABLE',
        daysInPeru: null,
        voucherType: 'FACTURA',
        boletaMode: 'CON_DOCUMENTO',
      };
    }

    if (!validateRuc(params.ruc ?? '')) {
      return {
        valid: false,
        error: 'Para emitir Factura, el RUC debe tener exactamente 11 dígitos numéricos y empezar con 10 o 20.',
        igvExempt: false,
        taxExemptionStatus: 'NOT_APPLICABLE',
        daysInPeru: null,
        voucherType: 'FACTURA',
        boletaMode: 'CON_DOCUMENTO',
      };
    }
    if (!params.businessName?.trim() || params.businessName.trim().length < 3) {
      return {
        valid: false,
        error: 'Para emitir Factura, la Razón Social es obligatoria.',
        igvExempt: false,
        taxExemptionStatus: 'NOT_APPLICABLE',
        daysInPeru: null,
        voucherType: 'FACTURA',
        boletaMode: 'CON_DOCUMENTO',
      };
    }
    if (!params.fiscalAddress?.trim() || params.fiscalAddress.trim().length < 5) {
      return {
        valid: false,
        error: 'Para emitir Factura, la Dirección Fiscal es obligatoria.',
        igvExempt: false,
        taxExemptionStatus: 'NOT_APPLICABLE',
        daysInPeru: null,
        voucherType: 'FACTURA',
        boletaMode: 'CON_DOCUMENTO',
      };
    }

    return {
      valid: true,
      igvExempt: false,
      taxExemptionStatus: 'NOT_APPLICABLE',
      daysInPeru: null,
      voucherType: 'FACTURA',
      boletaMode: 'CON_DOCUMENTO',
    };
  }

  // FOREIGN_TOURIST (D.L. N.° 919)
  const nat = (params.nationality ?? '').trim();
  if (!nat || nat.toLowerCase() === 'perú' || nat.toLowerCase() === 'peru') {
    return {
      valid: false,
      error: 'Para el régimen de Turista Extranjero No Domiciliado (D.L. N.° 919) debe indicar una nacionalidad extranjera (distinta a Perú).',
      igvExempt: false,
      taxExemptionStatus: 'NOT_APPLICABLE',
      daysInPeru: null,
      voucherType: 'BOLETA',
    };
  }

  const passportErr = validateDocumentByType('PASSPORT', params.docNumber ?? '');
  if (passportErr) {
    return {
      valid: false,
      error: passportErr,
      igvExempt: false,
      taxExemptionStatus: 'NOT_APPLICABLE',
      daysInPeru: null,
      voucherType: 'BOLETA',
    };
  }

  // Caso A: Aún no ingresa al Perú (reserva anticipada)
  if (params.notEnteredPeruYet) {
    if (nights <= 60) {
      return {
        valid: true,
        igvExempt: true,
        taxExemptionStatus: 'PROVISIONAL_PENDING_TAM',
        daysInPeru: nights,
        voucherType: 'FACTURA_EXPORTACION',
        warningMessage: `Exoneración Provisional D.L. N.° 919 (${nights}/60 días de estadía). Deberá presentar Pasaporte físico y TAM al hacer Check-in en Recepción.`,
      };
    } else {
      return {
        valid: true,
        igvExempt: false,
        taxExemptionStatus: 'EXCEEDED_60_DAYS',
        daysInPeru: nights,
        voucherType: 'BOLETA',
        warningMessage: `La estadía de ${nights} noches supera el límite de 60 días calendario establecido por SUNAT (D.L. N.° 919). Se aplica automáticamente el 18% de IGV.`,
      };
    }
  }

  // Caso B: Ya ingresó al Perú -> exige fecha de ingreso y código TAM
  const entryDate = (params.peruEntryDate ?? '').trim();
  const tamCode = (params.tamCode ?? '').trim();

  if (!isValidIsoDate(entryDate)) {
    return {
      valid: false,
      error: 'Debe ingresar la Fecha de ingreso al Perú (o marcar "Aún no ingreso al Perú").',
      igvExempt: false,
      taxExemptionStatus: 'NOT_APPLICABLE',
      daysInPeru: null,
      voucherType: 'BOLETA',
    };
  }
  if (entryDate > params.checkIn) {
    return {
      valid: false,
      error: 'La fecha de ingreso al Perú no puede ser posterior a la fecha de Check-in.',
      igvExempt: false,
      taxExemptionStatus: 'NOT_APPLICABLE',
      daysInPeru: null,
      voucherType: 'BOLETA',
    };
  }
  if (entryDate > today) {
    return {
      valid: false,
      error: 'Si aún no ha ingresado al Perú, marque la casilla "Aún no ingreso al Perú (reserva anticipada)".',
      igvExempt: false,
      taxExemptionStatus: 'NOT_APPLICABLE',
      daysInPeru: null,
      voucherType: 'BOLETA',
    };
  }
  const tamErr = validateTamCode(tamCode);
  if (tamErr) {
    return {
      valid: false,
      error: tamErr,
      igvExempt: false,
      taxExemptionStatus: 'NOT_APPLICABLE',
      daysInPeru: null,
      voucherType: 'BOLETA',
    };
  }

  // Días calendario exactos entre fecha de ingreso al Perú y Check-out en America/Lima
  const permanenceDays = daysBetween(entryDate, params.checkOut);
  if (permanenceDays <= 60) {
    return {
      valid: true,
      igvExempt: true,
      taxExemptionStatus: 'PROVISIONAL_PENDING_TAM',
      daysInPeru: permanenceDays,
      voucherType: 'FACTURA_EXPORTACION',
      warningMessage: `Exoneración Provisional D.L. N.° 919 aplicada (${permanenceDays}/60 días calendario de permanencia). Sujeto a validación física de Pasaporte + TAM en Recepción.`,
    };
  }

  return {
    valid: true,
    igvExempt: false,
    taxExemptionStatus: 'EXCEEDED_60_DAYS',
    daysInPeru: permanenceDays,
    voucherType: 'BOLETA',
    warningMessage: `Permanencia estimada de ${permanenceDays} días calendario: supera los 60 días permitidos por SUNAT (D.L. N.° 919). Se aplica automáticamente 18% de IGV.`,
  };
}

/**
 * Sanitiza inputs de nombres y apellidos permitiendo solo letras (incluyendo acentos y Ñ),
 * espacios, guiones y apóstrofes (sin números ni símbolos).
 */
export function sanitizePersonNameInput(raw: string): string {
  return raw
    .replace(/[^A-Za-zÁÉÍÓÚáéíóúÑñÜü\s'-]/g, '')
    .replace(/^\s+/, '')
    .replace(/\s{2,}/g, ' ')
    .slice(0, 80);
}

/**
 * Valida estrictamente nombres y apellidos reales:
 * - Solo letras (con tildes/Ñ), espacios, guiones o apóstrofes (prohibido números/símbolos).
 * - Mínimo 2 letras reales (rechaza una sola letra como "A").
 * - Rechaza repeticiones basura (ej. "aa", "aaa", "xxxx").
 * - Opcionalmente exige al menos 2 palabras (Nombre + Apellido) para campos de nombre completo.
 */
export function validatePersonName(
  rawValue: string,
  fieldLabel: string,
  options?: { requireTwoWords?: boolean }
): string | null {
  const cleaned = rawValue.trim().replace(/\s+/g, ' ');
  if (!cleaned) {
    return `${fieldLabel} es obligatorio.`;
  }
  if (!/^[A-Za-zÁÉÍÓÚáéíóúÑñÜü\s'-]+$/.test(cleaned)) {
    return `${fieldLabel} solo debe contener letras (sin números ni símbolos).`;
  }

  const lettersOnly = cleaned.replace(/[^A-Za-zÁÉÍÓÚáéíóúÑñÜü]/g, '');
  if (lettersOnly.length < 2) {
    return `${fieldLabel} debe tener al menos 2 letras reales (no se permite una sola letra).`;
  }
  if (new Set(lettersOnly.toLowerCase()).size < 2) {
    return `${fieldLabel} no puede consistir en la misma letra repetida.`;
  }
  if (/(.)\1{2,}/i.test(lettersOnly)) {
    return `${fieldLabel} contiene letras repetidas inválidas. Ingrese un nombre real.`;
  }

  const words = cleaned
    .split(/\s+/)
    .map((w) => w.replace(/[^A-Za-zÁÉÍÓÚáéíóúÑñÜü]/g, ''))
    .filter(Boolean);

  if (options?.requireTwoWords) {
    const validWords = words.filter((w) => w.length >= 2);
    if (validWords.length < 2) {
      return `${fieldLabel} debe incluir al menos un nombre y un apellido reales (mínimo 2 letras cada uno).`;
    }
  } else {
    const hasValidWord = words.some((w) => w.length >= 2);
    if (!hasValidWord) {
      return `${fieldLabel} debe contener al menos una palabra de 2 o más letras.`;
    }
  }

  return null;
}

/**
 * Valida campos de texto descriptivo (detalle de queja/reclamo, pedido concreto, domicilio)
 * para bloquear una sola letra, texto basura, caracteres repetidos ("aaaaaa", "......") o solo números.
 */
export function validateMeaningfulText(
  rawValue: string,
  fieldLabel: string,
  options: { minChars: number; minWords: number }
): string | null {
  const cleaned = rawValue.trim().replace(/\s+/g, ' ');
  if (cleaned.length < options.minChars) {
    return `${fieldLabel} debe tener al menos ${options.minChars} caracteres (actual: ${cleaned.length}).`;
  }

  const realWords = cleaned.match(/[A-Za-zÁÉÍÓÚáéíóúÑñÜü]{2,}/g) ?? [];
  if (realWords.length < options.minWords) {
    return `${fieldLabel} debe describirse con al menos ${options.minWords} palabras reales.`;
  }

  if (/(.)\1{3,}/i.test(cleaned)) {
    return `${fieldLabel} contiene caracteres repetidos sin sentido. Por favor ingresa una descripción clara.`;
  }

  const alphaNum = cleaned.toLowerCase().replace(/[^a-z0-9áéíóúñü]/g, '');
  if (new Set(alphaNum).size < 4) {
    return `${fieldLabel} no parece ser un texto válido. Por favor redacta la información con claridad.`;
  }

  return null;
}
