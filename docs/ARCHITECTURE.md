# IVF Hospital Website — Architecture Document

**Project:** Accessible + World-Class IVF Hospital Website  
**Stack:** Next.js (Frontend + Admin) · FastAPI (Backend) · PostgreSQL (Railway) · Cloudflare R2 (Images)  
**Scope:** Single centre · Dynamic CMS · Admin panel  
**Team:** 3 people · Page-wise end-to-end ownership (after a shared foundation phase)  
**Version:** 5.0 · October 2026

---

## 0. What changed from v4.0 → v5.0

| Area | Change |
| --- | --- |
| **Removed Pricing & Packages** | Completely removed `Package`, `FinancePartner`, `/cost`, `/insurance-emi`, EMI fields, and `price_seen` logic across the database, API, admin panel, and public pages. |
| **Removed Doctors & Team** | Completely removed the `Doctor` model, `/doctors` and `/doctors/[slug]` routes, `Physician` JSON-LD, and doctor relationships from Treatments, BlogPosts, and Enquiries. Blog authorship defaults to "Hospital Editorial / Clinical Team". |
| **Simplified Roles** | Removed `enquiry_handler`. v1 launches strictly with the `admin` role (`User.role = 'admin'`). The schema and publishing workflow retain optional support for a future `editor` role (`draft` / `pending_changes`), but in v1 the admin is the sole user and publisher. |
| **Email-Based Booking / Contact** | Streamlined `Enquiry` into a standard email-based contact & appointment request flow. When a visitor submits the form, FastAPI saves the inquiry, sends an **automated acknowledgment email** to the patient (if email is provided), and sends a notification email to the hospital team so staff can reach out to them directly. Removed manual phone-logging endpoints (`POST /enquiries/manual`). |
| **Medical Review Attribute** | Replaced `reviewed_by_doctor_id` (FK) with a simple boolean `clinical_review_verified` + `last_reviewed_at` timestamp confirmed by the Admin before publishing medical content, ensuring no individual doctor names are required or displayed. |
| **Rebalanced 3-Person Ownership** | Rebalanced pages and models across Person A, Person B, and Person C now that Doctors and Packages are removed, ensuring all 3 developers still get a complete full-stack slice. |

---

## 1. Goals & Constraints

### Business Goals
- Attract both middle-class families and affluent patients by showcasing world-class clinical standards, advanced embryology labs, ethical care, and a welcoming, dignified environment.
- Build trust through clinical transparency, real patient stories, verified success rates, and an open tour of the hospital facility.
- Convert visitors into inquiries via a simple email-based contact/booking form (with automated email confirmation), alongside WhatsApp and phone call buttons.
- Allow hospital administrators to easily manage treatments, FAQs, patient stories, success rates, blog articles, static pages, and incoming inquiries.

### Technical Goals
- Fast, mobile-first, accessible public site (Core Web Vitals).
- SEO-first structure with proper schema markup (`MedicalOrganization`, `MedicalProcedure`, `FAQPage`, `BreadcrumbList`).
- Clean separation between public site and admin panel.
- Content fully manageable via admin (no code deploys for text/images).
- Secure, privacy-conscious inquiry handling with automated email notifications.

### Constraints
- Single physical centre (no multi-location complexity).
- No individual doctor profiles or pricing/package tables displayed on the site.
- Small team of 3: prefer simple, maintainable architecture over over-engineering.
- Medical content must be accurate and compliant (ART Act visibility, no exaggerated claims).
- Team goal includes learning full-stack by owning features end to end after a shared Foundation Phase.

---

## 2. High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        Users / Patients                     │
└─────────────────────┬───────────────────┬───────────────────┘
                      │                   │
                      ▼                   ▼
            ┌─────────────────┐   ┌─────────────────┐
            │  Public Website │   │   Admin Panel   │
            │   (Next.js)     │   │    (Next.js)    │
            └────────┬────────┘   └────────┬────────┘
                     │  server fetch       │  browser fetch (cookies)
                     └──────────┬──────────┘
                                ▼
                     ┌─────────────────────┐
                     │   FastAPI Backend   │   api.yourdomain.com
                     │  (Auth, Business    │   (same site as the web app)
                     │   Logic, CRUD)      │
                     └───┬─────────┬───────┘
                         │         │ after publish:
                         │         └──────────► POST /api/revalidate (Next.js)
        ┌────────────────┼───────────────────┐
        ▼                ▼                   ▼
   PostgreSQL       Cloudflare R2        External
   (Railway)        (images / media)     (Email: Auto-reply + Staff alert,
                                          Turnstile, Sentry)
