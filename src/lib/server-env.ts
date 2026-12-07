/**
 * Acceso a variables de entorno sensibles en servidor (Node.js local).
 * En Cloudflare Workers, Vite reemplaza este módulo por `server-env.cloudflare.ts`.
 */
export function getServerSecret(name: string): string | undefined {
  return process.env[name];
}
