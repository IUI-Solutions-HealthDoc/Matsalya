# AI Agent & Developer Guidelines (docs/AGENT.md)

> **Audience:** All AI coding assistants (Claude Code, Cursor, Copilot, Antigravity, Windsurf) and human contributors.  
> **Mission:** Build a secure, compliant, high-performing website and CMS for Matsalya IVF Hospital.  
> **Source of Truth:** [docs/ARCHITECTURE.md](ARCHITECTURE.md) v5.0.

---

## 1. Project Architecture & Stack Overview

- **Monorepo Structure:**
  - `apps/web`: Next.js 15 (App Router), TypeScript, Tailwind CSS, shadcn/ui.
  - `apps/api`: FastAPI, Pydantic v2, SQLAlchemy 2.0 (async), PostgreSQL, Alembic.
  - `packages/api-client`: Auto-generated TypeScript SDK (`openapi-fetch`). **Never hand-edit.**
  - `docs/`: Architectural specifications, database schema, and operational guides.
- **Media & Object Storage:** Local emulation via Docker MinIO (`http://localhost:9000`), production via Cloudflare R2.
- **Team Ownership:**
  - **Person A:** Auth, Contact/Enquiries, Blog, Home page, Notifications, Site Settings.
  - **Person B:** Treatments, FAQs, Site Stats.
  - **Person C:** Success Stories, Static Pages, Facility/About, Media Library.

---

## 2. Non-Negotiable Engineering Standards

Every AI agent and contributor must adhere to these six non-negotiable rules. Any generated code that violates them is considered incomplete.

### Rule 1: Automated Tests Are Mandatory
- **Never complete a task without adding or updating automated tests.**
- Backend tests live in `apps/api/tests/test_<domain>.py`.
- Run tests before finishing:
  ```bash
  cd apps/api && pytest
  ```
- **Mock external networks:** S3/MinIO, email providers, and Cloudflare Turnstile must be mocked in unit tests so tests run reliably offline and in CI.
- Test both the **happy path** and **failure modes** (invalid inputs, oversized files, foreign key conflicts, 404s, 409s, 422s).

### Rule 2: Security & Privacy by Design
1. **Never trust client-supplied headers or MIME types:**
   - Always verify binary file magic bytes (`validate_file_magic_bytes`) before processing uploads.
   - Whitelist allowed formats explicitly (e.g. JPEG, PNG, WebP for images; PDF for documents). Reject SVG and executable formats.
2. **Never trust client-supplied filenames or extensions:**
   - Strip directory traversal: always use `pathlib.Path(filename).name`.
   - Never use the client's file extension for S3 keys. S3 key extensions must be strictly mapped from validated MIME types (`.jpg`, `.png`, `.webp`, `.pdf`).
   - Cap filename strings to 250 characters to prevent database column overflow (`String(255)`).
3. **Guard Against Denial of Service (DoS):**
   - Stream file uploads in chunks (e.g. 1MB chunks) and terminate immediately if `MAX_FILE_SIZE` (10MB) is exceeded. Never buffer unbounded streams into memory.
   - Cap image dimensions and pixels (`Image.MAX_IMAGE_PIXELS = 50_000_000`) and catch `Image.DecompressionBombError`.
4. **EXIF Stripping (Patient & Staff Privacy):**
   - Every uploaded image must have EXIF metadata completely stripped using Pillow before storage.
5. **Sensitive Medical Data (DPDP Act Compliance):**
   - Visitor free-text messages are sensitive. Never print them in server logs or include them in clinic notification emails.
6. **Bot Protection on Public Forms (Cloudflare Turnstile):**
   - Every public form sends `turnstile_token` from the shared `useTurnstile` hook (`apps/web/components/common/use-turnstile.tsx`) and keeps its submit button disabled until `turnstile.ready`; the API verifies the token (`app/services/turnstile.py`).
   - Real keys live only in Vercel (`NEXT_PUBLIC_TURNSTILE_SITE_KEY`) and Railway (`TURNSTILE_SECRET`, with `ENVIRONMENT=production`), never in Git.
7. **Admin Access by Role:**
   - Every admin route asks for one permission key with `require_permission(permissions.X)` (`app/core/auth.py`). Public routes stay open and are listed in `OPEN_ROUTES` in `tests/test_permissions.py`, which fails on any route with neither.
   - Roles (`admin`, `editor`, `enquiry_handler`) are only the key sets in `ROLE_PERMISSIONS` (`app/core/permissions.py`, mirrored in `apps/web/lib/permissions.ts`). The role is read from the database on every request, never from the login token.
   - The admin panel hides menus, pages and buttons a role can't use (`useAuth().can(...)`), but the API is the real guard.
   - Staff users are never deleted, only deactivated. A role change, deactivation or password reset logs them out everywhere (`end_all_sessions`); the last active Admin is protected.
   - While `must_change_password` is on (a temporary password from an Admin), only `/auth/me`, `/auth/change-password` and logout work. New staff routes use `require_permission` or `get_ready_user`, never `get_current_user` alone.

