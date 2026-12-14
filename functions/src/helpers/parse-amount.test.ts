import { describe, expect, it } from "vitest";
import { parseArgentineAmount, parseExpenseMessage } from "./parse-amount";

describe("parseArgentineAmount", () => {
  it("lee el formato argentino completo: punto = miles, coma = decimal", () => {
    expect(parseArgentineAmount("238.130,00")).toBe(238130);
    expect(parseArgentineAmount("9.444,32")).toBe(9444.32);
  });

  it("toma la coma sola como separador decimal", () => {
    expect(parseArgentineAmount("1000,50")).toBe(1000.5);
  });

  it("toma el punto solo como separador decimal", () => {
    expect(parseArgentineAmount("54.32")).toBe(54.32);
  });

  it("trunca a 2 decimales sin redondear", () => {
    expect(parseArgentineAmount("157.324")).toBe(157.32);
    expect(parseArgentineAmount("9.9999")).toBe(9.99);
  });

  it("lee \"1.500\" como 1,50: un punto sin coma siempre es decimal (decisión 2026-12-07)", () => {
    expect(parseArgentineAmount("1.500")).toBe(1.5);
  });

  it("lee un entero sin separadores", () => {
    expect(parseArgentineAmount("238130")).toBe(238130);
  });

  it("devuelve null ante un input que no es un número", () => {
    expect(parseArgentineAmount("abc")).toBeNull();
    expect(parseArgentineAmount("")).toBeNull();
  });
});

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
