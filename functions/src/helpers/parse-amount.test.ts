import { describe, expect, it } from "vitest";
import { parseExpenseMessage } from "./parse-amount";

describe("parseExpenseMessage", () => {
  it("separa descripción y monto cuando el monto va al final", () => {
    expect(parseExpenseMessage("Panaderia 238.130,00")).toEqual({ description: "Panaderia", amount: 238130 });
  });

  it("separa descripción y monto cuando el monto va al inicio", () => {
    expect(parseExpenseMessage("1500 Supermercado")).toEqual({ description: "Supermercado", amount: 1500 });
  });

  it("normaliza la descripción: colapsa espacios y recorta", () => {
    expect(parseExpenseMessage("  Pan   y   leche   350  ")).toEqual({ description: "Pan y leche", amount: 350 });
  });

  it("rechaza un monto cero", () => {
    expect(parseExpenseMessage("Panaderia 0")).toBeNull();
  });

  it("rechaza un mensaje sin monto", () => {
    expect(parseExpenseMessage("Panaderia")).toBeNull();
  });
});
