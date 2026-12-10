# IVF Hospital Website — Architecture Document

**Project:** Affordable + Premium IVF Hospital Website  
**Stack:** Next.js (Frontend + Admin) · FastAPI (Backend) · PostgreSQL (Railway) · Cloudflare R2 (Images)  
**Scope:** Single centre · Dynamic CMS · Admin panel  
**Team:** 3 people · Page-wise end-to-end ownership (after a shared foundation phase)  
**Version:** 5.0 · October 2026

---

## 0. What changed in v5.0 (from v4.0)

| Area | Change |
|------|--------|
| **Packages & pricing** | Removed completely. No Package model, no Cost page, no FinancePartner / Insurance-EMI pages, no price fields, no `price_seen` validation. |
| **Doctors** | Removed and moved to future work. No Doctor model, no `/doctors` pages, no doctor names, no `related_doctors`, no `reviewed_by_doctor_id`. |
| **Review** | No clinical reviewer fields. The admin is solely responsible for checking and publishing all content. Legal reviewer name + date on Privacy and Terms is optional. |
| **Roles** | Three fixed roles: **admin**, **editor** and **enquiry handler** (§10). One role per person; several people can share a role. Access changes only in code. Admins manage staff on the Users page; everyone has a My account page (see Auth below). A "waiting for review" step and the audit log are future work. |
| **Book Your Consultation** | Simplified form on `/contact`, titled "Book Your Consultation". Email is required. Visitor submits → email to the visitor (request received, the hospital will call) + notification email to the clinic → hospital staff call the person. Nothing is booked or confirmed by the form. Only website enquiries are stored; phone calls are handled manually. No callback scheduling, no status workflow beyond basic (new / contacted / closed / spam), no package linkage. |
| **Publishing** | Admin edits, saves as draft, previews, publishes and deletes. FAQ: edit, publish, delete only. No submit / review queue / approve step, no archive, no scheduled publishing. Deleted pages redirect to their list page (HTTP 307). |
| **WhatsApp** | Removed; moved to future work. Only the Call button remains. |
| **Stories & Blog** | Consent withdrawal: the patient calls and the admin deletes the story. Story videos are hidden automatically if removed from YouTube. Blog author defaults to "Clinic medical team", with an optional typed name. |
| **Success Rates** | Removed; moved to future work. |
| **Ownership** | Rebalanced after removals. Treatments and content stay with B; Book Your Consultation form + blog + home with A; stories, about, facility, legal pages with C. |

---

## 1. Goals & Constraints

### Business Goals
- Attract both cost-conscious middle-class and affluent patients with one clinical standard and clear, trustworthy information.
- Build trust through transparency, real stories, facility quality, and clear process explanations.
- Convert research-stage visitors into consultation requests via the Book Your Consultation form and call.
- Allow the clinic admin to manage all content and incoming messages from one panel.

### Technical Goals
- Fast, mobile-first, accessible public site (Core Web Vitals).
- SEO-first structure with proper schema markup.
- Clean separation between public site and admin.
- Content fully manageable via admin (no code deploys for text/images).
- Simple, privacy-conscious contact handling.

### Constraints
- Single physical centre.
- Small team of 3 → prefer simple, maintainable architecture.
- Medical content must be accurate and compliant (ART Act visibility, no exaggerated claims). The admin is solely responsible for checking and publishing all content.
- No public listing of individual doctors or any pricing/packages in this version.
- Team learns full-stack by owning features end-to-end after a shared Foundation Phase.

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
   (Railway)        (images / media)     (Email, Turnstile,
                                          Sentry)