```

### Key Decisions
- **Monorepo** (single repo, two apps plus shared packages).
- **Next.js App Router** for both public site and admin (route groups).
- **FastAPI** is the single source of truth for data and business logic.
- **PostgreSQL on Railway** for relational data.
- **Cloudflare R2** for images and documents (S3-compatible, zero egress fees). Videos are YouTube/Vimeo embeds in v1.
- API on a subdomain of the same site (`api.yourdomain.com` with `www.yourdomain.com`) so httpOnly cookies work without cross-site issues.
- Public pages are server-rendered with ISR; on-demand revalidation is triggered by FastAPI after every publish.
- **Admin-only v1:** Only the `admin` role is used in v1 (with future-ready support for an `editor` role if needed later).

---

## 3. Technology Stack

| Layer | Technology | Notes |
| --- | --- | --- |
| Frontend (Public) | Next.js 15 (App Router) + TypeScript + Tailwind + shadcn/ui | Server Components preferred; explicit cache wrapper for ISR |
| Admin UI | Same Next.js app (route group `/admin`) | Protected by auth |
| Backend | FastAPI + Pydantic v2 + SQLAlchemy 2.0 (async) | Deployed on Railway |
| Migrations | Alembic | Single linear history (Section 12) |
| Database | PostgreSQL (Railway) | UUID primary keys |
| Auth | Short-lived JWT access + rotating refresh token in httpOnly Secure cookies | Admin area only; refresh tokens stored hashed; CSRF protection (Section 8) |
| API client | `openapi-typescript` + `openapi-fetch`, generated into `packages/api-client` | CI fails if stale |
| Rich text | Tiptap (JSON) in admin, sanitized on save, rendered server-side | Decision in Section 15 |
| File Storage | Cloudflare R2 | Images and documents |
| Spam protection | Cloudflare Turnstile + honeypot + rate limiting | On public forms; limits stored in `RateLimitBucket` table |
| Email Notifications | Resend or AWS SES (sent via FastAPI `BackgroundTasks`) | Sends 1) Automated reply email to visitor, 2) Alert email to hospital |
| WhatsApp | Click-to-chat deep link now, Business API later | Primary quick-contact channel in India |
| SEO | Next.js Metadata API + JSON-LD | `MedicalOrganization`, `MedicalProcedure`, `FAQPage`, `BreadcrumbList` |
| Observability | Sentry (web + api), structured logs, uptime check | |
| CI | GitHub Actions: lint, typecheck, pytest, build, OpenAPI-drift check, migration-head check | |
| Deployment | Frontend: Vercel · Backend + DB: Railway · Media: Cloudflare R2 | |

---

## 4. Repository & Folder Structure

```
ivf-hospital/
├── apps/
│   ├── web/                     # Next.js (public + admin)
│   │   ├── app/
│   │   │   ├── (public)/        # Public route group
│   │   │   │   ├── page.tsx                 # Homepage (built last)
│   │   │   │   ├── about/
│   │   │   │   ├── treatments/              # hub + [slug]
│   │   │   │   ├── second-opinion/
│   │   │   │   ├── success-stories/         # list + [slug]
│   │   │   │   ├── success-rates/
│   │   │   │   ├── facility/
│   │   │   │   ├── blog/                    # list + [slug]
│   │   │   │   ├── faqs/
│   │   │   │   ├── book-appointment/        # email contact/booking form, contact details & map
│   │   │   │   ├── privacy-policy/
│   │   │   │   ├── terms/
│   │   │   │   └── ...
│   │   │   ├── admin/           # Admin (protected)
│   │   │   │   ├── layout.tsx               # shared shell, sidebar
│   │   │   │   ├── page.tsx                 # Dashboard & Inquiries overview
│   │   │   │   ├── change-password/         # Forced first-login password change
│   │   │   │   ├── treatments/ faqs/ stats/
│   │   │   │   ├── stories/ success-rates/ pages/ media/
│   │   │   │   ├── enquiries/ blog/ settings/ users/ audit-log/
│   │   │   ├── api/
│   │   │   │   ├── revalidate/route.ts      # called by FastAPI after publish
│   │   │   │   └── preview/route.ts         # admin preview of unpublished content
│   │   │   └── layout.tsx
│   │   ├── components/                      # shared UI (design system)
│   │   ├── lib/
│   │   └── ...
│   └── api/                     # FastAPI
│       ├── app/
│       │   ├── main.py          # only wires routers and middleware
│       │   ├── cli.py           # create-admin, reset-password, retry-notifications, publish-scheduled, purge-expired-enquiries
│       │   ├── core/            # config, security, deps, errors, rate limiting
│       │   ├── models/          # SQLAlchemy models (one file per entity)
│       │   ├── schemas/         # Pydantic models (one file per entity)
│       │   ├── api/v1/          # routers: treatments, stories, enquiries, ...
│       │   └── services/        # publishing, revalidation, media, notifications (email)
│       ├── migrations/          # Alembic
│       ├── tests/
│       └── ...
├── packages/
│   └── api-client/              # generated TypeScript client (do not edit by hand)
├── .github/workflows/           # CI
└── docs/
    └── ARCHITECTURE.md          # This file
