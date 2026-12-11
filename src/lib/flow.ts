import crypto from 'node:crypto';
import { getServerSecret } from '@/lib/server-env';

export interface FlowConfig {
  configured: boolean;
  apiKey: string;
  secretKey: string;
  apiUrl: string;
  chargeAmountPen: number;
}

export function getFlowConfig(): FlowConfig {
  const apiKey = (getServerSecret('FLOW_API_KEY') || '').trim();
  const secretKey = (getServerSecret('FLOW_SECRET_KEY') || '').trim();
  const apiUrl = (getServerSecret('FLOW_API_URL') || 'https://www.flow.cl/api')
    .trim()
    .replace(/\/+$/, '');
  const rawCharge = Number(getServerSecret('FLOW_CHARGE_AMOUNT_PEN') || '1');
  const chargeAmountPen =
    Number.isFinite(rawCharge) && rawCharge > 0 ? Math.round(rawCharge * 100) / 100 : 1;

  return {
    configured: Boolean(apiKey && secretKey),
    apiKey,
    secretKey,
    apiUrl,
    chargeAmountPen,
  };
}

/**
 * Genera la firma HMAC-SHA256 requerida por Flow:
 * Ordena las llaves alfabéticamente (sin 's'), concatena key+value y firma con secretKey.
 */
export function signFlowParams(params: Record<string, string>, secretKey: string): string {
  const sortedKeys = Object.keys(params)
    .filter((k) => k !== 's' && params[k] !== undefined && params[k] !== '')
    .sort();
  const payload = sortedKeys.map((k) => `${k}${params[k]}`).join('');
  return crypto.createHmac('sha256', secretKey).update(payload).digest('hex');
}

export interface CreateFlowPaymentInput {
  commerceOrder: string;
  subject: string;
  amountPen: number;
  email: string;
  urlConfirmation: string;
  urlReturn: string;
}

export type CreateFlowPaymentResult =
  | {
      ok: true;
      url: string;
      token: string;
      flowOrder: number;
      paymentUrl: string;
      amountPen: number;
    }
  | {
      ok: false;
      code?: number;
      error: string;
    };

export async function createFlowPayment(
  input: CreateFlowPaymentInput
): Promise<CreateFlowPaymentResult> {
  const cfg = getFlowConfig();
  if (!cfg.configured) {
    return {
      ok: false,
      error:
        'La pasarela de pagos Flow no está configurada en el servidor. Contacte al administrador.',
    };
  }

  const amountStr = Number.isInteger(input.amountPen)
    ? String(input.amountPen)
    : input.amountPen.toFixed(2);

  const params: Record<string, string> = {
    apiKey: cfg.apiKey,
    commerceOrder: input.commerceOrder,
    subject: input.subject.slice(0, 120),
    currency: 'PEN',
    amount: amountStr,
    email: input.email.trim(),
    urlConfirmation: input.urlConfirmation,
    urlReturn: input.urlReturn,
  };

  params.s = signFlowParams(params, cfg.secretKey);

  try {
    const res = await fetch(`${cfg.apiUrl}/payment/create`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body: new URLSearchParams(params).toString(),
    });

    const rawText = await res.text();
    let parsed: Record<string, unknown> = {};
    try {
      parsed = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      parsed = { message: rawText };
    }

    if (!res.ok) {
      const flowCode = typeof parsed.code === 'number' ? parsed.code : undefined;
      const flowMsg =
        typeof parsed.message === 'string' && parsed.message.trim()
          ? parsed.message.trim()
          : `HTTP ${res.status}`;

      if (flowCode === 1620 || /userEmail/i.test(flowMsg)) {
        return {
          ok: false,
          code: flowCode,
          error:
            'Flow rechazó el correo electrónico ingresado. Usa un correo electrónico real con dominio activo (ej. Gmail, Outlook o correo corporativo válido).',
        };
      }

      return {
        ok: false,
        code: flowCode,
        error: `No se pudo iniciar el pago en Flow (${flowMsg}). Verifica tus datos o intenta nuevamente.`,
      };
    }

    const url = typeof parsed.url === 'string' ? parsed.url : '';
    const token = typeof parsed.token === 'string' ? parsed.token : '';
    const flowOrder = Number(parsed.flowOrder || 0);

    if (!url || !token) {
      return {
        ok: false,
        error: 'Respuesta incompleta de la pasarela Flow. Intente nuevamente.',
      };
    }

    return {
      ok: true,
      url,
      token,
      flowOrder,
      paymentUrl: `${url}?token=${encodeURIComponent(token)}`,
      amountPen: input.amountPen,
    };
  } catch (err) {
    console.error('Flow createPayment network error:', err);
    return {
      ok: false,
      error: 'No se pudo conectar con la pasarela de pagos Flow. Intente en unos segundos.',
    };
  }
}