```

### Key Decisions
- Monorepo (single repo, two apps + shared packages).
- Next.js App Router for public site and admin (route groups).
- FastAPI is the single source of truth for data and business logic.
- PostgreSQL on Railway.
- Cloudflare R2 for images and documents. Videos are YouTube/Vimeo embeds in v1.
- API on a same-site subdomain so httpOnly cookies work cleanly.
- Public pages use ISR + on-demand revalidation triggered by FastAPI after every publish.
- **Published content is never taken offline by an edit.** Edits to published rows are saved as a draft in `pending_changes`; the live page stays up until the admin publishes them.
- Three fixed roles: **admin**, **editor**, **enquiry handler** (§10).

---

## 3. Technology Stack

| Layer             | Technology                                                                 | Notes |
|-------------------|----------------------------------------------------------------------------|-------|
| Frontend (Public) | Next.js 15 (App Router) + TypeScript + Tailwind + shadcn/ui                | Server Components preferred; explicit cache wrapper for ISR |
| Admin UI          | Same Next.js app (`/admin` route group)                                    | Protected by auth |
| Backend           | FastAPI + Pydantic v2 + SQLAlchemy 2.0 (async)                             | Railway |
| Migrations        | Alembic                                                                    | Single linear history |
| Database          | PostgreSQL (Railway)                                                       | UUID PKs |
| Auth              | Short-lived JWT access + rotating refresh tokens in httpOnly cookies       | Backed by RefreshToken table; single admin for now |
| API client        | openapi-typescript + openapi-fetch → `packages/api-client`                 | CI fails on drift |
| Rich text         | Tiptap (JSON), sanitized on save, rendered server-side                     | |
| File Storage      | Cloudflare R2                                                              | Images & documents |
| Spam protection   | Cloudflare Turnstile + honeypot + rate limiting (DB-backed)                | |
| Notifications     | Email (Resend/SES or similar) via FastAPI BackgroundTasks                  | Auto-reply to visitor + notify clinic |
| SEO               | Next.js Metadata API + JSON-LD                                             | MedicalOrganization, MedicalProcedure, FAQPage, BreadcrumbList. Each FAQ's FAQPage entry is on one page only: the FAQs page if ticked, otherwise its first published treatment page (slug A–Z) |
| Observability     | Sentry (web + api), structured logs (no PII), uptime check                 | |
| CI                | GitHub Actions: lint, typecheck, pytest, build, OpenAPI-drift, migration-head | |
| Deployment        | Frontend: Vercel (preferred for ISR) · Backend + DB: Railway · Media: R2   | |

**Frontend host note:** Prefer Vercel for reliable ISR + on-demand revalidation. Commercial use almost certainly needs a paid plan.

---

## 4. Repository & Folder Structure

```
ivf-hospital/
├── apps/
│   ├── web/                          # Next.js (public + admin)
│   │   ├── app/
│   │   │   ├── (public)/
│   │   │   │   ├── page.tsx                    # Homepage (built last)
│   │   │   │   ├── about/
│   │   │   │   ├── treatments/                 # hub + [slug]
│   │   │   │   ├── second-opinion/
│   │   │   │   ├── success-stories/            # list + [slug]
│   │   │   │   ├── facility/
│   │   │   │   ├── blog/                       # list + [slug]
│   │   │   │   ├── faqs/
│   │   │   │   ├── contact/                    # Book Your Consultation form
│   │   │   │   ├── privacy-policy/
│   │   │   │   └── terms/
│   │   │   ├── admin/
│   │   │   │   ├── layout.tsx
│   │   │   │   ├── page.tsx                    # Dashboard
│   │   │   │   ├── treatments/ faqs/
│   │   │   │   ├── stories/ blog/
│   │   │   │   ├── enquiries/
│   │   │   │   ├── pages/ media/ settings/
│   │   │   ├── api/
│   │   │   │   ├── revalidate/route.ts
│   │   │   │   └── preview/route.ts
│   │   │   └── layout.tsx
│   │   ├── components/
│   │   ├── lib/
│   │   └── ...
│   └── api/                          # FastAPI
│       ├── app/
│       │   ├── main.py
│       │   ├── cli.py               # create-admin, reset-password, retry-notifications, purge-expired-enquiries
│       │   ├── core/
│       │   ├── models/
│       │   ├── schemas/
│       │   ├── api/v1/
│       │   └── services/            # publishing, revalidation, media, notifications
│       ├── migrations/
│       ├── tests/
│       └── ...
├── packages/
│   └── api-client/                   # generated – do not edit by hand
├── .github/workflows/
└── docs/
    └── ARCHITECTURE.md
