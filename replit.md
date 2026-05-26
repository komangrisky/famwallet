# FamWallet

Family financial tracker for Indonesian families — AI-powered free-text transaction input, receipt scanning, budget tracking, and monthly AI reports.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/financial-tracker run dev` — run the frontend (Vite)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL`, `CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `VITE_CLERK_PUBLISHABLE_KEY`, `GEMINI_API_KEY`, `SESSION_SECRET`

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5 + Clerk Express v2 auth
- DB: PostgreSQL + Drizzle ORM
- Frontend: React 19 + Vite 7 + Tailwind v4 + shadcn/ui
- Auth: Clerk v6 (`@clerk/react@6`, `@clerk/express@2`)
- AI: Google Gemini (`@google/genai`) via `GEMINI_API_KEY`
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/api-server/` — Express 5 API server
- `artifacts/financial-tracker/` — React+Vite frontend (FamWallet)
- `lib/db/` — Drizzle ORM schema + migrations
- `lib/api-spec/` — OpenAPI spec (source of truth for API contract)
- `lib/api-zod/` — Generated Zod schemas from OpenAPI
- `lib/api-client-react/` — Generated React Query hooks from OpenAPI
- `scripts/src/seed-categories.ts` — Default category seeder (run via executeSql or DB tool)

## Architecture decisions

- **Clerk v6 ecosystem**: `@clerk/react@^6.7.1` + `@clerk/express@^2.1.21` + `@clerk/shared@^4.13.1` override. v5 was incompatible with the Replit-managed `@clerk/shared`.
- **Clerk uses `Show` component** (not `SignedIn`/`SignedOut`) — these were renamed in Clerk v6.
- **Cookie-based auth** — no Authorization header tokens needed for browser requests.
- **Clerk proxy middleware** — `clerkProxyMiddleware` in api-server proxies Clerk FAPI in production only.
- **AI free-text parsing** — `/api/transactions/parse-text` uses Gemini to parse Bahasa Indonesia expense descriptions into structured transactions.
- **Receipt scanning** — `/api/transactions/parse-receipt` uses Gemini vision to extract transaction data from uploaded receipt photos.

## Product

- **Landing page** — FamWallet branding, sign up / sign in
- **Onboarding** — New user profile setup (name, family group creation/join)
- **Dashboard** — Personal spending summary, recent transactions, budget overview
- **AI Input** — Free-text Indonesian natural language transaction entry + receipt photo upload
- **Transactions** — Full transaction list with filters
- **Budgets** — Category budgets with progress bars and over-budget warnings
- **Family** — Family member spending comparison dashboard
- **Report** — Monthly AI-narrated financial report (Gemini SSE streaming)
- **Settings** — Profile and app settings

## User preferences

- App is in Bahasa Indonesia
- Rupiah (IDR) formatting throughout
- Family context: 2-3 family members with shared + personal views

## Gotchas

- `@clerk/shared` must be overridden to `^4.13.1` in `pnpm-workspace.yaml` — otherwise pnpm resolves v3 which is incompatible with `@clerk/react@6`.
- Default categories must be seeded via `executeSql` (the `@workspace/scripts` package cannot resolve workspace imports via `tsx`).
- `clerkMiddleware()` in `@clerk/express@2` takes options object, not a callback — no per-request `publishableKey` resolution needed in dev.
- API server bundle is ~2.6MB due to Gemini SDK — expected, not a problem.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
- See `.local/skills/clerk-auth/` for Clerk setup guidance