```

---

## 5. Page Inventory

| Route | Purpose | Owner | Data source | Phase |
| --- | --- | --- | --- | --- |
| `/` | Home: hero, stats, journey chooser, featured treatments, facility highlight, stories, contact/booking form | A (last) | `SiteStat`, others | 1 |
| `/book-appointment` | Email-based appointment/contact form (with auto-reply), hospital address, map, OPD timings, WhatsApp/call | A | `Enquiry`, `SiteSettings` | 1 |
| `/blog`, `/blog/[slug]` | Knowledge hub & fertility awareness articles | A | `BlogPost` | 1 |
| `/treatments`, `/treatments/[slug]` | Hub and dynamic template for all fertility treatments | B | `Treatment`, `FAQ` | 1 |
| `/second-opinion` | Dedicated guidance page for patients after failed cycles or recurrent loss | B | `Page` | 1 |
| `/faqs` | Global FAQs categorized by topic | B | `FAQ` | 1 |
| `/success-stories`, `/success-stories/[slug]` | Consent-verified patient stories & video testimonials | C | `SuccessStory` | 1 |
| `/success-rates` | Age-banded clinical success rates with methodology note | C | `SuccessRate` | 1 |
| `/about` | Hospital story, ethical care philosophy, accreditations | C | `Page`, `SiteSettings` | 1 |
| `/facility` | Advanced embryology lab, private suites, photo/video tour gallery | C | `Page`, `Media` | 1 |
| `/privacy-policy`, `/terms` | Legal pages, editable from admin, versioned | C | `Page`, `PageVersion` | 1 |
| Calculators (ovulation, due date, PCOS) | Search-traffic tools | TBD | static | 2 |
| Fertility self-assessment, international patients | | TBD | | 2 |
| Hindi / regional language | | TBD | translation tables | 2 |

Also required: `sitemap.xml`, `robots.txt`, custom 404, and `generateMetadata` on every public page.

---

## 6. Team Ownership & Foundation Phase

### 6.1 Foundation Phase (all three, together, before splitting)

Indicative length: about two weeks. Nobody starts their own slice until this is done. Each item has a definition of done.

| # | Item | Done when |
| --- | --- | --- |
| 1 | Monorepo skeleton, linting, formatting, pre-commit | All three can run web + api locally from the README |
| 2 | Sitemap locked and structured content blocks written per page type (Section 7.2) | Content spec exists for every page type |
| 3 | Theme and design tokens (colors, type, spacing, radius) in the Tailwind config | No raw hex values in components |
| 4 | Shared layout: navbar, footer, sticky mobile action bar (call + WhatsApp), Button, Section, Card | Used by at least one placeholder page |
| 5 | Database base & initial migration: models base class, UUID PKs, timestamps, soft-delete, pending-change and `lock_version` mixins, all core table skeletons, Alembic | First migration with all core tables applied on a fresh DB (prevents cross-owner FK blocks) |
| 6 | API conventions: response envelope, error format, pagination, validation errors | Documented in `docs/` and used by one endpoint |
| 7 | Auth + admin shell: login, refresh (single-flight lock), logout, `/auth/me`, `/auth/change-password`, `create-admin` and `reset-password` commands, cookie + CSRF handling, role checks, sidebar layout | Admin can log in locally and on staging and see an empty dashboard |
| 8 | Generated API client wired up | Changing a Pydantic schema updates the TS types; CI catches drift |
| 9 | Media pipeline: upload via FastAPI, max-dimension downscale, EXIF strip, R2 storage, media picker component | Admin can upload and reuse an image |
| 10 | Enquiry endpoint + shared `<EnquiryForm source="...">` (consent, Turnstile, honeypot, DB rate limit, hospital notification email + patient automated reply email, scheduled retry job) | Form creates an `Enquiry` row, sends auto-reply to visitor, and emails the clinic |
| 11 | Publishing service (Section 9.2): publish, archive, scheduled publish, pending changes (for future editor role), edit-conflict check, slug redirects, revalidation and dependency map, preview | Publishing a placeholder entity refreshes its public page |
| 12 | CI, Sentry, staging deploy with real domains | Merge to main deploys to staging with working login |
| 13 | Seed script with realistic sample data | Fresh DB can be populated with one command |
| 14 | Basic `Page` and `PageVersion` (privacy policy page only) | Enquiry form records the current privacy policy version |

### 6.2 Balanced Ownership after Foundation

| Person | Public pages | Admin modules | Models / APIs |
| --- | --- | --- | --- |
| **A** | Book Appointment / Contact (`/book-appointment`) · Blog (`/blog`, `/blog/[slug]`) · Homepage (built last) | Enquiries dashboard · Blog · Site Settings · Users · Audit Log | `Enquiry`, `ConversionEvent`, `BlogPost`, `SiteSettings`, `User`, `RefreshToken`, `RateLimitBucket`, `AuditLog` |
| **B** | Treatments hub + detail (`/treatments`, `/treatments/[slug]`) · Second Opinion (`/second-opinion`) · Global FAQs (`/faqs`) | Treatments · FAQs · Site Stats | `Treatment`, `FAQ`, `SiteStat` |
| **C** | Success Stories (`/success-stories`, `/success-stories/[slug]`) · Success Rates (`/success-rates`) · About (`/about`) · Facility (`/facility`) · Privacy & Terms | Stories · Success Rates · Static Pages · Media library | `SuccessStory`, `SuccessRate`, `Page`, `PageVersion`, `SlugRedirect`, `Media` |

### 6.3 Dependencies and build order
- Because all SQLAlchemy table skeletons are migrated in Foundation Item #5, no developer is blocked by another person's database table.
- Build first: `Treatment` API/Admin (B), because `SuccessStory` (C), `FAQ` (B), and `Enquiry` (A) optionally reference a `treatment_id`.
- `Page` and `PageVersion` start as basic versions in Foundation (item 14), because the enquiry form depends on them. C extends them afterwards for `/about`, `/facility`, `/second-opinion`, `/privacy-policy`, and `/terms`.
- Then: the rest of each person's slice, starting with one thin end-to-end page (`table → API → admin form → public page → revalidation`) before adding depth.
- Homepage last: it only composes sections exposed by everyone else's slice.
- Learning rotation: everyone does one code review of another person's slice. Each person implements at least one non-trivial integration (A: auth and automated email flows; B: structured treatment timeline/steps editor and FAQ filtering; C: media pipeline and gallery management).

### 6.4 Shared rules
- Design tokens are the only source of colors and spacing. No custom hex values.
- One file per entity in `models/`, `schemas/`, and `api/v1/`. `main.py` only wires routers.
- Never hand-edit `packages/api-client`.
- Every PR that changes models includes an Alembic migration.
- Every content model uses the shared publishing service. Nobody writes their own publish logic.

---

## 7. Core Data Models (PostgreSQL)

**Conventions:** UUID primary keys; `created_at` / `updated_at` everywhere; soft-delete (`deleted_at`) on content and enquiries. Slugs are unique only among non-deleted rows (`CREATE UNIQUE INDEX ... ON table (slug) WHERE deleted_at IS NULL`).

**Content models** (`Treatment`, `SuccessStory`, `SuccessRate`, `BlogPost`, `FAQ`, `Page`, `SiteStat`) share:
- `status` (`draft` | `in_review` | `published` | `archived`) plus `published_at`. Only the `admin` may set `published` or `archived`. `archived` hides the item immediately without deleting it.
- `pending_changes` (JSON, nullable): stores draft edits to an already-published item (ready for when a future `editor` role is enabled). When the `admin` edits a published item directly, changes can be applied immediately or saved as a scheduled change.
- `pending_changes_approved` (bool, default `false`): set to `true` when changes are scheduled with a future `scheduled_publish_at`.
- `lock_version` (int, default `1`): increases by $1$ on every save. Used to block conflicting concurrent edits (Section 9.2).
- `scheduled_publish_at` (datetime, nullable): an approved item or change that goes live at a set time (Section 9.2).

**Medical content** (`Treatment`, `SuccessStory`, `SuccessRate`, `BlogPost`, `FAQ`, and `Page` rows marked `is_medical`) carries `clinical_review_verified` (bool, default `false`) and `last_reviewed_at` (datetime). Both are required every time medical content is published, confirming the hospital's clinical team has verified the copy (without displaying individual doctor names).

**Legal content** (`Page` rows marked `is_legal`, such as Privacy and Terms) carries `legal_reviewed_by` (text) and `legal_reviewed_at`. Both are required every time a legal page is published.

```
User                    # Admin users (v1 uses 'admin'; 'editor' supported for future use)
├── id, email, hashed_password, role (admin | editor)
├── is_active, must_change_password, last_login_at, created_at

