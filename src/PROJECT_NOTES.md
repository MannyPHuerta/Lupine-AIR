# AIR Platform — Project Notes
*Last updated: 2026-06-11*

---
## 🚨 ARCHITECTURE CONSTRAINT — AI ASSISTANT MUST READ THIS FIRST 🚨
**Backend = Vercel `/api/` (Node.js) | Database = Supabase | Auth = Supabase Auth**
**NEVER use Base44 entities, functions, automations, or integrations for production features.**
**See `CLAUDE.md` for full rules.**
---

## 🎯 Goal: Live on theprojectair.com by June 15, 2026

---

## Architecture

| Layer | Dev (Base44) | Prod (Vercel) |
|-------|-------------|---------------|
| Frontend | Base44 preview | theprojectair.com (Vercel) |
| Database | Supabase `lupineair-dev` | Supabase `lupineair-prod` |
| Auth | Supabase Auth (dev project) | Supabase Auth (prod project) |
| Stripe | Test mode keys | Live mode keys |
| Twilio | Same account (safe) | Same account |
| Resend | Same account (safe) | Same account |

---

## ✅ DONE
- [x] Supabase account created
- [x] Vercel account created, linked to GitHub repo (`Lupine-AIR`)
- [x] `SUPABASE_SCHEMA.sql` — complete schema for all 41 entities
- [x] `vite.config.js` — fixed `__dirname` ES module issue
- [x] `vercel.json` — SPA routing rewrites configured
- [x] `package.json` — all dependencies listed
- [x] `api/supabaseClient.js` — Supabase client wrapper exists

---

## 🔲 JUNE 15 CHECKLIST (in order)

### STEP 1 — Supabase: Create Two Projects (you do this)
- [ ] Create project: `lupineair-dev` (for Base44 development)
- [ ] Create project: `lupineair-prod` (for Vercel production)
- [ ] Run `SUPABASE_SCHEMA.sql` in BOTH projects' SQL editors
- [ ] Note down for each project:
  - Project URL (`https://xxxx.supabase.co`)
  - Anon public key
  - Service role key (keep secret — backend only)

### STEP 2 — Vercel: Set Environment Variables (you do this)
Go to Vercel → Project → Settings → Environment Variables.
Set the following, **scoped to Production** only (not Preview):

```
VITE_SUPABASE_URL         = https://[PROD-PROJECT-ID].supabase.co
VITE_SUPABASE_ANON_KEY    = [PROD ANON KEY]
VITE_STRIPE_PUBLISHABLE_KEY = pk_live_...
```

Set these as **secret** (not exposed in build logs):
```
STRIPE_SECRET_KEY         = sk_live_...
STRIPE_WEBHOOK_SECRET     = whsec_live_...
SUPABASE_SERVICE_ROLE_KEY = [PROD SERVICE ROLE KEY]
RESEND_API_KEY            = [same as Base44]
TWILIO_ACCOUNT_SID        = [same as Base44]
TWILIO_AUTH_TOKEN         = [same as Base44]
TWILIO_PHONE_NUMBER       = [same as Base44]
```

### STEP 3 — GitHub: Push to trigger Vercel deploy (you do this)
- [ ] `git add -A && git commit -m "Vercel production config" && git push origin main`
- [ ] Check Vercel build logs — should succeed
- [ ] Visit the Vercel preview URL and confirm app loads
- [ ] Test a route refresh (e.g. go to `/counter` and hit F5 — should NOT 404)

### STEP 4 — DNS: Point theprojectair.com to Vercel (you do this)
- [ ] In Vercel: Project → Settings → Domains → Add `theprojectair.com`
- [ ] Vercel will show you a CNAME or A record to add
- [ ] Add that record in your domain registrar (GoDaddy/Namecheap/Cloudflare/etc.)
- [ ] Also add `www.theprojectair.com` → redirect to apex
- [ ] Also add `app.theprojectair.com` → same Vercel project (for future)
- [ ] Wait for DNS propagation (usually <30 min with Cloudflare, up to 24h otherwise)

