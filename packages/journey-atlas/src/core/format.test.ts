import { describe, expect, it } from "vitest";
import { formatKm } from "./index";

describe("formatKm", () => {
  it("keeps one decimal under 10 km", () => {
    expect(formatKm(1.5)).toBe("1.5 km");
    expect(formatKm(1)).toBe("1.0 km");
    expect(formatKm(9.94)).toBe("9.9 km");
  });

  it("rounds and groups from 10 km up", () => {
    expect(formatKm(1200, "en-US")).toBe("1,200 km");
    expect(formatKm(10.4)).toBe("10 km");
    expect(formatKm(123456.7, "en-US")).toBe("123,457 km");
  });

  it("honours the locale", () => {
    expect(formatKm(1.5, "de-DE")).toBe("1,5 km");
    expect(formatKm(1200, "de-DE")).toBe("1.200 km");
  });
});