```

---

## 5. Page Inventory

| Route | Purpose | Owner | Data source | Phase |
|-------|---------|-------|-------------|-------|
| `/` | Home: hero, stats, journey chooser, featured treatments, stories, Book Your Consultation CTA | A (last) | SiteStat, others | 1 |
| `/contact` | Book Your Consultation form, address, map, timings, call | A | Enquiry, SiteSettings | 1 |
| `/blog`, `/blog/[slug]` | Knowledge hub | A | BlogPost | 1 |
| `/treatments`, `/treatments/[slug]` | Hub + detail pages for each treatment | B | Treatment, FAQ | 1 |
| `/second-opinion` | For patients after failed cycles or recurrent loss | B | Page | 1 |
| `/faqs` | FAQs ticked for the FAQs page | B | FAQ | 1 |
| `/success-stories`, `/success-stories/[slug]` | Consent-verified stories (no doctor names) | C | SuccessStory | 1 |
| `/about` | Why us, philosophy, accreditations, approach | C | Page, SiteSettings | 1 |
| `/facility` | Lab, suites, multi-image tour gallery | C | Page, MediaAttachment | 1 |
| `/privacy-policy`, `/terms` | Versioned legal pages | C | Page, PageVersion | 1 |
| Calculators, self-assessment, international, Hindi | Later | TBD | | 2 |

Also required: `sitemap.xml`, `robots.txt`, custom 404, `generateMetadata` on every public page, Draft Mode preview routes.

**Removed from earlier versions:** `/doctors`, `/cost`, `/insurance-emi`, `/success-rates`, any pricing or package pages, any doctor profile pages.

---

## 6. Team Ownership & Foundation Phase

### 6.1 Foundation Phase (~2 weeks, all three)

Nobody starts a personal slice until these are done.

| # | Item | Owner | Done when |
|---|------|-------|-----------|
| 1 | Monorepo skeleton, lint, format, pre-commit, README | All | All three can run web + api locally |
| 2 | Sitemap locked + structured content blocks per page type | All | Spec exists for every page type |
| 3 | Theme + design tokens in Tailwind | B | No raw hex in components |
| 4 | Shared layout: navbar, footer, sticky mobile bar (Call), Button, Section, Card | B | Used by a placeholder page |
| 5 | DB base + initial migration: base class, UUID PKs, timestamps, soft-delete, pending-change + lock_version mixins, **all core empty tables** | C | First migration applied; B and C can work in parallel |
| 6 | API conventions: response envelope, errors, pagination | A | Documented + used by one endpoint |
| 7 | Auth + admin shell: `create-admin` and `reset-password` CLI, login/refresh/logout/me, cookies, CSRF, sidebar | A | Admin can log in locally and on staging |
| 8 | Generated API client + CI drift check | B | Schema change updates TS types |
| 9 | Media pipeline: upload, EXIF strip, size cap, R2, MediaAttachment, MediaPicker | C | Admin can upload and attach images |
| 10 | Book Your Consultation form (email required) + auto-reply + clinic notification + call click events | A | Form creates Enquiry; visitor gets auto-reply; clinic gets email |
| 11 | Publishing service (draft edits, publish, delete with 307 redirect, slug redirects, revalidation map, preview) | A | Publishing new content and publishing a draft edit both refresh the public page |
| 12 | CI, Sentry, staging deploy on separate root domain | All | Merge to main deploys to staging with working login |
| 13 | Seed script with realistic sample data (the fixed pages themselves come from a migration, see CLAUDE.md rule 21) | C | Fresh DB populated with one command |
| 14 | Basic Privacy Policy page + PageVersion so the Book Your Consultation form can record consent version | C | Form records current privacy version |

### 6.2 Ownership after Foundation

| Person | Public pages | Admin modules | Models / APIs |
|--------|--------------|---------------|---------------|
| **A** | Contact · Blog · Homepage (last) | Enquiries · Blog · Site Settings | Enquiry, ConversionEvent, BlogPost, SiteSettings, User, RefreshToken, RateLimitBucket |
| **B** | Treatments hub + detail · Second Opinion · Global FAQs | Treatments · FAQs · Site Stats | Treatment, FAQ, SiteStat |
| **C** | Success Stories · About · Facility · Privacy & Terms | Stories · Static Pages · Media library | SuccessStory, Page, PageVersion, Media, MediaAttachment, slug_redirects |

### 6.3 Build order
1. Foundation (including empty tables).
2. Treatment (B) and SuccessStory / Page (C) early — they are the main content.
3. Each person ships one thin end-to-end vertical before adding depth.
4. Homepage last.
5. Learning rotation: each person reviews one other slice.

### 6.4 Shared rules
- Design tokens only.
- One file per entity in `models/`, `schemas/`, `api/v1/`.
- Never hand-edit `packages/api-client`.
- Every model-changing PR includes an Alembic migration.
- API enforces: no publish of SuccessStory without `consent_obtained`.

---

## 7. Core Data Models (PostgreSQL)

**Conventions**
- UUID primary keys; `created_at` / `updated_at` everywhere.
- Soft-delete via `deleted_at` on content and enquiries.
- Partial unique indexes on slugs: `WHERE deleted_at IS NULL`.
- Status: `draft` | `published`. There is no archived status; delete is the only way to take content down.
- Content that can be edited after publish uses `pending_changes` (JSONB, a saved draft of edits) + `lock_version`. FAQ and SiteStat have no drafts of edits: their edits go live directly (SiteStat still uses `lock_version`).
- No clinical reviewer fields: the admin is solely responsible for content. Legal pages carry an optional legal reviewer name + date.
- Timezone for clinic-facing datetimes: **IST**.

```
User
├── id, email, hashed_password
├── role                            # admin | editor | enquiry_handler (keys in app/core/permissions.py)
├── is_active
├── last_login_at, created_at

RefreshToken
├── id, user_id (FK)
├── token_hash, expires_at
├── revoked_at, replaced_by_id
├── session_started_at, last_used_at
├── created_at, user_agent, ip

SiteSettings                        # Singleton
├── phone, email, address, map_embed, opd_timings (IST)
├── social_links (JSON)
├── logo_media_id, favicon_media_id
├── seo_defaults
├── art_registration_no
├── accreditations (JSON: name, number, badge_media_id)

