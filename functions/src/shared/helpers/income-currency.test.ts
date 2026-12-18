import { describe, expect, it } from "vitest";
import { readIncomeCurrency } from "./income-currency";

describe("readIncomeCurrency", () => {
  it("lee como ars un ingreso guardado antes de que existiera el campo currency", () => {
    expect(readIncomeCurrency(undefined)).toBe("ars");
  });

  it("respeta la moneda guardada", () => {
    expect(readIncomeCurrency("ars")).toBe("ars");
    expect(readIncomeCurrency("usd")).toBe("usd");
  });
});
