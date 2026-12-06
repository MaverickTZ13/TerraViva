# Tierra Viva Hoteles Perú — Portal de Reservas Solo Adultos (+18)

Aplicación web full-stack en español inspirada en **Tierra Viva Hoteles (Perú)** bajo modalidad exclusiva **Solo Adultos (+18)** y sin admisión de mascotas, en cumplimiento estricto con la normativa peruana vigente (**INDECOPI**, **SUNAT / D.L. N.° 919**, **MINCETUR D.S. N.° 001-2015**, **ESNNA Ley N.° 30802 / 29408**, **Ley N.° 29733** y **Ley N.° 31435**).

## Stack Técnico

- **Frontend / Backend**: Next.js 15 (App Router) + React 19 + TypeScript + Tailwind CSS
- **Base de datos local**: SQLite + Prisma ORM (`prisma/dev.db`)
- **Despliegue en Cloudflare**: **Cloudflare Workers** (`vinext` + `@cloudflare/vite-plugin` + `cf`) + **Cloudflare D1** (`@prisma/adapter-d1` + Prisma WASM `engineType = "client"`)

## Ejecución en Local

```bash
npm install
npm run db:push
npm run db:seed
npm run dev
```

Abrir `http://localhost:3000`.

### Previsualización en runtime de Cloudflare (`workerd`)

```bash
npm run build:vinext
npm run start:vinext
```

## Despliegue en Cloudflare Workers + D1

La base de datos **Cloudflare D1** (`tierra-viva-hoteles-db`, ID `ad2516bc-1ecf-4e1f-85a7-337836e9b626`) ya está enlazada en `cloudflare.config.ts` con migración (`prisma/migrations/0001_init.sql`) y datos iniciales (`prisma/seed-d1.sql`).

### Opción A — Despliegue automático desde GitHub (Cloudflare Workers Builds)
1. Sube este repositorio a GitHub.
2. En el panel de Cloudflare → **Workers & Pages** → **Create** → **Import a repository**, selecciona tu repositorio de GitHub.
3. Configura:
   - **Build command**: `npm run build:vinext`
   - **Deploy command**: `npx cf deploy`
4. Agrega la variable secreta `AUTH_SECRET` en la configuración del Worker.

### Opción B — Despliegue directo desde tu terminal

```bash
npx cf auth login
npm run build:vinext
npm run deploy:vinext
```

## Credenciales y Datos de Demostración

- **Panel de Recepción** (`/recepcion`): `recepcion@tierraviva.pe` / `TierraViva2026!`
- **Cupón promocional**: `BIENVENIDO10` (10% de descuento sobre el hospedaje)
- **DNIs Demo en Checkout**: `45821930`, `71234568` (mayores de edad) y `78901234` (menor de 17 años y 364 días para probar el bloqueo +18)
- **Reservas precargadas**:
  - `TV-8401` (`Dupont`) — Turista extranjera D.L. N.° 919 pendiente de validar TAM en Recepción
  - `TV-8402` (`Castillo`) — 2 adultos pendientes de verificación física de identidad +18
  - `TV-8403` (`Villarreal`) — Corporativa `CHECKED_IN` con Factura (RUC `20548791234`)
  - `TV-8404` (`Torres`) — Futura confirmada en Arequipa con `BIENVENIDO10` (para probar **Mi Reserva**)