SiteStat                            # edits go live directly (no drafts of edits)
├── id, key (optional, unique among live stats, e.g. "patient-rating")
├── label, value, note, source_note
├── last_verified_at                # set when the value changes or the stat is published
├── order, status, lock_version     # lock_version: 409 if someone else saved first

Page                                # about, facility, second-opinion, privacy, terms
├── id, slug, title
├── body (rich text JSON), sections (JSON by name, optional; e.g. {"steps": [...]} on second-opinion)
├── version (int)
├── is_medical (bool), is_legal (bool)
├── legal_reviewed_by, legal_reviewed_at          # optional, for privacy/terms
├── meta_title, meta_description
├── status, published_at
├── pending_changes (JSONB), lock_version

PageVersion                         # snapshot of legal pages for consent
├── id, page_id, version, title, body, created_at

SlugRedirect
├── id, entity_type, old_slug, new_slug
├── created_at

Treatment
├── id, slug, title, short_description
├── featured_media_id (FK Media)
├── who_its_for (JSON), process_steps (JSON), body (rich text JSON)
├── order, meta_title, meta_description
├── status, published_at
├── pending_changes, lock_version

SuccessStory
├── id, slug, title, patient_names (optional), content
├── treatment_id (FK, optional)
├── featured_media_id, video_url (embed only)
├── consent_obtained (bool, required), consent_date, consent_note
├── is_featured, status, published_at
├── pending_changes, lock_version
# API rejects publish if consent_obtained is false
# Consent withdrawal: the patient calls and the admin deletes the story (Section 9.5)
# No doctor names anywhere on the story

BlogPost
├── id, slug, title, excerpt, content (rich text JSON)
├── cover_media_id, category
├── author_name (optional; shows "Clinic medical team" when empty)
├── meta_title, meta_description
├── status, published_at
├── pending_changes, lock_version

FAQ
├── id, question, answer
├── category (general | process | ...)
├── status                          # no drafts: edits go live directly

FAQPlacement                        # one row per page an FAQ is shown on
├── faq_id (FK, cascade)
├── page (faqs | second-opinion | treatment)
├── treatment_id (FK, restrict; set only when page = treatment, enforced by a check rule)
├── order                           # position on that page (within its category)
└── unique per FAQ and page (two partial unique indexes)

Enquiry                             # Book Your Consultation submission (website only)
├── id
├── name, phone, email (required on the form; the visitor receives an email; emptied when anonymised)
├── preferred_language (optional)
├── message                         # free text – treat as sensitive
├── status (new | contacted | closed | spam)
├── notes (internal)
├── source (website), source_page, utm (JSON)   # only website enquiries are stored
├── consent_given_at, consent_policy_version
├── notified_at, notification_status (pending | sent | failed)
├── notification_attempts, last_notification_error
├── auto_reply_sent_at
├── anonymized_at
├── created_at, updated_at

ConversionEvent                     # Call click attribution
├── id, channel (phone_call)
├── source_page, treatment_slug (optional)
├── created_at

Media
├── id, filename, url, key
├── kind (image | document)
├── alt_text (required for images), mime_type, size, width, height
├── uploaded_by, created_at

MediaAttachment
├── id, media_id (FK, ON DELETE RESTRICT)
├── entity_type, entity_id
├── category, caption, order

