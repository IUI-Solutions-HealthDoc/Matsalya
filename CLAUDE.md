# Claude Code Project Instructions

> **Primary Guidelines:** Read and strictly follow [docs/AGENT.md](docs/AGENT.md) and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Quick Command Reference

- **Install backend deps:** `cd apps/api && pip install -r requirements.txt -c constraints.txt` (exact versions, same as CI)
- **Run backend tests:** `cd apps/api && pytest`
- **Run Python linter:** `cd apps/api && ruff check .`
- **Run Python formatter:** `cd apps/api && ruff format .`
- **Run Next.js lint:** `cd apps/web && npm run lint`
- **Start local storage (MinIO):** `npm run docker:up` (or `docker compose up -d`)
- **Regenerate API client SDK:** `npm run generate-client` (or `python scripts/generate_client.py`)

## Non-Negotiable Invariants

1. **Automated Tests:** Never complete a feature without adding or updating tests in `apps/api/tests/`. Run `pytest` before finishing.
2. **Security & Privacy (Uploads):**
   - Validate binary magic bytes (`validate_file_magic_bytes`) on all file uploads.
   - Strip EXIF data from all uploaded images using Pillow.
   - Sanitize filenames (`Path(filename).name`) and cap lengths for DB columns.
   - Enforce streaming chunk caps (10MB limit) and decompression bomb protection (`Image.MAX_IMAGE_PIXELS`).
3. **Database & Storage Integrity:**
   - Commit DB changes *before* deleting objects from S3. Catch `IntegrityError` and return HTTP 409 Conflict.
   - Enforce `ON DELETE RESTRICT` for referenced media.
   - Slugs must use partial unique indexes filtering `WHERE deleted_at IS NULL` (`uq_<entity>_slug_active`) so soft-deleted records do not block reusing URL slugs.
