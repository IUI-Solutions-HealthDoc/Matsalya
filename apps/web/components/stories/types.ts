import type { components } from "@packages/api-client";

/** A story card on /success-stories (GET /stories). */
export type StoryListItem = components["schemas"]["StoryListItem"];

/** The full /success-stories/[slug] page (GET /stories/{slug}). */
export type StoryDetail = components["schemas"]["StoryDetail"];