RefreshToken            # Lets login sessions rotate and be revoked
├── id, user_id (FK), token_hash, session_started_at, expires_at, last_used_at, revoked_at, created_at
                        # session_started_at is copied forward on rotation to enforce the 8-hour max session limit

RateLimitBucket         # PostgreSQL UNLOGGED table for per-IP rate limiting across instances
├── key (PK, e.g. "enquiry:ip_hash"), count, expires_at

SiteSettings            # Singleton
├── phone, whatsapp, email, address, map_embed, opd_timings
├── social_links (JSON), logo_media_id, favicon_media_id, seo_defaults
├── art_registration_no, accreditations (JSON: name, number, badge_media_id)

SiteStat                # Home/About counters and trust badges
├── id, label, value, note, source_note, last_verified_at
├── order, status, pending_changes, pending_changes_approved, scheduled_publish_at, lock_version

Page                    # Generic static pages: privacy, terms, about, facility, second-opinion
├── id, slug, title, body (rich text JSON), sections (JSON, optional)
├── gallery_media_ids (array, optional; used by /facility)
├── version (int, increments by 1 on each publish), is_medical, is_legal
├── clinical_review_verified (bool), last_reviewed_at
├── legal_reviewed_by, legal_reviewed_at
├── meta_title, meta_description, status, pending_changes, pending_changes_approved, scheduled_publish_at, lock_version

PageVersion             # Keeps the exact text of every published version
├── id, page_id (FK), version, title, body, published_at
                        # Enquiry.consent_policy_version points at the privacy page's version

SlugRedirect            # Keeps old links working after a slug change; UNIQUE (entity_type, old_slug)
├── id, entity_type, old_slug, new_slug, created_at

Treatment
├── id, slug, title, short_description, featured_media_id, icon, order
├── who_its_for (JSON list: title, text)
├── process_steps (JSON list: step_no, title, description, duration)
├── body (rich text JSON)
├── meta_title, meta_description
├── clinical_review_verified (bool), last_reviewed_at
├── status, pending_changes, pending_changes_approved, scheduled_publish_at, lock_version

