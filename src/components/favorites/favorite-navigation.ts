const filterKeys = ["q", "mine", "person", "platform", "qc", "price", "collection"];

/** This is a return to one known app page, never a general redirect. */
export function favoriteReturnPath(value: string | null): string | null {
  if (!value?.startsWith("/favorites")) return null;
  try {
    const url = new URL(value, "https://loti.invalid");
    if (url.origin !== "https://loti.invalid" || url.pathname !== "/favorites") return null;
    const query = new URLSearchParams();
    for (const key of filterKeys) { const entry = url.searchParams.get(key); if (entry) query.set(key, entry); }
    const anchor = /^#favorite-[a-zA-Z0-9_-]{1,200}$/.test(url.hash) ? url.hash : "";
    return "/favorites" + (query.size ? `?${query}` : "") + anchor;
  } catch { return null; }
}

export function favoritePurchaseHref(favoriteId: string | null, returnPath: string) {
  const query = new URLSearchParams();
  if (favoriteId) query.set("favorite", favoriteId);
  query.set("returnTo", favoriteReturnPath(returnPath) ?? "/favorites");
  return `/purchase?${query}`;
}
