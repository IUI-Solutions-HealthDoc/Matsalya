# AI Agent Guidelines

All AI coding assistants (Claude Code, Cursor, Copilot, Antigravity, Windsurf, Codex, etc.) working on this repository must read and adhere to:

👉 **[docs/AGENT.md](docs/AGENT.md)**  
👉 **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)**

Key mandates:
1. **Frontend Modularity & Reuse:** Check `components/ui/` and shared components before creating any new component. Keep files lean (< 150–200 lines); extract state into custom hooks and sub-components. Never duplicate common UI across pages.
2. **Automated Tests:** Always write automated tests (`pytest` in `apps/api/tests/`) for every new feature or fix.
3. **Upload Security & Privacy:** Verify binary magic bytes, strip EXIF metadata, cap stream sizes, and protect against decompression bombs on all media uploads.
4. **Database & Storage Integrity:** Keep database deletions and S3 object deletions transactionally safe (DB commit first, catch `IntegrityError` -> 409 Conflict).
5. **API Conventions:** Adhere to standard API response envelopes (`{ "data": ... }`, `{ "error": ... }`).
6. **Code Quality:** Run `pytest`, `ruff check .`, `ruff format --check .`, and `npm run lint` before completing tasks.
7. **Modal Viewports & Pinned Action Bars:** Modals containing tall dynamic content (forms, rich text editors) must bound height (`max-h-[calc(100dvh-2rem)]`), set `flex-1 min-h-0 overflow-y-auto` on the content body, and pin action buttons to the modal `footer` prop.
8. **Slug Reusability for Soft-Deleted Records:** Enforce slug uniqueness via partial indexes `WHERE deleted_at IS NULL` (`uq_<entity>_slug_active`) rather than global unique columns so soft-deleted records do not block slug reuse.
9. **Universal Responsive Design:** All UI components, pages, forms, modals, tables, and toolbars must be 100% responsive across mobile (< 640px), tablet (640px–1024px), and desktop (> 1024px). Never use rigid pixel widths; use fluid responsive classes (`w-full max-w-...`), flex wrapping (`flex-wrap`), responsive grids (`grid-cols-1 md:grid-cols-2 lg:grid-cols-3`), `min-w-0` on shrinking flex children, and `overflow-x-auto` on data tables. Prevent horizontal viewport overflow on all screen sizes.
10. **Public Forms (Bot Check):** Every public form sends `turnstile_token` from the shared `useTurnstile` hook (`apps/web/components/common/use-turnstile.tsx`) and keeps its submit button disabled until `turnstile.ready`; the API verifies it (`app/services/turnstile.py`). Real Turnstile keys live only in Vercel and Railway, never in Git.
11. **Admin Routes & Roles:** Every admin route asks for one permission key with `require_permission(permissions.X)` (`apps/api/app/core/auth.py`); public routes stay open and are listed in `OPEN_ROUTES` in `tests/test_permissions.py`, which fails on any route with neither. Roles (`admin`, `editor`, `enquiry_handler`) are the key sets in `ROLE_PERMISSIONS` (`app/core/permissions.py`, mirrored in `apps/web/lib/permissions.ts`). The role is read from the database on every request, never from the login token. The admin panel only hides what a role can't use; the API is the real guard.
12. **Staff Users:** Users are never deleted, only deactivated. A role change, deactivation or password reset logs them out everywhere (`end_all_sessions`); nobody changes their own role or deactivates themselves, and the last active Admin is protected. While `must_change_password` is on (a temporary password from an Admin), only `/auth/me`, `/auth/change-password` and logout work: new staff routes use `require_permission` or `get_ready_user`, never `get_current_user` alone.
