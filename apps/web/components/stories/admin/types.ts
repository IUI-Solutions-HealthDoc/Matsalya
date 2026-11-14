import type { components } from "@packages/api-client";

/** A row in /admin/stories (GET /stories/admin). Values include unpublished edits. */
export type StoryAdminListItem = components["schemas"]["StoryAdminListItem"];

/** One story in the editor, with its internal consent record (GET /stories/admin/{id}). */
export type StoryAdmin = components["schemas"]["StoryAdmin"];