### PRE-MIGRATION TASK — AI Credit System (do BEFORE Step 5)
> ⚠️ **Must be built before Vercel migration.** Base44's native integration credits won't exist on Vercel.
>
> **Design:**
> - Add `aiCreditsBalance`, `aiCreditsMonthlyLimit`, `aiCreditsResetDate` to `Tenant` entity
> - Build `checkAndDeductCredits(tenantId, costUSD)` helper — called at the top of every AI backend function
> - If balance < cost → return `{ error: 'CREDITS_EXHAUSTED' }` (soft fail, never crash)
> - Frontend catches `CREDITS_EXHAUSTED` and shows a friendly nudge banner (not a hard block)
> - Monthly reset automation: resets `aiCreditsBalance` to `aiCreditsMonthlyLimit` on the 1st of each month
> - Stripe topup flow: credit pack checkout → webhook adds to `aiCreditsBalance`
> - **Plan limits:** Starter $25/mo · Pro $75/mo · Enterprise unlimited
> - **Staff always unlocked for saving** — paywall only applies to external customer-facing flows (e.g. Event Planner public submission)
>
> **AI call cost reference (approximate USD):**
> | Call Type | Cost |
> |---|---|
> | Simple suggestion / bundle nudge | $0.05 |
> | Repair analysis / demand patterns | $0.20 |
> | Full RFQ analysis (multi-step) | $0.50 |
> | Load optimization / fraud digest | $0.25 |
>
> - [ ] Update `Tenant` entity schema with credit fields
> - [ ] Write `checkAndDeductCredits` backend function
> - [ ] Add credit exhaustion UI component (soft nudge banner)
> - [ ] Wire into all AI-calling backend functions
> - [ ] Monthly reset automation
> - [ ] Stripe topup flow

---

### STEP 5 — SDK Swap: Replace Base44 calls with Supabase (I do this in Base44)
- [ ] Swap `base44.auth.*` → `supabase.auth.*`
- [ ] Swap `base44.entities.*` → `supabase.from('table').*`
- [ ] Swap `base44.integrations.Core.InvokeLLM` → direct OpenAI/Anthropic API call
- [ ] Swap `base44.integrations.Core.SendEmail` → Resend API direct
- [ ] Swap `base44.integrations.Core.UploadFile` → Supabase Storage
- [ ] Update `AuthContext.jsx` to use Supabase session
- [ ] Test login, data read, data write

### STEP 6 — Backend Functions: Migrate to Supabase Edge Functions (I do this)
Priority order:
- [ ] `sendRentalConfirmation` (Resend)
- [ ] `stripePaymentHandler` + `subscriptionWebhook`
- [ ] `returnReminders` (use pg_cron)
- [ ] `calculateLateFees`
- [ ] `driverSMS` (Twilio)
- [ ] `trialReminders`
- [ ] AI functions (OpenAI direct)

### STEP 7 — Smoke Test on theprojectair.com (you + me)
- [ ] Sign up as a new user
- [ ] Create a rental
- [ ] Check Supabase dashboard — confirm record written to `lupineair-prod`
- [ ] Send a test confirmation email
- [ ] Process a test Stripe payment (use Stripe test card first, then go live)

### STEP 8 — Go Live
- [ ] Flip Stripe from test → live keys in Vercel
- [ ] Announce 🎉

---

## Environment Variable Reference

### Base44 (dev) — set in Base44 dashboard → Settings → Secrets
| Key | Value |
|-----|-------|
| `VITE_SUPABASE_URL` | `https://[DEV-PROJECT-ID].supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | Dev anon key |
| `STRIPE_SECRET_KEY` | `sk_test_...` |
| `STRIPE_WEBHOOK_SECRET` | `whsec_test_...` |
| `SUPABASE_SERVICE_ROLE_KEY` | Dev service role key |
| `RESEND_API_KEY` | (already set) |
| `TWILIO_ACCOUNT_SID` | (already set) |
| `TWILIO_AUTH_TOKEN` | (already set) |
| `TWILIO_PHONE_NUMBER` | (already set) |

### Vercel (prod) — set in Vercel dashboard → Settings → Environment Variables
| Key | Value |
|-----|-------|
| `VITE_SUPABASE_URL` | `https://[PROD-PROJECT-ID].supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | Prod anon key |
| `VITE_STRIPE_PUBLISHABLE_KEY` | `pk_live_...` |
| `STRIPE_SECRET_KEY` | `sk_live_...` |
| `STRIPE_WEBHOOK_SECRET` | `whsec_live_...` |
| `SUPABASE_SERVICE_ROLE_KEY` | Prod service role key |
| `RESEND_API_KEY` | same |
| `TWILIO_ACCOUNT_SID` | same |
| `TWILIO_AUTH_TOKEN` | same |
| `TWILIO_PHONE_NUMBER` | same |

---

## DNS Records for theprojectair.com
Add these at your registrar:

