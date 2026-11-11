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
