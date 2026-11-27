import { describe, expect, it } from "vitest";
import { summarizeFreightFunding } from "@/components/packages/package-funding-summary";

describe("funding presentation", () => {
  it("groups current native principal by participant and keeps all contributors in the total", () => {
    const sources = [
      { personId: "a", nativeMinor: 25000, kind: "balance" },
      { personId: "a", nativeMinor: 29059, kind: "pix" },
      { personId: "a", nativeMinor: 349, kind: "topup_fee" },
      { personId: "b", nativeMinor: 13894, kind: "balance" },
      { personId: "c", nativeMinor: 7009, kind: "balance" },
      { personId: "d", nativeMinor: 1898, kind: "card" },
      { personId: "e", nativeMinor: 100, kind: "balance" },
    ];

    expect(summarizeFreightFunding(sources)).toEqual({
      people: [
        { personId: "a", nativeMinor: 54059 },
        { personId: "b", nativeMinor: 13894 },
        { personId: "c", nativeMinor: 7009 },
        { personId: "d", nativeMinor: 1898 },
        { personId: "e", nativeMinor: 100 },
      ],
      distributionTotal: 76960,
    });
  });

  it("omits the bar when the projected contributions cannot be proportions", () => {
    expect(summarizeFreightFunding([])).toEqual({ people: [], distributionTotal: 0 });
    expect(summarizeFreightFunding([
      { personId: "a", nativeMinor: 0, kind: "balance" },
      { personId: "b", nativeMinor: 100, kind: "balance" },
      { personId: "c", nativeMinor: -1, kind: "pix" },
    ])).toEqual({
      people: [{ personId: "b", nativeMinor: 100 }, { personId: "c", nativeMinor: -1 }],
      distributionTotal: 0,
    });
  });
});
