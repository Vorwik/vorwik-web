# VORWIK Web (`vorvik-web`)

[![CI/CD](https://github.com/Vorwik/vorvik-web/actions/workflows/ci.yml/badge.svg)](https://github.com/Vorwik/vorvik-web/actions/workflows/ci.yml)

**Next.js 15 App Router** web platform for **VORWIK PMS** — a multi-tenant Hotel Property Management System crafted in a calm green light hospitality aesthetic (`#F8F7F3` surface, `#575F45` olive primary, `#ECF0E4` accents, `Inter` + `JetBrains Mono`).

---

## Multi-Repository Architecture

| Repository | Purpose | Stack |
| :--- | :--- | :--- |
| **[Vorwik/vorvik-web](https://github.com/Vorwik/vorvik-web)** *(this repo)* | Public marketing site (6 routes) + 10-module Staff PMS | Next.js 15, React 19, TypeScript, Tailwind CSS |
| **[Vorwik/vorvik-services](https://github.com/Vorwik/vorvik-services)** | 7 FastAPI microservices, Nginx Gateway, Kafka, Redis, S3 | Python 3.12, FastAPI, PostgreSQL 16, Redpanda, Celery |
| **[Vorwik/vorvik-mobile](https://github.com/Vorwik/vorvik-mobile)** | Cross-platform Android & Apple iOS staff app | React Native, Expo SDK 54, TypeScript, SecureStore |
| **[Vorwik/vorvik-infra](https://github.com/Vorwik/vorvik-infra)** | Cloud IaC, Kubernetes, GitOps & Observability | Terraform (AWS), Helm, Argo CD, Prometheus, Grafana, OTel |

---

## Application Routes

### Public Hospitality Marketing Site *(No PMS Sidebar)*
- `/` — Home landing page with live interactive dashboard preview, Sign In modal (`identity-service` JWT), and demo booking workflow
- `/features` · `/modules` · `/architecture` · `/pricing` · `/security`

### Live Staff PMS Workspace *(Fixed `100dvh` Desktop Sidebar + Mobile Slide-Over Drawer)*
- `/overview` — Executive KPIs, ADR/RevPAR benchmarks, 7D/30D/90D revenue trend, room readiness
- `/reservations` — Booking lifecycle with idempotency keys & PostgreSQL double-booking conflict handling
- `/front-desk` — Live arrivals, departures, and in-house check-in/out queue
- `/rooms` — Floor & room inventory with occupancy and OOO controls
- `/housekeeping` — Live room turnover & maintenance workflow
- `/guests` — Multi-property Guest CRM profiles & preferences
- `/billing` — Append-only folios, tokenized payment settlement, and **real Private S3 PDF Invoice downloads**
- `/analytics` — Redis-cached portfolio KPIs (`X-Cache: HIT | MISS`)
- `/staff` — RBAC staff directory (`Owner`, `Manager`, `Receptionist`, `Housekeeping`, `Accountant`)
- `/settings` — Property tax, currency, and operational rules

---

## Local Development
```bash
cp .env.example .env.local
npm install
npm run dev
```
- **Landing Page:** `http://localhost:3000/`
- **Staff PMS Workspace:** `http://localhost:3000/overview`
- **Demo / Trial Access:** Create an isolated workspace via `/signup` or request a time-boxed demo account from VORWIK Admin (`/contact`). Do not commit static demo credentials to public repositories.

## Deploy to Vercel (1-Click)
1. Import **`Vorwik/vorvik-web`** in Vercel.
2. Add environment variable: `NEXT_PUBLIC_API_URL=https://api.yourdomain.com/api/v1` (falls back gracefully to interactive Demo mode if no backend is attached yet).
3. Click **Deploy**.

## Deploy via Docker
```bash
docker build --build-arg NEXT_PUBLIC_API_URL=http://localhost:8080/api/v1 -t vorvik-web .
docker run -p 3005:3000 vorvik-web
```