| Type | Name | Value |
|------|------|-------|
| `A` | `@` | Vercel IP (shown in Vercel dashboard) |
| `CNAME` | `www` | `cname.vercel-dns.com` |
| `CNAME` | `app` | `cname.vercel-dns.com` |

---

## Timeline to June 15

| Date | Task | Owner |
|------|------|-------|
| Jun 4–5 | Create 2 Supabase projects, run schema SQL | You |
| Jun 4–5 | Push to GitHub, confirm Vercel build passes | You |
| Jun 5–6 | Set Vercel env vars | You |
| Jun 5–8 | SDK swap (Base44 → Supabase) | Me (in Base44) |
| Jun 7–9 | Edge functions migration (priority 6) | Me (in Base44) |
| Jun 9–10 | DNS cutover to theprojectair.com | You |
| Jun 10–13 | Smoke testing on prod URL | Both |
| Jun 14 | Flip Stripe to live keys | You |
| **Jun 15** | 🚀 **Launch** | Both |

---

## 🔲 DEFERRED — Known Issues (address later, not now)

### 1. Inconsistent environment variable names in `/api/` routes
The serverless functions in `api/` read the same concept under multiple different names, so a variable set correctly in Vercel under one name can still read as `undefined` at runtime.

Observed in `api/`:
- Supabase URL: `SUPABASE_URL`, `VITE_SUPABASE_URL`
- Service role key: `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_SERVICE_KEY`
- Site URL: `SITE_URL`, `VITE_SITE_URL`, `NEXT_PUBLIC_SITE_URL` (the last is a Next.js convention and does not belong in a Vite app)

**Fix when picked up:** pick one canonical name per concept (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SITE_URL`), replace every reference across `api/`, and set exactly those names in Vercel. Note that `VITE_*` vars are inlined at build time for the frontend and are not available to Node serverless functions the same way — server routes should use non-prefixed names.

- [ ] Normalize to `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` / `SITE_URL`
- [ ] Confirm the matching names exist in Vercel for Production scope

### 2. Vercel project is not linked in the repo
No `.vercel` directory is committed, so the project is linked through the Vercel dashboard only. Project name, team, domains, and env vars are not visible from the codebase — check them at vercel.com.

### 3. Port the CPro extractors to Vercel before customer-facing use
The DBF extraction pipeline (`extractCproRecords`, `extractInvByOffsets`, `extractTpsContacts`, `extractCuauxCatalog`, `probeRecordLayout`, `analyzeDbfFields`, `streamParseDbf`) still runs through Base44 backend functions. If the CPro data work becomes a paid deliverable, these need to move to Vercel `/api/` routes reading the same Supabase tables.

The Excel export (`/excel-export`) already reads Supabase directly and is unaffected.

- [ ] Port the extractors to Vercel `/api/`
- [ ] Retire the Base44 function versions once verified

### 4. Base44 published version is stale
`rentalworld.base44.app` was last published 2026-06-03 and does not reflect current code. This URL is not part of the production path (Vercel is).

---

## 🔁 PLANNED — Re-run the CPro conversion with fresh data

The extracted CPro data is now roughly a year old, so the conversion has to be redone against current files from the owner.

**Blocker to clear first:** every extractor component calls `base44.functions.invoke(...)`, which resolves to `/api/<functionName>` in this build. None of those routes exist in `api/` — only the six tenant/waitlist routes do. So the extractor buttons currently 404 against Vercel. The logic exists in `base44/functions/`, but it is unreachable from the Vercel build.

Routes the extractors need:
- `extractCproRecords` (contacts, chunked)
- `extractInvByOffsets` (inventory, offset-seek)
- `streamParseDbf` (generic chunked DBF)
- `extractTpsContacts` (TPS contacts)
- `extractCuauxCatalog` (CUAUX catalog)
- plus `probeRecordLayout` / `analyzeDbfFields` for re-probing layout drift

**Sequence for the re-run:**
- [ ] Port the extractor routes to `api/` (Node, service role key, chunked base64 in)
- [ ] Get fresh DBF files from the owner
- [ ] Re-probe the layouts — a year of activity may have added fields or changed record length
- [ ] Clear stale rows from `inventory_items` / `cpro_contacts` (scoped by `migration_session_id`, or truncate)
- [ ] Re-run extraction and confirm counts
- [ ] Export via `/excel-export` for delivery

**Note:** the Excel export already reads Supabase directly, so it needs no changes for the re-run.