4. **Code Quality:** Ensure all code passes `ruff check .` and `ruff format --check .` with 0 errors.
5. **Generated API Client:** Any PR that changes an endpoint or schema must run `npm run generate-client` and commit `packages/api-client`; CI fails on drift.
6. **Public Cache Refresh:** After committing a public content change, call `revalidation.schedule()` (`app/services/revalidation.py`); only the API calls Next.js `/api/revalidate` with the secret (never the browser), and a failed refresh is logged, never raised.
7. **Admin Routes & Roles:** Every admin route asks for one key with `require_permission(permissions.X)` (`app/core/auth.py`), on the route or its router; public routes stay open and are listed in `OPEN_ROUTES` in `tests/test_permissions.py`, which fails on any route with neither. Roles (`admin`, `editor`, `enquiry_handler`) are only the key sets in `ROLE_PERMISSIONS` (`app/core/permissions.py`, mirrored in `apps/web/lib/permissions.ts`); change access there, in code. The role is read from the database on every request, never from the login token (which doesn't carry it). The admin panel hides menus, pages (`AdminPageGuard`) and buttons with `useAuth().can(...)`, but the API is the real guard.
8. **Previews:** Draft previews are separate `force-dynamic`, `noindex` pages that read the admin API with the admin's cookie (ARCHITECTURE §9.4); public endpoints never return drafts, and the slugs `preview`/`admin` stay reserved.
9. **Page content by name:** Extra page parts live in `Page.sections` under a named key (e.g. `{"steps": [...]}`), only for pages in `PAGES_WITH_SECTIONS`; FAQ placements use `page` (`faqs` | `second-opinion` | `treatment`) and `treatment_id` is set only for `treatment` (DB check `ck_faq_placements_page`). Only the FAQs page orders FAQs per category (`TOPIC_PAGE`); treatment and Second Opinion pages are one list ordered by placement alone. Deleting a treatment takes it off its FAQs (`_take_off_faqs`); an FAQ left on no page moves to the FAQs page as a draft. The Second Opinion page is SEO-only in the admin (`SEO_ONLY_PAGES` in `page-form.ts`): its text and steps live in the web components, and its stored `sections.steps` are no longer shown.
10. **Patient reviews:** Website submissions are always saved `pending` and need `consent`; the public list returns only `display_name` (first name(s) + surname initial, never the full name; each word's first letter capitalised) and only published reviews ticked for that page (`on_homepage` / `on_about`). Names sent from the public forms are letters only, each space right after a letter (middle names fine, no leading or double spaces), with `&` allowed only in reviews; no `.`, digits or symbols (`app/schemas/person_name.py`, mirrored in `apps/web/lib/person-name.ts`). The review name stays optional, and admin edits of it are free (e.g. to add "Dr."); each review stores `consent_version` (change the form's wording only by adding a version to `CONSENT_WORDING`); the page limit check takes a Postgres advisory lock so two admins can't pass it at once.
11. **Legal pages:** Each Heading 2 in a legal page's body starts a numbered section (and its "On this page" link); text before the first heading is the "In short" box. To ship new legal text, change it in `app/default_pages.py` and list the previous body in the page's `old_bodies` in `SEED_PAGE_EXTRAS` (`seed.py`): the seed then publishes the new text as the next version (via `snapshot_legal_version`), never overwriting a saved version or text an admin edited.
12. **Public forms (human check):** Every public form sends `turnstile_token` from the shared `useTurnstile` hook (`components/common/use-turnstile.tsx`, `interaction-only`) and keeps its submit button disabled until `turnstile.ready`; the API verifies it (`app/services/turnstile.py`). Real keys live only in Vercel (`NEXT_PUBLIC_TURNSTILE_SITE_KEY`) and Railway (`TURNSTILE_SECRET`, with `ENVIRONMENT=production`), never in Git.
13. **Staff users:** Users are never deleted, only deactivated. A role change, deactivation or password reset logs them out everywhere (`end_all_sessions`, `app/services/sessions.py`); nobody changes their own role or deactivates themselves, and the last active Admin is protected (advisory lock, 409). Temporary passwords are made by the system, returned once and never logged; while `must_change_password` is on, only `/auth/me`, `/auth/change-password` and logout work, so a new staff route uses `require_permission` or `get_ready_user`, never `get_current_user` alone.
14. **No 500s from bad input:** `enforce_rate_limit` counts in one `INSERT … ON CONFLICT DO UPDATE … RETURNING` (never look-up-then-insert, which crashes on simultaneous requests). A null character (`\0`, Postgres 22021) anywhere in a request becomes a 422 in `app/core/errors.py`. Check referenced rows (e.g. a deleted treatment) and return 422 instead of letting a foreign key fail. Route tests skip the rate limiter (`tests/conftest.py`) unless marked `real_rate_limit`.
15. **Production safety:** With `ENVIRONMENT=production` the API refuses to start, naming each problem, unless `JWT_SECRET` (32+ chars) and `REVALIDATE_SECRET` are real secrets, `COOKIE_SECURE=true` and `TURNSTILE_SECRET` is not a Cloudflare test key (`validate_production_settings`, `app/core/config.py`); a new must-have setting is added there. Every website page sends the headers in `next.config.ts` (no framing, nosniff, referrer and permissions policies, no `X-Powered-By`); the full Content-Security-Policy still to come must allow `frame-src https://www.google.com` for the Contact page map. HSTS goes out only in production, from both the API and the website (`VERCEL_ENV=production`): `max-age=604800`, without `includeSubDomains` or `preload` for now. `/api/revalidate` is the website's only API route and checks its secret in constant time.
16. **CSRF (Origin check):** A POST, PUT, PATCH or DELETE is accepted only when its `Origin` (else its `Referer`) exactly equals one of `ALLOWED_ORIGINS` — never a "ends with matsalya.com" match; neither header means 403 (`OriginCheckMiddleware`, `app/core/csrf.py`, added before CORS so pre-flights pass). This covers login/logout/refresh and the public forms too. The website's server only ever reads (GET) from the API; a server-side write would need an explicit exception and a test. Test clients send our Origin by default (`tests/conftest.py`).
17. **Media in use:** A library file can't be deleted while live content uses it: `find_uses` (`app/services/media.py`) searches each content row as JSON text for the file's id (image columns, pictures inside text, unpublished edits), plus live page galleries, page versions and Site Settings, and the refusal names up to 5 places. Deleted content doesn't count. New content that can hold pictures must be covered there, and every picture field (cover, main image, logo, favicon) is checked with `check_image`, which refuses a PDF or a missing file.
18. **Login cookies:** they are set and deleted with the same `_cookie_options()` (`app/api/v1/auth.py`), since a browser ignores a deletion whose domain, path or Secure flag differs. A refused session returns `_session_refused(...)`, never "clear cookies, then raise" (raising drops the deletion). The middleware always lets `/admin/login` through: cookies only show a login happened, not that it still works.
19. **Logout ends the session:** every login gets a `session_id`, kept by its rotated refresh tokens and written as `sid` in every access token (`_access_token`, `app/api/v1/auth.py`); logout revokes all of that session's refresh tokens, and `get_current_user` refuses an access token whose session has no unrevoked, unexpired refresh token, so copies stop at once while the person's other devices stay logged in. An access token without `sid` is refused (a login from before session ids gets one at its next renewal). Tokens travel only in the httpOnly cookies, never in a reply body where page scripts could read them.
20. **Request size & public inputs:** `RequestSizeLimitMiddleware` (`app/core/request_size.py`) refuses any body over 1MB with 413 before it's read (the media upload gets 10MB plus room for the form); public form schemas never take a free-form `dict[str, Any]` field (an enquiry's `utm` keeps only the 5 standard keys as text up to 100 characters, and drops anything else rather than refusing the enquiry). `purge-expired-enquiries` also deletes rate-limit counters (visitor IPs) older than a day, and `Settings` uses `hide_input_in_errors=True` so a start-up refusal never prints a secret.
21. **Fixed pages exist on every database:** admins can edit and publish pages but not create them, so migration `3a7cbdb93655_create_default_pages` adds any of About, Facility, Second Opinion, Privacy Policy and Terms a database is missing (no live row with that slug), published, with the text in `app/default_pages.py` and no photos; the Privacy Policy also gets version 1 (`FIRST_PRIVACY_VERSION`) for consents. It never changes an existing page, and its downgrade removes nothing. The seed (`app/seed.py`) is sample data only: it reuses that text and adds photos. A new fixed page needs its own migration like this one.