SuccessStory
├── id, slug, title, patient_names (optional), content
├── treatment_id (FK, optional), featured_media_id, video_url (embed link)
├── consent_obtained (bool, required), consent_date, consent_note
├── consent_withdrawn_at, consent_withdrawn_recorded_by (User FK), video_removal_confirmed_at
├── clinical_review_verified (bool), last_reviewed_at
├── is_featured, published_at, status, pending_changes, pending_changes_approved, scheduled_publish_at, lock_version

SuccessRate
├── id, label, age_band, metric (e.g. clinical pregnancy per transfer)
├── value, denominator_note, period, method_note
├── clinical_review_verified (bool), last_reviewed_at
├── status, pending_changes, pending_changes_approved, scheduled_publish_at, lock_version

BlogPost
├── id, slug, title, excerpt, content (rich text JSON)
├── cover_media_id, category
├── clinical_review_verified (bool), last_reviewed_at
├── meta_title, meta_description, published_at, status, pending_changes, pending_changes_approved, scheduled_publish_at, lock_version

FAQ
├── id, question, answer, category (general | process | ...)
├── treatment_id (FK, nullable: null means global)
├── clinical_review_verified (bool), last_reviewed_at
├── order, status, pending_changes, pending_changes_approved, scheduled_publish_at, lock_version

Enquiry                 # Email-based contact & appointment request
├── id, type (appointment_request | callback | general | consent_withdrawal)
├── name, phone, email (required for email booking confirmation), preferred_language
├── preferred_date, preferred_time (optional; request only, not a confirmed slot)
├── treatment_id (FK, optional)
├── message                                # free text: may contain sensitive details
├── status (new | contacted | visited | closed | spam)
├── notes (internal admin notes when following up)
├── source_page, utm (JSON)
├── consent_given_at, consent_policy_version
├── anonymized_at
├── staff_notification_status (pending | sent | failed)
├── auto_reply_status (pending | sent | failed | skipped)
├── notification_attempts (int, default 0), last_notification_error (text, nullable), notified_at
├── created_at, updated_at

ConversionEvent         # Anonymous count of WhatsApp / call clicks
├── id, channel (whatsapp | phone), source_page, created_at

AuditLog
├── id, actor_id, action (view | create | update | delete | export | publish | approve | archive | withdraw_consent | logout_all)
├── entity, entity_id, at, ip (optional)

