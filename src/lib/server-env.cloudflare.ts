import { env } from 'cloudflare:workers';

/**
 * Acceso a secretos del Worker en Cloudflare (workerd) con respaldo a process.env.
 */
export function getServerSecret(name: string): string | undefined {
  const cfEnv = env as unknown as Record<string, unknown>;
  const val = cfEnv?.[name];
  if (typeof val === 'string' && val.trim()) {
    return val.trim();
  }
  return process.env[name];
}
