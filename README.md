# finanzas-web

Front nuevo (React + Vite + TypeScript, PWA) de la app de finanzas personales.

El plan completo, las decisiones y el avance están en **[finanzas-api/PLAN.md](https://github.com/JosDamQ/finanzas-api/blob/main/PLAN.md)** (localmente: `../api/PLAN.md`). Leelo antes de trabajar aquí.

```bash
pnpm install
pnpm dev
```

## Probar en local sin tocar la base real

```bash
# en ../api: back con Mongo en memoria y datos de ejemplo
pnpm dev:local
# aquí: Vite con proxy de /api a localhost:3200
pnpm dev
```

Entrá con `demo@finanzas.test` / `demo-1234` (solo existe en esa base temporal).

## Estructura

- `src/pages/` — una pantalla por archivo (Inicio, Agregar, Movimientos, Presupuesto, Tarjetas, Ajustes, Login).
- `src/lib/` — cliente de la API, consultas (TanStack Query), formato de dinero y fechas, Face ID.
- `src/sw.ts` — service worker: cache de la app y notificaciones push.
- `src/styles.css` — tema (claro/oscuro) con variables CSS.
- `vercel.json` — en producción `/api/*` se reenvía al back (mismo dominio para la cookie en Safari). Cambiá `API-DE-VERCEL` por el dominio real del back.
- `scripts/make-icons.mjs` — regenera los íconos de la PWA.
