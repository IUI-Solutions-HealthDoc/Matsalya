# Matsalya — IVF Hospital Website

> **Accessible + World-Class IVF Hospital Website**  
> Monorepo containing the Next.js public website & admin panel, FastAPI backend, and shared TypeScript API client.

For complete architectural specifications, compliance details, and database schema, see **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)**.

---

## 🛠️ Technology Stack

| Layer | Technology | Key Details |
| :--- | :--- | :--- |
| **Frontend & Admin** | Next.js 15 (App Router), TypeScript, Tailwind CSS, shadcn/ui | Server Components, ISR caching, route groups `(public)` & `admin` |
| **Backend** | FastAPI, Pydantic v2, SQLAlchemy 2.0 (async) | RESTful API on `/api/v1`, OpenAPI docs at `/docs` |
| **Database** | PostgreSQL (Railway) | UUID PKs, Alembic migrations, soft deletes |
| **Object Storage** | Cloudflare R2 (S3-compatible) | EXIF-stripped, downscaled WebP/JPEG images |
| **API Client** | `openapi-typescript` + `openapi-fetch` | Machine-generated types in `packages/api-client` |
| **Auth** | Short-lived JWT + Rotating Refresh Tokens | `httpOnly`, `Secure`, `SameSite=Lax` cookies, CSRF Origin check |

---

## 📁 Repository Structure

```text
Matsalya/
├── apps/
│   ├── web/                     # Next.js 15 frontend (Public site + Admin panel)
│   │   ├── app/
│   │   │   ├── (public)/        # Public routes: /, /treatments, /success-stories, /facility, etc.
│   │   │   ├── admin/           # Protected admin CMS: /admin/enquiries, /admin/treatments, etc.
│   │   │   └── api/             # Next.js route handlers (/api/revalidate)
│   │   ├── components/          # Design system & shared components (<EnquiryForm>, etc.)
│   │   └── lib/                 # Fetch wrapper and client utilities
│   │
│   └── api/                     # FastAPI backend
│       ├── app/
│       │   ├── api/v1/          # Modular API routers (1 file per domain)
│       │   ├── core/            # Config, security, database session, error handling
│       │   ├── models/          # SQLAlchemy async models (1 file per entity)
│       │   ├── schemas/         # Pydantic schemas (1 file per entity)
│       │   ├── services/        # Business logic: publishing, emails, media, revalidation
│       │   ├── cli.py           # CLI commands (create-admin, seed, retry-notifications)
│       │   └── main.py          # FastAPI application entry point
│       └── migrations/          # Alembic database migration scripts
│
├── packages/
│   └── api-client/              # Auto-generated TypeScript API client (do not edit by hand)
├── docs/
│   └── ARCHITECTURE.md          # Architecture Document v5.0
├── .github/workflows/           # CI/CD workflows (GitHub Actions)
└── Makefile                     # Monorepo command runner
```

---

## 🚀 Getting Started (Local Development)

### 1. Prerequisites
- **Node.js**: `v20.x` or higher & `npm`
- **Python**: `3.11` or higher
- **PostgreSQL**: Local instance or Railway PostgreSQL connection string
- **Docker & Docker Compose**: For local MinIO object storage (emulates Cloudflare R2 without cloud credentials)
- **Make**: (Optional, but recommended)

---

### 2. Local Media Storage (Docker MinIO)

You do **not** need actual Cloudflare R2 credentials for local development. We emulate R2 locally using **MinIO**, which is 100% S3-compatible:

```bash
# Start MinIO server and auto-create the bucket
npm run docker:up
# Or: docker compose up -d
```

- **MinIO S3 API**: `http://localhost:9000` (used by FastAPI)
- **MinIO Web Console**: `http://localhost:9001` (browse buckets and view uploaded media)
  - **Username**: `minioadmin`
  - **Password**: `minioadmin`

---

### 3. Environment Configuration

#### A. Backend Setup (`apps/api/.env`)
Create `apps/api/.env`:
```env
DATABASE_URL=postgresql+asyncpg://postgres:postgres@localhost:5432/matsalya
JWT_SECRET=local-dev-jwt-secret-min-32-chars-long!
COOKIE_DOMAIN=
COOKIE_SECURE=false
ALLOWED_ORIGINS=http://localhost:3000
FRONTEND_URL=http://localhost:3000
REVALIDATE_SECRET=local-revalidate-secret
TURNSTILE_SECRET=1x0000000000000000000000000000000AA
EMAIL_PROVIDER_KEY=mock-key
EMAIL_FROM_ADDRESS=care@matsalya.local
NOTIFY_EMAIL_TO=hospital-inbox@matsalya.local
ENQUIRY_RETENTION_DAYS=365

# Media Storage: Local Docker MinIO (100% S3-compatible with Cloudflare R2)
S3_ENDPOINT_URL=http://localhost:9000
R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=minioadmin
R2_SECRET_ACCESS_KEY=minioadmin
R2_BUCKET_NAME=matsalya-media
R2_PUBLIC_URL=http://localhost:9000/matsalya-media
```

> **Note for Staging/Production:** To switch to real Cloudflare R2, simply set `S3_ENDPOINT_URL=` (leave blank) and provide your Cloudflare `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, and `R2_PUBLIC_URL`. Zero code changes required!

#### B. Frontend Setup (`apps/web/.env.local`)
Create `apps/web/.env.local`:
```env
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_TURNSTILE_SITE_KEY=1x00000000000000000000AA
REVALIDATE_SECRET=local-revalidate-secret
```

---

### 3. Installation & Database Setup

Using the root **`Makefile`**:

```bash
# 1. Install dependencies for both web and api
cd apps/web && npm install
cd apps/api && pip install -r requirements.txt -c constraints.txt
cd packages/api-client && npm install