RateLimitBucket                     # Unlogged / simple table for shared rate limits
├── key, count, window_start
```

**Image fields** are all Media FKs or MediaAttachment rows.  
**No Doctor model. No Package model. No FinancePartner model. No price fields.**

### 7.1 Publishing rules (enforced by API)

- New content: saved as `draft`, previewed, then `published` by the admin.
- Already-published content: edits are saved as a draft in `pending_changes`; the live row stays published. When the admin publishes, the draft is merged, `lock_version` checked, slug uniqueness re-checked, and revalidation runs.
- FAQ: no draft or preview. The admin edits (changes go live directly), publishes or deletes.
- Delete: soft-deletes the item; its URL returns a temporary redirect (HTTP 307) to its list page.
- SuccessStory cannot be published without `consent_obtained = true`.
- Legal pages (`is_legal`) can record an optional `legal_reviewed_by` + `legal_reviewed_at`; publishing is not blocked without them.
- Public endpoints return only `status = published` and never expose `pending_changes`. Previews read the admin API instead (see 9.4).

### 7.2 Structured content blocks

| Page type | Blocks |
|-----------|--------|
| Treatment | Hero · Who it’s for · Process steps · FAQs · Book Your Consultation CTA |
| Success Story | Title · Story text · Optional treatment link · Consent note (internal) |
| Blog post | Title · Excerpt · Content · Cover image · Author (default "Clinic medical team") |
| About / Facility | Narrative sections + gallery (MediaAttachment) |
| Second Opinion | Title · Text · "Is this for you?" · How it works steps (all in code, not admin-editable) · Questions (FAQs placed on the page, admin-editable) · Case review form. In the admin the page is SEO-only (`SEO_ONLY_PAGES`); its stored `sections.steps` are no longer shown |
| Home | Hero · Journey chooser · Verified stats · Featured treatments · Stories · Book Your Consultation CTA |

### 7.3 Translation readiness
Phase 1 English-only. Use `next-intl` for UI strings from day one. Keep slugs locale-independent. Hindi translation is future work.

---

## 8. API Design (FastAPI)

**Base:** `/api/v1`

### Conventions
- Success: `{ "data": ..., "meta": { "page", "page_size", "total" } }`
- Error: `{ "error": { "code", "message", "details" } }`
- Old slug: FastAPI returns redirect instruction → Next.js `permanentRedirect()`.
- Deleted item: FastAPI returns a redirect instruction to its list page → Next.js `redirect()` (HTTP 307 temporary, so a reused slug is never trapped by cached redirects).
- Public reads return only `status = published`.
- Rate limits stored in `RateLimitBucket` (shared across instances).

### Public
- `GET /treatments`, `/treatments/{slug}`
- `GET /stories`, `/stories/{slug}`
- `GET /blog`, `/blog/{slug}`
- `GET /faqs`
- `GET /pages/{slug}`, `/stats`, `/settings` (public subset)
- `GET /consent-version` (current privacy policy version)
- `POST /enquiries` (email required, consent + Turnstile + rate-limited)
- `POST /events/click` (Call clicks)

### Admin
- Full CRUD for all content models.
- Save draft, preview, publish, delete (FAQ: edit, publish, delete).
- `GET /enquiries` (filters, status, notes; export for admin)
- `POST /media/upload`, `DELETE /media/{id}` (409 if still referenced)
- `GET/PUT /settings`
- Auth: `POST /auth/login`, `/auth/refresh`, `/auth/logout`, `GET /auth/me`

### Auth
- Access token ~15 min, refresh token rotating, both in httpOnly Secure SameSite=Lax cookies.
- RefreshToken table supports rotation, reuse detection, and revocation on deactivate.
- Session limits: 30 min idle, 8 h maximum (using `session_started_at` carried on rotation).
- First admin: `python -m app.cli create-admin` (`--role editor` or `--role enquiry_handler` for other staff). Password reset: `python -m app.cli reset-password`.
- The login token carries only the user id and token version; the role is read from the database on every request, so a role change applies at once.
- Users page (`/admin/users`, `users.manage`): an Admin adds staff (the system makes a random temporary password, shown once, only its hash saved), edits name, email and role, deactivates or reactivates (no delete, so history stays), resets a password and logs someone out everywhere. A role change, deactivation or reset also logs them out everywhere (`end_all_sessions`: token version up, refresh tokens revoked). Emails are saved lowercase and unique in any case (409). Nobody can change their own role or deactivate themselves, and the last active Admin can't be demoted or deactivated (advisory lock, 409).
- Temporary password: `must_change_password` is set when an Admin adds a user or resets their password. Until they change it, only `/auth/me`, `/auth/change-password` and logout work (`get_ready_user`, 403 otherwise), and the admin panel shows only a "Set your own password" screen.
- My account (`/admin/account`, every role, linked from the name card menu): change your own name (`PATCH /auth/me`, only `full_name`; email or role → 422), see last login, change password, and log yourself out everywhere (`POST /auth/logout-everywhere`, including this browser).
- CSRF: every POST, PUT, PATCH and DELETE (admin, login/logout/refresh and the public forms) must carry an `Origin`, or failing that a `Referer`, that exactly matches one of `ALLOWED_ORIGINS`; anything else, including neither, gets 403 (`app/core/csrf.py`). Reads and CORS pre-flights are never checked. Exact matching is what keeps other `*.matsalya.com` sites out when cookies are shared across the domain.
- Single-flight lock on frontend refresh.
- Cookie rules:
  - Local: `COOKIE_DOMAIN` omitted, `COOKIE_SECURE=false`
  - Staging / Prod: `COOKIE_DOMAIN=.yourdomain.com` (or staging root domain), `COOKIE_SECURE=true`
- Staging runs on a **separate root domain** so production cookies are never sent to it.

### Book Your Consultation notifications
- On successful `POST /enquiries`:
  1. Save the row.
  2. Background task sends **auto-reply** to the visitor (request received + “our team will call you to confirm your consultation and share further details”). It never says the consultation is booked or confirmed.
  3. Background task sends **notification** to the clinic (name, phone, link to admin — never the free-text message).
- Failures are recorded (`notification_status`, attempts, last error) and retried by a scheduled job (max 5 attempts).
- Dashboard shows “new, not notified”.

---

## 9. Key Flows

### 9.1 Book Your Consultation
1. Visitor fills the Book Your Consultation form (email required, consent checkbox + warning not to include medical history).
2. Form sends current privacy policy version; if it changed, API returns `409 consent_outdated`.
3. `POST /enquiries` with Turnstile token.
4. Row saved; auto-reply email to visitor; notification email to clinic (no message body).
5. Admin sees it in `/admin/enquiries`, updates status / notes, and the hospital calls the person.
6. The Call button fires `POST /events/click` for attribution. Phone calls are handled manually by hospital staff and are not recorded in the system.
7. UI always says “request” / “we will get back to you”, never “booking confirmed”.

### 9.2 Content publishing & revalidation
1. Admin creates content and saves it as a draft.
2. Admin previews it (a staff-only preview page, §9.4) and publishes.
3. Edits to published content are saved as a draft in `pending_changes`; the live page stays up until the admin publishes them. FAQ edits go live directly.
4. `lock_version` prevents silent overwrites (409 on conflict).
5. Slug change → `SlugRedirect` (chains flattened, loops prevented).
6. Legal pages → `PageVersion` snapshot on publish.
   Delete → soft delete; the URL returns a 307 temporary redirect to its list page.
7. FastAPI calls Next.js revalidate with the dependency map.
8. Public fetches use `{ cache: 'force-cache', next: { revalidate: 3600, tags } }`.

**Dependency map (simplified):**

| Change | Also refreshes |
|--------|----------------|
| Treatment | `home`, related FAQs |
| FAQ | `faqs` + every treatment page it's shown on (before and after an edit) |
| Story / Blog / Stat / Settings | own tag + `home` |
| Page | `page:{slug}`, `home` if about/facility |
| Delete | item + its list page + pages it appeared on |
| Slug change | old slug tag |

**Tags:** `treatments`, `treatment:{slug}`, `faqs`, `blog`, `blog:{slug}`, `stories`, `stats`, `settings`, `pages`, `page:{slug}`, `home`.

### 9.3 Media Architecture & MediaPicker

Matsalya adopts a **hybrid media architecture** balancing centralized asset governance with frictionless page-level authoring:

1. **Central Media Hub (`/admin/media`) — Storage Governance & Warehouse:**
   - Dedicated administrative dashboard to view all hospital assets across treatments, stories, facility galleries, and pages.
   - Provides global search by filename and alt text, kind filtering (`image` vs `document`), and pagination.
   - **Audit & Compliance:** Review image dimensions, verify accessibility alt text, and inspect asset details.
   - **Referential Integrity & Safe Deletion:** Deletion is centralized here. The backend verifies foreign key constraints against `Treatment.featured_media_id`, `SuccessStory.featured_media_id`, and `MediaAttachment` rows. If referenced, deletion is blocked with `HTTP 409 Conflict`. When unreferenced, the database row is deleted first, and the file is purged from Cloudflare R2 / MinIO only after the database transaction successfully commits.

2. **Contextual Page-Wise Interaction (`MediaPicker` Component):**
   - Implemented in `apps/web/components/media/media-picker.tsx` (re-exported via `@/components/media-picker`).
   - Reused across all admin authoring forms:
     - **Treatments:** Select or upload `featured_media_id`.
     - **Success Stories:** Select or upload patient/family `featured_media_id`.
     - **Static Pages / Facility:** Attach multi-image gallery photos (`MediaAttachment` records with ordering and category).
     - **Site Settings:** Select hospital logo, favicon, and accreditation badges.
   - **Dual-Tab Modal Workflow (Zero Context Switching):**
     - **Tab 1: Existing Library:** Filter by asset kind (`image` or `document`), search existing assets, and click "Attach Selected". Deletion is disabled in picker mode for referential safety.
     - **Tab 2: Upload New:** Drag-and-drop file upload zone with live preview and mandatory accessibility alt-text input. Clicking **"Upload & Attach"** processes the upload, stores the file in S3/R2, registers the database record, and immediately attaches it to the current form in a single action without navigating away from the page.

3. **Local Detach vs. Global Delete Lifecycle:**
   - **Local Detach (Page-Level Action):**
     - When editing a Treatment, Story, or Page, clicking "Remove Image" / "Detach" **only breaks the link on that specific page** (e.g. setting `featured_media_id = null` or removing the specific `MediaAttachment` join row).
     - **No global deletion occurs:** The image remains safe in the Media Library and in S3/MinIO for other pages to use.
     - Content editors cannot accidentally delete shared assets while working on a page form.
   - **Global Delete (Gallery-Level Action):**
     - Global deletion is exclusively executed from the central Media Hub (`/admin/media` -> `DELETE /api/v1/media/{id}`).
     - **Strict Condition:** The asset must **not be actively used on any page** (`reference_count == 0`).
     - **Conflict Protection:** If the image is currently referenced anywhere (`Treatment.featured_media_id`, `SuccessStory.featured_media_id`, or `MediaAttachment`), the API strictly returns `HTTP 409 Conflict` and blocks deletion.
     - **Workflow to permanently purge an image:** The admin must first manually remove/detach the image from the specific pages using it. Once all references are cleared, the asset can be permanently deleted from `/admin/media`.

4. **Security, Privacy & Validation Pipeline:**
   - **Binary Magic Bytes:** Explicitly validates binary headers (`\xff\xd8\xff` for JPEG, `\x89PNG` for PNG, `RIFF...WEBP` for WebP, `%PDF-` for PDF) to reject spoofed files.
   - **EXIF Sanitization:** Strips all EXIF metadata (GPS coordinates, camera serials, timestamps) via Pillow before storage to protect patient and clinic privacy.
   - **DoS & Decompression Bomb Protection:** Enforces a 10MB chunked stream cap, limits Pillow to 50 megapixels (`Image.MAX_IMAGE_PIXELS = 50_000_000`), and proportionally downscales images exceeding 2560px.
   - **Self-Healing Local Development:** Automatically checks and provisions the MinIO bucket on API startup and auto-recovers from `NoSuchBucket` errors during local development.
   - **Videos:** Stored as YouTube or Vimeo embeds only (`video_url`); no direct video file uploads.

### 9.4 Draft preview
- Admin Preview button opens a separate preview page in a new tab, e.g. `/treatments/preview/[id]` (no Draft Mode, no preview secret).
- The page is a server component: it forwards the admin's `access_token` cookie as a Bearer token to the admin API (`GET /api/v1/treatments/admin/{id}`), which returns the saved draft values (live values plus `pending_changes`). Without an admin login it returns 404.
- It renders the same components as the public page (`TreatmentArticle`) under a "Preview" banner, so the preview always matches the real page. It shows the saved version; unsaved edits must be saved first.
- `dynamic = "force-dynamic"` (never cached) and `robots: noindex, nofollow`. Public pages and their cache never see drafts.
- The address `preview` (and `admin`) is reserved, so no treatment can take it.
- Stories, pages and blog posts work the same way (`/success-stories/preview/[id]`, `/pages/preview/[id]`, `/blog/preview/[id]`). A live blog post keeps its live version on Save Draft; the edits wait in `pending_changes` until Publish, and the public blog API never returns them.

### 9.5 Consent withdrawal (stories)
- The patient calls the hospital. The admin deletes the story; its URL redirects to `/success-stories` (HTTP 307). No withdrawal record is kept in the website.
- Story videos: when a story page is built, the server checks YouTube (oEmbed) whether the video still exists. If it was removed from YouTube, the video section is hidden with no "Video unavailable" placeholder, within the 1-hour revalidate at most.

---

## 10. Security & Compliance

### Role permissions (current)

Each admin route asks for one key (`require_permission`); a role is the set of keys it holds (`ROLE_PERMISSIONS` in `app/core/permissions.py`). An unknown role holds none.

| Key | What it allows | admin | editor | enquiry handler |
|-----|----------------|-------|--------|-----------------|
| `content.manage` | Treatments, stories, blog, pages, FAQs, stats: create, edit, preview, publish, unpublish, delete, reorder | Yes | Yes | — |
| `reviews.manage` | Patient reviews: edit, publish, unpublish, delete, choose pages | Yes | Yes | — |
| `media.manage` | Upload, attach, detach; delete a file only when nothing uses it (409 otherwise) | Yes | Yes | — |
| `enquiries.handle` | List, open, update status and notes | Yes | — | Yes |
| `enquiries.erase` | Anonymise an enquiry (removes the patient's details for good) | Yes | — | — |
| `settings.manage` | Site settings | Yes | — | — |
| `users.manage` | Users page: add, edit, deactivate, reset password, log out everywhere | Yes | — | — |

- The dashboard is open to all staff, but each part is filled in only for the matching key: enquiries and call clicks need `enquiries.handle`; drafts need `content.manage`; images missing alt text need `media.manage`. An editor never receives patient details.
- The admin panel hides menu items, pages ("Unauthorized access") and buttons a role can't use; the API is the real guard.

### Privacy
- Enquiry message is sensitive: never log the body; never put it in notification emails.
- No clinical history fields or file uploads in Phase 1.
- Consent stored as timestamp + policy version pointing at a real `PageVersion`.
- Anonymisation on purge / delete: `name` and `phone` set to `'[Redacted]'`; `email`, `message` and `notes` emptied; `anonymized_at` set.
- Retention job: `python -m app.cli purge-expired-enquiries`. It also deletes expired `RefreshToken` and `RateLimitBucket` rows.

### Medical & advertising compliance
- ART registration number and accreditations visible where required.
- No guaranteed outcomes, no sex-selection content, no unverifiable superlatives.
- Success stories require `consent_obtained = true` (API-enforced). No doctor names on stories.
- The admin is solely responsible for checking medical content before publishing.
- Legal pages can record an optional legal reviewer name + date (not required to publish).

---

## 11. Deployment & Environments

| Environment | Frontend | Backend + DB | Media | Cookie domain |
|-------------|----------|--------------|-------|---------------|
| Development | localhost:3000 | localhost:8000 + local Postgres | Local or R2 dev | none |
| Staging | www.yourdomain-staging.com | api.yourdomain-staging.com | R2 staging | .yourdomain-staging.com |
| Production | www.yourdomain.com | api.yourdomain.com | R2 production | .yourdomain.com |

Staging uses a **separate root domain** so production cookies are never sent to it.

### CLI commands
- `python -m app.cli create-admin`
- `python -m app.cli reset-password`
- `python -m app.cli retry-notifications` (every 5 min via cron)
- `python -m app.cli purge-expired-enquiries` (daily)

### Key environment variables
```
# Backend
DATABASE_URL=
JWT_SECRET=
COOKIE_DOMAIN=          # empty in local
COOKIE_SECURE=false     # must be true in production (the API refuses to start otherwise)
ALLOWED_ORIGINS=
FRONTEND_URL=
REVALIDATE_SECRET=      # required in production; same value as the frontend's
TURNSTILE_SECRET=       # the real Cloudflare secret in production, never a test key
EMAIL_PROVIDER_KEY=
NOTIFY_EMAIL_TO=
AUTO_REPLY_FROM=
ENQUIRY_RETENTION_DAYS=
SENTRY_DSN=
R2_ACCOUNT_ID= R2_ACCESS_KEY_ID= R2_SECRET_ACCESS_KEY= R2_BUCKET_NAME= R2_PUBLIC_URL=

