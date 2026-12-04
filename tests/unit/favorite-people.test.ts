import { describe, expect, it } from "vitest";
import { compactPersonNames, favoriteAvatarTone } from "@/components/favorites/favorite-people";

describe("favorite participant presentation", () => {
  it("uses the first name and distinguishes shared names with minimal complements", () => {
    const names = compactPersonNames([
      { id: "a", name: "  Gabriel Arantes de Oliveira " },
      { id: "b", name: "Gabriel Silva" },
      { id: "c", name: "Maximiliano Rodrigues Silva" },
      { id: "d", name: "Participante ensaio 1" },
      { id: "e", name: "Participante ensaio 2" },
    ]);
    expect(names.get("a")).toEqual({ first: "Gabriel", suffix: "A." });
    expect(names.get("b")).toEqual({ first: "Gabriel", suffix: "S." });
    expect(names.get("c")).toEqual({ first: "Maximiliano", suffix: "" });
    expect(names.get("d")?.suffix).toBe("1");
    expect(names.get("e")?.suffix).toBe("2");
  });

  it("assigns distinct stable suffixes to identical names regardless of order", () => {
    const people = [{ id: "2", name: "Alex Silva" }, { id: "1", name: "Alex Silva" }];
    expect(compactPersonNames(people)).toEqual(compactPersonNames(people.toReversed()));
    expect(compactPersonNames(people).get("1")?.suffix).toBe("·1");
    expect(compactPersonNames(people).get("2")?.suffix).toBe("·2");
  });

  it("uses the same bounded palette for a stable user ID", () => {
    expect(favoriteAvatarTone("gabriel")).toBe(favoriteAvatarTone("gabriel"));
    expect(new Set(["a", "b", "c", "d"].map(favoriteAvatarTone))).toEqual(new Set(["green", "purple", "blue", "warm"]));
  });
});
