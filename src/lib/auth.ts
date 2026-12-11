import crypto from 'node:crypto';
import { cookies } from 'next/headers';

export const AUTH_COOKIE_NAME = 'tv_reception_session';

function getSecret(): string {
  return process.env.AUTH_SECRET || 'tierra-viva-peru-2026-reception-secret-key-919';
}

export function hashPassword(password: string): string {
  return crypto
    .createHmac('sha256', getSecret())
    .update(password)
    .digest('hex');
}

export interface SessionPayload {
  userId: string;
  email: string;
  name: string;
  role: string; // 'ADMIN' | 'RECEPCION'
  locationId: string | null;
  locationSlug: string | null;
  locationName: string | null;
  exp: number;
}

export function isAdminSession(session: SessionPayload | null | undefined): boolean {
  return Boolean(session && session.role === 'ADMIN');
}

export function signSessionToken(payload: Omit<SessionPayload, 'exp'>): string {
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Date.now() + 1000 * 60 * 60 * 12, // 12 horas
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSecret())
    .update(encoded)
    .digest('base64url');
  if (sig !== expectedSig) return null;

  try {
    const raw = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as Partial<SessionPayload>;
    if (!raw.exp || Date.now() > raw.exp || !raw.userId || !raw.email || !raw.role) {
      return null;
    }
    return {
      userId: raw.userId,
      email: raw.email,
      name: raw.name || raw.email,
      role: raw.role,
      locationId: raw.locationId ?? null,
      locationSlug: raw.locationSlug ?? null,
      locationName: raw.locationName ?? null,
      exp: raw.exp,
    };
  } catch {
    return null;
  }
}

export async function getStaffSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}
