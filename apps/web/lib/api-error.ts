/** Turns a FastAPI error body into one readable sentence for admin screens. */
export function apiErrorMessage(error: unknown, fallback: string): string {
  const detail = (error as { detail?: unknown } | undefined)?.detail;
  if (typeof detail === "string") return detail;
  // Validation errors (422) are a list like [{ loc: ["body", "category"], msg: "..." }]
  if (Array.isArray(detail) && detail.length > 0) {
    return detail
      .map((item: { loc?: unknown[]; msg?: string }) => {
        const field = item.loc?.[item.loc.length - 1];
        return field ? `${String(field)}: ${item.msg}` : item.msg;
      })
      .join(" ");
  }
  return fallback;
}