export type FlowPaymentStatusResult =
  | {
      ok: true;
      /** 1 = Pendiente, 2 = Pagada, 3 = Rechazada, 4 = Anulada */
      status: number;
      flowOrder: number;
      commerceOrder: string;
      amount: number;
      currency: string;
      payer: string;
      paymentMethodLabel: string | null;
    }
  | {
      ok: false;
      error: string;
    };

export async function getFlowPaymentStatus(token: string): Promise<FlowPaymentStatusResult> {
  const cfg = getFlowConfig();
  if (!cfg.configured) {
    return { ok: false, error: 'Flow no está configurado en el servidor.' };
  }

  const cleanToken = token.trim();
  if (!cleanToken) {
    return { ok: false, error: 'Token de pago Flow vacío.' };
  }

  const params: Record<string, string> = {
    apiKey: cfg.apiKey,
    token: cleanToken,
  };
  params.s = signFlowParams(params, cfg.secretKey);

  try {
    const qs = new URLSearchParams(params).toString();
    const res = await fetch(`${cfg.apiUrl}/payment/getStatus?${qs}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });

    const rawText = await res.text();
    let parsed: Record<string, unknown> = {};
    try {
      parsed = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      parsed = { message: rawText };
    }

    if (!res.ok) {
      return {
        ok: false,
        error:
          typeof parsed.message === 'string'
            ? parsed.message
            : `Error al consultar estado en Flow (HTTP ${res.status}).`,
      };
    }

    const paymentData =
      parsed.paymentData && typeof parsed.paymentData === 'object'
        ? (parsed.paymentData as Record<string, unknown>)
        : null;

    return {
      ok: true,
      status: Number(parsed.status || 0),
      flowOrder: Number(parsed.flowOrder || 0),
      commerceOrder: String(parsed.commerceOrder || '').trim(),
      amount: Number(parsed.amount || 0),
      currency: String(parsed.currency || 'PEN'),
      payer: String(parsed.payer || ''),
      paymentMethodLabel:
        paymentData && typeof paymentData.media === 'string' ? paymentData.media : null,
    };
  } catch (err) {
    console.error('Flow getStatus network error:', err);
    return { ok: false, error: 'Error de red al consultar estado en Flow.' };
  }
}

/**
 * Obtiene la URL base pública del sitio para construir urlConfirmation y urlReturn de Flow.
 */
export function resolvePublicOrigin(request: Request): string {
  const configuredOrigin = (getServerSecret('PUBLIC_SITE_URL') || '').trim().replace(/\/+$/, '');
  if (configuredOrigin) return configuredOrigin;

  const forwardedHost = request.headers.get('x-forwarded-host');
  const forwardedProto = request.headers.get('x-forwarded-proto') || 'https';
  if (forwardedHost && !/localhost|127\.0\.0\.1/i.test(forwardedHost)) {
    return `${forwardedProto}://${forwardedHost}`.replace(/\/+$/, '');
  }

  try {
    const parsed = new URL(request.url);
    return parsed.origin.replace(/\/+$/, '');
  } catch {
    return 'https://terraviva.mavericktz13.workers.dev';
  }
}