### Rule 3: Transactional & Database Integrity
1. **S3 & Database Synchronicity:**
   - When deleting media or content linked to files, delete and commit the database record **first** inside a `try ... except IntegrityError` block.
   - Only delete files from S3/MinIO **after** the database transaction has successfully committed.
   - Never leave orphaned references in the DB or broken links in S3.
2. **Enforce `ON DELETE RESTRICT`:**
   - Do not use `cascade="all, delete-orphan"` on relationships where referenced entities must block deletion. Return `HTTP 409 Conflict` if an asset is still attached to other pages.
3. **Database Migrations:**
   - Every model change must have an accompanying Alembic migration (`alembic revision --autogenerate -m "..."`). Keep a single linear migration history.
4. **MediaPicker Reuse Across Admin Forms:**
   - Any admin form requiring image or document selection/attachment (`Treatments`, `SuccessStories`, `Pages`, `SiteSettings`) must use `<MediaPicker />` from `@/components/media-picker`.
   - Never build ad-hoc file upload inputs or duplicate S3 upload logic on content forms. Use the two-tab modal for seamless "Library Select" vs "Upload & Attach".
5. **Local Detach vs. Global Delete:**
   - Removing an image on a content form (`Treatment`, `Story`, `Page`) is strictly a **local detach** (set `featured_media_id = null` or delete the `MediaAttachment` link row). **Never call `DELETE /api/v1/media/{id}` from a content form.**
   - Permanent deletion from S3 and the database occurs **only** from the central Media Library (`/admin/media`), and is blocked (`HTTP 409 Conflict`) if the asset is still referenced anywhere.

### Rule 4: API Conventions & Envelopes
All endpoints in `apps/api/app/api/v1/` must adhere to Section 8 conventions:
- **Single Item Success:**
  ```json
  { "data": { ... } }
  ```
- **Paginated List Success:**
  ```json
  {
    "data": [ ... ],
    "meta": { "page": 1, "page_size": 20, "total": 100 }
  }
  ```
- **Error Response:**
  ```json
  {
    "error": { "code": "NOT_FOUND", "message": "Item not found", "details": null }
  }
  ```
- **FastAPI Clean Dependencies:**
  - Use `Annotated[T, Depends(...)]`, `Annotated[T, Query(...)]`, `Annotated[T, Form(...)]`.
  - Place non-default dependency parameters (`db`) before parameters with default values to avoid type ignore workarounds.

### Rule 5: Code Formatting & Quality
- **Python / FastAPI:**
  - Code must pass `ruff check .` with zero warnings.
  - Code must pass `ruff format --check .`.
  - No blind `except Exception: pass`. Catch specific exceptions or log warnings.
- **Next.js / Frontend:**
  - Code must pass `npm run lint` and TypeScript build checks.
  - **Component Reuse & Common Library:** Before building any UI element, inspect `components/ui/` and shared layout components. Never duplicate buttons, cards, badges, dialogs, or inputs across different pages.
  - **Lean & Modular Files:** Keep component files concise (target < 150–200 lines). Break large JSX trees into focused sub-components; extract form state, data fetching, and side effects into custom hooks (`use...`).
  - **Universal Responsive Design for All Displays:** Ensure all pages, modals, forms, tables, and toolbars adapt gracefully across mobile (< 640px), tablet (640px–1024px), and desktop (> 1024px). Avoid rigid pixel widths; use fluid responsive classes (`w-full max-w-...`), flex wrapping (`flex-wrap`), responsive grids (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-3`), `min-w-0` on shrinking flex children, and horizontal scroll wrappers (`overflow-x-auto`) for data tables. Modals must never overflow the screen height (`max-h-[calc(100dvh-2rem)]`), with action buttons pinned to the modal footer.
  - Prefer React Server Components for public content; use Client Components only for interactivity.
  - Public fetches must specify caching and revalidation tags (`cache: 'force-cache'`, `next: { tags: [...] }`).

### Rule 6: Local Development with Docker MinIO
- Media functionality must work locally without requiring real Cloudflare R2 credentials.
- Use `S3_ENDPOINT_URL=http://localhost:9000` and credentials `minioadmin` / `minioadmin`.
- Dynamic endpoint resolution: use `settings.s3_endpoint` which automatically switches between local MinIO and Cloudflare R2 based on environment variables.

---

## 3. Verification Checklist (Run Before Submitting Code)

Before declaring any coding task complete, execute the following commands:

```bash
# 1. Run all backend tests
cd apps/api
pytest

# 2. Run Python linter and formatter
ruff check .
ruff format --check .

# 3. If API schemas changed, regenerate client SDK
cd ../..
npm run generate-client

# 4. If frontend was modified, verify Next.js linting
cd apps/web
npm run lint
```

---

## 4. Key References

- **Full Architecture Spec:** [docs/ARCHITECTURE.md](ARCHITECTURE.md)
- **Local Storage Config:** [docker-compose.yml](../docker-compose.yml)
- **Backend Config:** [apps/api/app/core/config.py](../apps/api/app/core/config.py)

