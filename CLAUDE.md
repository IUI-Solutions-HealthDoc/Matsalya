# Claude Code Project Instructions

> **Primary Guidelines:** Read and strictly follow [docs/AGENT.md](docs/AGENT.md) and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Quick Command Reference

- **Run backend tests:** `cd apps/api && pytest`
- **Run Python linter:** `cd apps/api && ruff check .`
- **Run Python formatter:** `cd apps/api && ruff format .`
- **Run Next.js lint:** `cd apps/web && npm run lint`
- **Start local storage (MinIO):** `make docker-up` (or `docker compose up -d`)
- **Regenerate API client SDK:** `make generate-client`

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

## Living Guardrails Protocol
Whenever you make a major architectural decision, introduce a new pattern, or solve a tricky security/data bug:
1. **Document the invariant:** Add a one-line rule under "Invariants" in this file so future sessions do not regress or undo it.
2. **Reuse over reinvent:** Always prefer existing helpers, schemas, and API conventions before creating new patterns.

## Pre-Completion Verification Checklist
Before completing any task, verify:
- [ ] **Modularity:** Are frontend components lean, properly abstracted, and reusing common UI?
- [ ] **Invariants:** Are existing upload validators, DB transaction sequences, and security checks intact?
- [ ] **Automated Tests:** Did `pytest` pass with any new tests added?
- [ ] **Linter & Formatting:** Did `ruff check .` and `npm run lint` pass with 0 errors?
