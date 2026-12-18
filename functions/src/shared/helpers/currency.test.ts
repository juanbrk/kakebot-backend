import { describe, expect, it } from "vitest";
import { formatARS, formatUSD } from "./currency";

describe("formatARS", () => {
  it("usa punto para miles y coma para decimales", () => {
    expect(formatARS(238130)).toBe("$ 238.130,00");
    expect(formatARS(12345.67)).toBe("$ 12.345,67");
  });

  it("siempre muestra 2 decimales", () => {
    expect(formatARS(0)).toBe("$ 0,00");
    expect(formatARS(99.5)).toBe("$ 99,50");
  });
});

describe("formatUSD", () => {
  it("usa el símbolo U$S y el formato argentino", () => {
    expect(formatUSD(49.47)).toBe("U$S 49,47");
    expect(formatUSD(12500)).toBe("U$S 12.500,00");
  });
});
