# VORWIK Web (`vorvik-web`)

Next.js 15 App Router frontend for **VORWIK PMS** — combining a 6-page public hospitality marketing site (`/`, `/features`, `/modules`, `/architecture`, `/pricing`, `/security`) with a 10-module multi-property Hotel PMS staff workspace (`/overview`, `/reservations`, `/front-desk`, `/rooms`, `/housekeeping`, `/guests`, `/billing`, `/analytics`, `/staff`, `/settings`).

## Related Repositories
- **`vorvik-web`** (this repo) — Next.js 15 frontend (Vercel / Docker standalone).
- **`vorvik-services`** — 7 FastAPI microservices, Nginx API Gateway, Celery workers, PostgreSQL 16, Redis 7, Redpanda (Kafka), and SeaweedFS (S3).
- **`vorvik-infra`** — Terraform AWS EKS/RDS/ElastiCache/S3 blueprint, Kubernetes Helm chart, Argo CD GitOps, and OpenTelemetry/Prometheus/Grafana observability.

## Local Development
```bash
cp .env.example .env.local
npm install
npm run dev
```
Open `http://localhost:3000/` (Landing Page) or `http://localhost:3000/overview` (PMS Workspace).

## Deploy to Vercel (Recommended for Frontend)
1. Import `vorvik-web` in Vercel.
2. Add environment variable:
   - `NEXT_PUBLIC_API_URL=https://api.yourdomain.com/api/v1`
3. Deploy — Next.js App Router + static marketing pages build automatically.

## Deploy via Docker
```bash
docker build --build-arg NEXT_PUBLIC_API_URL=https://api.yourdomain.com/api/v1 -t vorvik-web .
docker run -p 3000:3000 vorvik-web
```