# 2. Run initial database migrations (also creates the fixed pages: About, Facility,
#    Second Opinion, Privacy Policy, Terms)
npm run db:migrate

# 3. Create the initial admin account
npm run cli:admin

# 4. (Optional) Populate database with realistic sample data
npm run db:seed
```

---

### 4. Running the Development Servers

Run the frontend and backend in separate terminal tabs:

```bash
# Terminal 1: Frontend (Next.js) -> http://localhost:3000
npm run dev:web

# Terminal 2: Backend (FastAPI)  -> http://localhost:8000 (Swagger docs at /docs)
npm run dev:api
```

---

## 🧰 Useful NPM Commands

All monorepo developer tasks can be run cross-platform from the repository root:

| Command | Description |
| :--- | :--- |
| `npm run dev:web` | Start Next.js development server (`localhost:3000`) |
| `npm run dev:api` | Start FastAPI development server (`localhost:8000`) |
| `npm run db:migrate` | Apply latest Alembic database migrations (creates the fixed pages on a new database) |
| `npm run db:seed` | Populate database with sample development records |
| `npm run cli:admin` | Interactive CLI to create the initial admin user |
| `npm run test` | Run backend and frontend test suites |
| `npm run lint` | Run linter across both backend and frontend |
| `npm run format` | Automatically format codebases |
| `npm run generate-client` | Extract OpenAPI schema from FastAPI and update TypeScript client |
| `npm run docker:up` | Start MinIO local object storage container |
| `npm run docker:down` | Stop local Docker services |

<details>
<summary><b>Manual Commands (without Make)</b></summary>

```bash
# Web
cd apps/web
npm install
npm run dev

# API
cd apps/api
python -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate
pip install -r requirements.txt -c constraints.txt  # exact versions, same as CI
alembic upgrade head
uvicorn app.main:app --reload --port 8000

# Generate API Client (commit the result; CI fails if it is out of date)
cd packages/api-client && npm install && cd ../..
cd apps/api && python -c "import json; from app.main import app; print(json.dumps(app.openapi(), indent=2))" > ../../packages/api-client/openapi.json
cd ../../packages/api-client && npx openapi-typescript openapi.json -o src/schema.d.ts
```
</details>

---

## 👥 3-Person Team Ownership

After the shared **Foundation Phase** (skeleton, DB base migration, auth shell, media pipeline, enquiry flow), features are divided end-to-end:

| Developer | Public Pages | Admin Modules | Backend Models & APIs |
| :--- | :--- | :--- | :--- |
| **Person A** | `/book-appointment`<br>`/blog`, `/blog/[slug]`<br>`/` (Homepage - built last) | Enquiries Dashboard<br>Blog CMS<br>Site Settings & Users<br>Audit Log | `Enquiry`, `ConversionEvent`, `BlogPost`, `SiteSettings`, `User`, `RefreshToken`, `RateLimitBucket`, `AuditLog` |
| **Person B** | `/treatments`, `/treatments/[slug]`<br>`/second-opinion`<br>`/faqs` | Treatments CMS<br>FAQs CMS<br>Site Stats CMS | `Treatment`, `FAQ`, `SiteStat` |
| **Person C** | `/success-stories`, `/success-stories/[slug]`<br>`/success-rates`<br>`/about`, `/facility`<br>`/privacy-policy`, `/terms` | Stories CMS<br>Success Rates CMS<br>Static Pages CMS<br>Media Library | `SuccessStory`, `SuccessRate`, `Page`, `PageVersion`, `SlugRedirect`, `Media` |

---

## 🌿 Git & Collaboration Rules

1. **1 Feature = 1 Branch = 1 Pull Request (PR):**
   - Never combine multiple features into a single branch or PR.
   - Branch naming convention: `feat/<feature-name>`, `fix/<bug-name>`, or `refactor/<target>`.
   - Example: `git checkout -b feat/treatment-timeline-editor`.
2. **Never edit `packages/api-client` manually:**
   - Always update Pydantic models in `apps/api/app/schemas/` and run `npm run generate-client` (or `python scripts/generate_client.py`).
3. **Database Migrations:**
   - Every pull request that modifies models in `apps/api/app/models/` must include a corresponding Alembic migration.
   - Maintain a single linear migration history (no multiple heads).
4. **Publishing Service:**
   - All content models must use the shared publishing service (`apps/api/app/services/publishing.py`). Do not write custom ad-hoc publish routes.
5. **Design System:**
   - Use Tailwind design tokens and shared components (`components/ui/*`). No hardcoded raw hex colors in components.

---

## ☁️ Deployment Overview

| App | Platform | Configuration |
| :--- | :--- | :--- |
| **Frontend (`apps/web`)** | **Vercel** | Set Root Directory to `apps/web`. Deploys to `www.yourdomain.com`. |
| **Backend (`apps/api`)** | **Railway** | Set Root Directory to `apps/api`. Deploys to `api.yourdomain.com`. |
| **Database** | **Railway PostgreSQL** | Managed Postgres with automated backups. |
| **Storage** | **Cloudflare R2** | Zero-egress media bucket mapped to `media.yourdomain.com`. |