# Frontend
NEXT_PUBLIC_API_URL=
NEXT_PUBLIC_TURNSTILE_SITE_KEY=
REVALIDATE_SECRET=
SENTRY_DSN=
```

---

## 12. Engineering Practices

- Alembic: one migration per model-changing PR; single linear history; CI fails on multiple heads.
- Generated API client: CI regenerates and fails on drift.
- Tests (minimum): auth, publish rules (story consent), slug redirects, Book Your Consultation form + auto-reply path (email required), rate limit, revalidation, draft edits of live content, FAQ direct edits, delete redirect (307), YouTube video check, anonymisation, session limits.
- CI: lint, typecheck, pytest, Next.js build, OpenAPI drift, migration-head check.
- Monitoring: Sentry, structured logs without PII, uptime on `/` and `/health`.
- Backups: Postgres restore-tested; media bucket copied periodically.
- Rate limits: DB table only.
- Timezone: IST.

---

## 13. Frontend Architecture Notes

- Route groups `(public)` and `admin`.
- Server Components for content; Client Components only where needed.
- Public fetch wrapper always sets `cache: 'force-cache'` + `revalidate` + tags.
- `generateStaticParams` on all `[slug]` routes.
- Design system built in Foundation.
- Forms: React Hook Form + Zod.
- SEO: `generateMetadata` + JSON-LD (no Physician schema — no doctors listed).
- Mobile: sticky Call bar.
- Empty sections are hidden, not shown with empty headings.

---

## 14. Future Extensions (out of scope for v1)

- "Waiting for review": non-admin saves wait as drafts for an admin to publish or discard (editors would then lose publish)
- Audit log
- Patient portal / slot booking
- Doctor profiles (if the clinic later decides to list them)
- Success Rates page
- Scheduled publishing
- WhatsApp enquiries (click-to-chat button, WhatsApp Business API) and SMS (after TRAI DLT)
- Multi-centre
- Multi-language (Hindi translation)
- Calculators / self-assessment / international pages

---

## 15. Open Decisions (settle in Foundation)

| # | Decision | Notes |
|---|----------|-------|
| 1 | Domain + separate staging root domain | Required for cookies |
| 2 | Frontend host | Vercel preferred for ISR |
| 3 | Railway region / data residency | Singapore vs Mumbai Postgres |
| 4 | Rich text editor | Tiptap recommended |
| 5 | Enquiry retention period | DPDP review |
| 6 | Hindi in v1 or Phase 2 | |
| 7 | Theme & photography direction | Real facility photos preferred |
| 8 | Email provider + clinic notification address | |

---

## 16. Next Immediate Steps

1. Team review and sign-off on this v5.0 (especially the removals and simplified contact flow).
2. Run the 2-week Foundation Phase.
3. Write structured content blocks and lock theme/wireframes.
4. Each person ships one thin vertical:
   - **A:** Book Your Consultation form + auto-reply + admin enquiries → Settings / Blog
   - **B:** Treatment (model → admin → hub → one detail) → FAQs → Stats
   - **C:** Success Stories → About / Facility → Privacy & Terms → Media library
5. Gather real facility photos and admin-checked content in parallel.
6. Homepage last, then hardening (SEO, a11y, performance, security, compliance, launch checklist).

**Indicative effort:** Foundation ~2 weeks · Feature slices ~3 weeks · Content + review + hardening ~2 weeks.

---

**Document maintained by the team. Update when major architectural decisions change.**
