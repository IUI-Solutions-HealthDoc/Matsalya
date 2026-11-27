/**
 * Permission keys, mirroring apps/api/app/core/permissions.py. The API is the real guard:
 * these only hide what the logged-in person can't use. Their keys come from /auth/me.
 */
export const PERMISSIONS = {
  content: "content.manage",
  reviews: "reviews.manage",
  media: "media.manage",
  enquiries: "enquiries.handle",
  enquiriesErase: "enquiries.erase",
  settings: "settings.manage",
  users: "users.manage",
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

const ROLE_LABELS: Record<string, string> = {
  admin: "Admin",
  editor: "Editor",
  enquiry_handler: "Enquiry handler",
};

/** The roles a user can be given (ROLE_PERMISSIONS in the API), for the Users page. */
export const ROLES = Object.keys(ROLE_LABELS);

/** "enquiry_handler" → "Enquiry handler"; an unknown role is shown as stored. */
export function roleLabel(role: string | null | undefined): string {
  return role ? (ROLE_LABELS[role] ?? role) : "";
}
