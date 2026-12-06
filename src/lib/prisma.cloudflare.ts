import { env } from 'cloudflare:workers';
import { PrismaD1 } from '@prisma/adapter-d1';
import { PrismaClient } from '@/generated/prisma-cf/client';

type CfEnv = {
  DB: D1Database;
};

function createD1PrismaClient(): PrismaClient {
  const cfEnv = env as unknown as CfEnv;
  const adapter = new PrismaD1(cfEnv.DB);
  return new PrismaClient({ adapter });
}

/**
 * Proxy que instancia PrismaClient (generador ESM nativo para Cloudflare Workers)
 * enlazado al binding Cloudflare D1 (env.DB) en tiempo de ejecución dentro de workerd.
 */
export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const client = createD1PrismaClient();
    const value = (client as unknown as Record<PropertyKey, unknown>)[prop];
    return typeof value === 'function' ? value.bind(client) : value;
  },
});
