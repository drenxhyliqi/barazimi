import { describe, expect, it } from "vitest";
import { matchesName } from "@/lib/names";

describe("matchesName", () => {
  it("finds a name from its first letters, or those of the surname", () => {
    for (const typed of ["B", "bl", "BLE", "gas", "bleona g", " ble ", ""]) {
      expect(matchesName("Bleona Gashi", typed)).toBe(true);
    }
    expect(matchesName("Muhamet Hoxhaj-Rexhepi", "rex")).toBe(true);
  });
  it("ignores accents", () => {
    expect(matchesName("Çlirim Bërisha", "cl")).toBe(true);
    expect(matchesName("Çlirim Bërisha", "ber")).toBe(true);
  });
  it("does not match in the middle of a word", () => {
    expect(matchesName("Bleona Gashi", "eo")).toBe(false);
  });
});
