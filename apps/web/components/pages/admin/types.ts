import type { components } from "@packages/api-client";

/** A row in /admin/pages (GET /pages/admin). The title includes unpublished edits. */
export type PageAdminListItem = components["schemas"]["PageAdminListItem"];

/** One page in the editor, with its legal review record (GET /pages/admin/{id}). */
export type PageAdmin = components["schemas"]["PageAdmin"];