## Frontend Architecture & Modularity (`apps/web`)

1. **Check Common Components First:** Before creating a new UI element, always inspect `components/ui/` and existing shared components. Never duplicate existing buttons, modals, cards, badges, or form inputs.
2. **Promote Reusable Components:** If a component is or will be used across different pages/routes, place it in shared/common components (`components/ui/` or `components/common/`) rather than locking it inside a single route.
3. **Keep Files Lean & Modular:**
   - Avoid massive, code-heavy files (target < 150–200 lines per component).
   - Break large JSX trees into smaller, single-responsibility sub-components.
   - Extract state machine logic, data fetching, and side effects into custom hooks (`use...`).
   - Separate pure presentation from business logic for readability and maintainability.
4. **Modal Viewport & Pinned Action Bar:**
   - Dialog modals containing long forms or dynamic content (like rich text editors) must specify `max-h-[calc(100dvh-2rem)]`, `flex flex-col`, and `min-h-0 overflow-y-auto` on the content container to prevent modal cards from overflowing past the browser viewport.
   - Action buttons (Save, Submit, Cancel) in tall modals must be placed in the modal `footer` prop so they remain pinned and accessible at all times without forcing the user to scroll through the entire form body.
5. **Rich Text Formatting & Preflight Resets:**
   - Because Tailwind CSS Preflight resets headings and list styles, rich text containers (`EditorContent` in TipTap and `RichTextRenderer` in public views) must apply explicit descendant classes (`[&_.tiptap_h2]`, `[&_.tiptap_ul]`, `[&_.tiptap_blockquote]`, etc.).
   - Never use native browser dialogs (`window.prompt`, `window.alert`) for links or content input; always use inline toolbar controls or modals (`MediaPicker`).
6. **Universal Responsive Design for All Displays:**
   - All layouts, pages, forms, modals, tables, and toolbars must be tested and responsive across mobile (< 640px), tablet (640px–1024px), and desktop (> 1024px) viewports.
   - Never use rigid pixel widths (`w-[500px]`); use fluid sizing (`w-full max-w-...`), flex wrapping (`flex-wrap gap-2`), and responsive grids (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-3`).
   - Use `min-w-0` on shrinking flex children (like text inputs and search bars) to prevent horizontal blowout.
   - Always wrap data tables and wide lists in `overflow-x-auto` with clean padding.
   - Ensure touch targets on mobile are at least 36–44px and maintain bottom breathing room (`pb-16 md:pb-0`) when fixed mobile bars are present.

## Living Guardrails Protocol
Whenever you make a major architectural decision, introduce a new pattern, or solve a tricky security/data bug:
1. **Document the invariant:** Add a one-line rule under "Invariants" in this file so future sessions do not regress or undo it.
2. **Reuse over reinvent:** Always prefer existing helpers, schemas, and API conventions before creating new patterns.

## Pre-Completion Verification Checklist
Before completing any task, verify:
- [ ] **Modularity:** Are frontend components lean, properly abstracted, and reusing common UI?
- [ ] **Responsive Design:** Did you verify mobile (< 640px), tablet (640px-1024px), and desktop layouts with zero horizontal scroll blowout?
- [ ] **Invariants:** Are existing upload validators, DB transaction sequences, and security checks intact?
- [ ] **Automated Tests:** Did `pytest` pass with any new tests added?
- [ ] **Linter & Formatting:** Did `ruff check .` and `npm run lint` pass with 0 errors?