Media
├── id, filename, url, key (R2 object key), kind (image | document)
├── alt_text (required for images), mime_type, size, width, height
├── uploaded_by, created_at
```

`url` stores the public R2 or custom-domain URL. `key` stores the object key for deletion and management. A `Media` file cannot be deleted while any content references it (checked across FK columns, `gallery_media_ids`, Tiptap rich-text JSON, and `pending_changes` JSON); the API returns `409 Conflict` instead.

### 7.1 Translation readiness (decide now, build later)

Phase 1 is English-only. Use `next-intl` for UI strings from day one. Keep slugs locale-independent. When Hindi is added, put translatable fields in `<model>_translation` tables rather than duplicating rows.

### 7.2 Structured content blocks (content-first design)

Write content as blocks that map to fields and UI components, not as essays:

| Page type | Blocks |
| --- | --- |
| Treatment | Hero (headline, subhead) · Who it's for (3-5 short items) · Process timeline (steps with title, 2-line description, duration) · Detailed Overview · FAQs (5) · Enquiry CTA |
| Facility | Hero · Lab & Cleanroom Technology highlights · Comfort & Recovery Suites · Categorized Photo Gallery · Enquiry CTA |
| Home | Hero · Journey chooser · Verified Hospital Stats · Featured Treatments · World-Class Lab & Facility highlight · Patient Stories · Contact / Appointment Request Form |

---

## 8. API Design (FastAPI)

**Base:** `/api/v1`

### Conventions
- Success: `{ "data": ..., "meta": { "page", "page_size", "total" } }`
- Error: `{ "error": { "code": "validation_error", "message": "...", "details": [...] } }`
- Pagination via `page` and `page_size`. Filtering via query parameters.
- Public reads only return `status = published` and never expose `pending_changes`.
- **Draft Mode / Preview exception:** When a public `GET` request includes a valid `X-Preview-Secret: {PREVIEW_SECRET}` header (sent by Next.js Server Components when `draftMode().isEnabled` is true), FastAPI returns any non-deleted item regardless of `status` and merges `pending_changes` over the live fields before serializing.
- **Redirects (`SlugRedirect` vs. `archived`):**
  - If a slug is not found on a live item but exists in `SlugRedirect`, the API returns `200` with `{ "redirect": { "to": "/treatments/new-slug", "permanent": true } }` and Next.js calls `permanentRedirect()` (HTTP 308).
  - If an item has `status = archived`, the API returns `200` with `{ "redirect": { "to": "/treatments", "permanent": false } }` pointing to the item's parent list page, and Next.js calls `redirect()` (HTTP 307 temporary redirect).
- Every save and approval sends the item's `lock_version`. If it no longer matches, the API returns `409 Conflict` and the admin UI asks the user to reload.

### Public Endpoints
- `GET /treatments` · `GET /treatments/{slug}`
- `GET /stories` · `GET /stories/{slug}` · `GET /success-rates`
- `GET /blog` · `GET /blog/{slug}`
- `GET /faqs` (optional treatment filter)
- `GET /pages/{slug}` · `GET /stats` · `GET /settings` (public subset)
- `GET /consent-version` (current privacy policy version, fetched by the enquiry form in the browser)
- `POST /enquiries` (consent required with the policy version shown, Turnstile token, rate-limited; rejected with `409 consent_outdated` if the policy has changed)
- `POST /events/click` (rate-limited; records a WhatsApp or call click, no personal data)
- `GET /health`

### Admin Endpoints (protected)
- Full CRUD for all content models and for users (`/users`, admin only).
- `POST /{entity}/{id}/publish`, `POST /{entity}/{id}/archive`, `POST /{entity}/{id}/approve-changes`, `POST /{entity}/{id}/discard-changes`, `DELETE /{entity}/{id}/schedule`.
- *(Future Editor support)*: `POST /{entity}/{id}/submit` (sends draft for admin review) and `GET /review-queue`.
- `POST /stories/{id}/withdraw-consent` (admin only): turns consent off, archives the story, clears `featured_media_id`, `video_url`, and `pending_changes`, deletes unshared story photos from R2, and triggers the video-removal checklist.
- `POST /stories/{id}/confirm-video-removed` (admin only): records `video_removal_confirmed_at = NOW()`.
- `GET /pages/{id}/versions` (admin only): version history of a page.
- `GET /enquiries` (filters, status updates, notes, CSV export for admin)
- `DELETE /enquiries/{id}` (admin only): sets `name = '[Redacted]'`, `phone = '[Redacted]'`, `email = NULL`, `message = NULL`, `notes = NULL`, and `anonymized_at = NOW()`.
- `POST /users/{id}/temporary-password` (admin only): sets a temporary password and `must_change_password = true`.
- `POST /users/{id}/logout-all` (admin only): revokes all of that user's refresh tokens.
- `POST /media/upload` (multipart through FastAPI) · `DELETE /media/{id}`
- `GET/PUT /settings`
- `GET /audit-log` (filter by user and date)
- Auth: `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me`, `POST /auth/change-password`

### Auth and sessions
- Access token (about 15 minutes) and refresh token (rotating, stored hashed in `RefreshToken`) in httpOnly, Secure, SameSite=Lax cookies scoped to the parent domain.
- Frontend API client uses a single-flight mutex lock around `POST /auth/refresh` so concurrent requests on page load do not race-invalidate rotating cookies.
- A session ends after 30 minutes without activity (`NOW() - last_used_at < 30 minutes`), and after 8 hours at most (`NOW() - session_started_at < 8 hours`, where `session_started_at` is copied forward on every refresh token rotation).
- The first admin is created with `python -m app.cli create-admin`. If additional users are added later, they receive a temporary password (`must_change_password = true`), which must be changed on first login via `POST /auth/change-password`. While `must_change_password` is `true`, all other API endpoints return `403 Forbidden` (`code: "password_change_required"`).
- If the admin forgets their own password, it is reset on the server with `python -m app.cli reset-password`.
- Because cookie auth is used, add CSRF protection on state-changing admin requests (double-submit token sent in a custom header).
- CORS: allow only the web origin(s), with credentials.

### Rate limits and spam (public forms)
- `POST /enquiries`: Turnstile + honeypot field + per-IP limits (for example 5 per hour) + basic duplicate detection (same phone/email within a short window).
- Limits are stored in the `RateLimitBucket` database table, not in memory.

---

## 9. Key Flows

### 9.1 Email-Based Booking / Contact Inquiry Flow
1. Visitor fills out the contact/appointment request form on `/book-appointment`, in a modal, or via the shared `<EnquiryForm>` (providing Name, Email, Phone, optional Preferred Date/Time, optional Treatment interest, and Message).
2. Form shows confidentiality copy, a consent checkbox linked to the Privacy Policy, and a note advising visitors not to include sensitive medical history in the message box. The form fetches the current policy version (`GET /consent-version`) and sends it with the submission.
3. Frontend sends `POST /api/v1/enquiries` with the Turnstile token.
4. Backend validates and saves the `Enquiry` row (`status = 'new'`, `consent_given_at`, `consent_policy_version`), then triggers two emails via FastAPI `BackgroundTasks`:
   - **Automated Reply Email to the Visitor (`auto_reply_status`):** Sent to the visitor's `email` thanking them for contacting the hospital, confirming their inquiry/appointment request has been received, and letting them know a hospital representative will reach out to them shortly, along with the hospital's helpline and OPD timings. (Never echoes back their free-text `message`).
   - **Notification Email to the Hospital (`staff_notification_status`):** Sent to `NOTIFY_EMAIL_TO` alerting staff of a new inquiry with the visitor's name, phone, email, and a direct link to view the inquiry in `/admin/enquiries` (never includes the free-text `message` body in the email).
5. If either email fails, the enquiry remains safely saved in the database with `staff_notification_status = failed` or `auto_reply_status = failed`, `notification_attempts` incremented, and `last_notification_error` recorded. The scheduled job (`retry-notifications`) retries failed emails every 5 minutes up to 5 attempts. The admin dashboard highlights any inquiry where `staff_notification_status != 'sent'`.
6. Hospital staff review the inquiry in `/admin/enquiries` (or via their email inbox), contact the person back by phone or email, and update the status (`contacted`, `visited`, `closed`, `spam`) and internal `notes`.
7. WhatsApp and phone buttons remain available across the site as direct contact channels, logging anonymous click counts to `POST /events/click` so the admin dashboard can display total WhatsApp and Call clicks alongside form inquiries.
8. UI copy always frames the form as an "Appointment Request / Contact Inquiry", never a confirmed slot booking.

### 9.2 Content Publishing and Revalidation
1. In v1, the `admin` creates, edits, and publishes content directly in `/admin`. (If an `editor` account is used in the future, their edits save to `status = in_review` or `pending_changes` for the admin to approve).
2. Before publishing medical content, the admin checks the copy (using the Preview button `/api/preview`), ticks `clinical_review_verified = true`, and confirms `last_reviewed_at` (or `legal_reviewed_by` and `legal_reviewed_at` for legal pages). The API refuses to publish a `SuccessStory` without `consent_obtained = true`, or medical/legal content without its verification fields.
3. **Archiving:** The admin can archive any item (`status = archived`). It disappears from the public site immediately and its URL returns a temporary redirect (HTTP 307) to its parent list page.
   **Withdrawing story consent** (`POST /stories/{id}/withdraw-consent`) is a single admin action: consent is turned off, the story is archived and cannot be republished, `featured_media_id`, `video_url`, and `pending_changes` are cleared, image nodes in `content` are scrubbed, its unshared photos are deleted from R2 and `Media`, `consent_withdrawn_at` is recorded, and a checklist reminds the admin to remove the video from YouTube and click `POST /stories/{id}/confirm-video-removed`.
4. **Slug redirects & page versions:** On publish, if a slug changed, a `SlugRedirect` is written (`old_slug` to `new_slug`), flattening any redirect chains. For a `Page`, `version` increments by $1$ and a `PageVersion` snapshot is saved.
5. After commit, FastAPI calls `POST {FRONTEND_URL}/api/revalidate` with `X-Revalidate-Secret` and a list of cache tags.
6. Next.js calls `revalidateTag` for those tags. Public Server Components fetch via a wrapper around `openapi-fetch` that explicitly passes `{ cache: 'force-cache', next: { revalidate: 3600, tags: [...] } }`.
7. Tags: `treatments`, `treatment:{slug}`, `faqs`, `blog`, `blog:{slug}`, `stories`, `success-rates`, `stats`, `settings`, `pages`, `page:{slug}`, `home`.
8. Dependency table (maintained in one place in the API):

| Change | Also refreshes |
| --- | --- |
| Treatment | `treatments`, `treatment:{slug}`, `home` |
| FAQ | `faqs`, its linked `treatment:{slug}` page (if linked) |
| Story, Success Rate, Stat, Settings | Their own tag and `home` (`Settings` also refreshes the root layout) |
| BlogPost | `blog`, `blog:{slug}`, `home` |
| Page | `pages`, `page:{slug}` |
| Slug change | The old slug's tag |
| Archive | Same as a change to that item, plus its list tag |

9. If the revalidation call fails, it is retried 3 times quickly. After that, the 1-hour time-based revalidate (`revalidate: 3600`) keeps pages eventually consistent.

### 9.3 Media (Cloudflare R2)
1. Admin uploads an image via `/admin/media` or an inline picker. Alt text is required.
2. FastAPI validates magic bytes, MIME type, and size, strips EXIF metadata, caps maximum dimensions (max 2400px width) using Pillow, and uploads to R2 with `boto3` / `aioboto3`.
3. The `Media` row stores URL, key, size, and dimensions. Content models reference `media_id` fields (or `gallery_media_ids` on `/facility`).
4. Public site uses `next/image` with the R2 custom domain in `remotePatterns`.
5. Videos are YouTube or Vimeo embeds (privacy-enhanced mode).

---

## 10. Security & Compliance

### Role permissions

In v1, only the `admin` role is actively used. The `editor` role is wired in the permission table below so the clinic can optionally add a content editor in the future without refactoring.

| Capability | admin | editor (future) |
| --- | --- | --- |
| Create / edit content (draft, submit for review) | Yes | Yes |
| Publish, archive, approve or discard edits | Yes | No |
| Set consent, `is_medical`, `clinical_review_verified`, and `is_legal` fields | Yes | No |
| Delete content | Yes | No |
| Upload media | Yes | Yes |
| View / update / export / delete enquiries | Yes | No |
| Site settings, users, audit log | Yes | No |

### Privacy and data handling
- Enquiries hold personal data. Restrict access to `admin`, never log message bodies, and warn visitors on the form not to include sensitive medical history.
- No patient medical records, file uploads, or lab reports in Phase 1.
- Store consent as `consent_given_at` plus `consent_policy_version` pointing at a saved `PageVersion`.
- Audit log records who viewed, changed, published, or exported enquiries and content.
- Retention & Anonymization: `python -m app.cli purge-expired-enquiries` anonymizes closed and spam enquiries after `ENQUIRY_RETENTION_DAYS` by setting `name = '[Redacted]'`, `phone = '[Redacted]'`, `email = NULL`, `message = NULL`, `notes = NULL`, and `anonymized_at = NOW()`. Deleting an enquiry from admin (`DELETE /enquiries/{id}`) performs the same anonymization immediately.
- Neither the staff notification email nor the visitor automated reply email ever contains the visitor's free-text `message`.

### Medical and advertising compliance
- Display the hospital's ART registration number and accreditations (`SiteSettings`) in the footer and `/about`.
- No guaranteed outcomes, no sex-selection content, no unverifiable superlatives ("best", "100% success").
- Success rates are shown only with age band, metric definition, period, and method note.
- Success stories require explicit consent (`consent_obtained = true`) before publishing.
- All medical copy requires `clinical_review_verified = true` and `last_reviewed_at` before publish (API-enforced).

---

## 11. Deployment & Environments

| Environment | Frontend | Backend + DB | Media (R2) | Cookie domain |
| --- | --- | --- | --- | --- |
| Development | `localhost:3000` | `localhost:8000` + local Postgres | Local folder or R2 dev bucket | none (host-only) |
| Staging | `www.yourdomain-staging.com` | `api.yourdomain-staging.com` on Railway staging + DB | R2 staging bucket | `.yourdomain-staging.com` |
| Production | `www.yourdomain.com` | `api.yourdomain.com` on Railway + Railway PostgreSQL | R2 production bucket | `.yourdomain.com` |

Staging uses a separate root domain so the browser never sends production login cookies to staging.

### Backend Environment Variables

```env
DATABASE_URL=postgresql://...          # from Railway Postgres plugin
JWT_SECRET=...
COOKIE_DOMAIN=.yourdomain.com          # empty in local dev
COOKIE_SECURE=true                     # false in local dev
ALLOWED_ORIGINS=https://www.yourdomain.com
FRONTEND_URL=https://www.yourdomain.com
REVALIDATE_SECRET=...                  # shared with Next.js
PREVIEW_SECRET=...                     # shared with Next.js
TURNSTILE_SECRET=...
EMAIL_PROVIDER_KEY=...
EMAIL_FROM_ADDRESS=care@yourdomain.com # sender for visitor auto-reply & staff alerts
NOTIFY_EMAIL_TO=...                    # hospital email(s) that receive new enquiries
ENQUIRY_RETENTION_DAYS=365             # set with the clinic
SENTRY_DSN=...
R2_ACCOUNT_ID=...
R2_ACCESS_KEY_ID=...
R2_SECRET_ACCESS_KEY=...
R2_BUCKET_NAME=...
R2_PUBLIC_URL=https://media.yourdomain.com
```

### Frontend Environment Variables

```env
NEXT_PUBLIC_API_URL=https://api.yourdomain.com
NEXT_PUBLIC_TURNSTILE_SITE_KEY=...
REVALIDATE_SECRET=...
PREVIEW_SECRET=...
SENTRY_DSN=...
```

---

## 12. Engineering Practices

- **Alembic:** one migration per PR that touches models. Single linear history; CI fails if there is more than one migration head.
- **Generated API client:** CI regenerates the TypeScript client from the OpenAPI schema and fails if the committed output differs.
- **Tests (minimum):** pytest for auth, role permissions, publish rules (story consent, `clinical_review_verified`, `is_legal`), slug redirects (chain flattening and loop prevention), consent version pointing at a saved `PageVersion`, enquiry creation + automated reply email + staff notification email + retry cap, rate limiting, revalidation calls, `X-Preview-Secret` draft merging, edit conflicts (`lock_version`), archive temporary redirects (307), enquiry anonymization (`'[Redacted]'`), and session 30-min idle / 8-hour max timeout.
- **CI (GitHub Actions):** lint, typecheck, pytest, Next.js build, OpenAPI drift, migration-head check.

---

## 13. Next Immediate Steps

1. Review this v5.0 document together and confirm Sections 5, 6, and 7.
2. Run the Foundation Phase (Section 6.1) as a team, ending with all core tables migrated and a working staging deploy.
3. Write structured content blocks (Section 7.2) for every page type, then lock theme and wireframes.
4. Each person starts their slice with one thin end-to-end page:
   - **A:** Enquiry contact flow (with automated reply email + staff notification) and admin dashboard, then Settings, Users, Blog.
   - **B:** Treatments (model, admin, hub, one detail page), then FAQs, Second Opinion, Site Stats.
   - **C:** Success Stories (model, admin, list, detail), then Success Rates, Static Pages (`/about`, `/facility`, `/privacy-policy`, `/terms`), Media library.
5. Gather real facility photos and clinically verified content in parallel after the theme is chosen.
6. Build the Homepage last, then do a hardening pass: SEO, accessibility, performance, security review, clinical and compliance review, and launch checklist.