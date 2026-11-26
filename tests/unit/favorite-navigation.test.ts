import { describe, expect, it } from "vitest";
import { favoritePurchaseHref, favoriteReturnPath } from "@/components/favorites/favorite-navigation";

describe("favorite purchase return boundary", () => {
  it("keeps only discovery criteria on the known Favorites route", () => {
    expect(favoriteReturnPath("/favorites?q=t%C3%AAnis&mine=1&qc=approved&newCollection=1&returnTo=https://evil.test")).toBe("/favorites?q=t%C3%AAnis&mine=1&qc=approved");
  });
  it.each([null, "https://evil.test/favorites", "//evil.test/favorites", "/favorites-other", "/favorites/../profile", "javascript:alert(1)"])("rejects alternate destinations: %s", value => {
    expect(favoriteReturnPath(value)).toBeNull();
  });
  it("encodes entity and return criteria independently without inventing another favorite", () => {
    const url = new URL(favoritePurchaseHref("item&other=1", "/favorites?collection=abc&q=ssd"), "https://loti.invalid");
    expect(url.pathname).toBe("/purchase");
    expect(url.searchParams.get("favorite")).toBe("item&other=1");
    expect(url.searchParams.get("returnTo")).toBe("/favorites?q=ssd&collection=abc");
    expect(new URL(favoritePurchaseHref(null, "/favorites"), url).searchParams.has("favorite")).toBe(false);
  });
  it("keeps a product anchor for the return, and discards unrelated fragments", () => {
    expect(favoriteReturnPath("/favorites?q=ssd#favorite-fav_123")).toBe("/favorites?q=ssd#favorite-fav_123");
    expect(favoriteReturnPath("/favorites#unrelated")).toBe("/favorites");
  });
});
