import { describe, expect, it } from "vitest";
import { isBulkMessage, parseBulkLines, stripLinePrefix } from "./bulk-parse";

describe("isBulkMessage", () => {
  it("una sola línea no es un mensaje bulk", () => {
    expect(isBulkMessage("Panaderia 350")).toBe(false);
  });

  it("dos líneas o más son un mensaje bulk", () => {
    expect(isBulkMessage("Panaderia 350\nVerduleria 1200")).toBe(true);
  });

  it("las líneas en blanco no cuentan", () => {
    expect(isBulkMessage("Panaderia 350\n\n   \n")).toBe(false);
  });
});

describe("stripLinePrefix", () => {
  it("quita la numeración de la línea", () => {
    expect(stripLinePrefix("1. Pan 100")).toBe("Pan 100");
  });

  it("quita el guion de viñeta", () => {
    expect(stripLinePrefix("- Pan 100")).toBe("Pan 100");
  });

  it("también se come un monto al inicio de la línea (bug latente, decisión 2026-12-07)", () => {
    expect(stripLinePrefix("100 Pan")).toBe("Pan");
  });
});

describe("parseBulkLines", () => {
  it("separa las líneas válidas de las fallidas, guardando la línea original recortada", () => {
    const result = parseBulkLines("1. Pan 100\n- Leche 350,50\n  sin monto  \n\nVerduleria 1.200,00");

    expect(result.parsed).toEqual([
      { description: "Pan", amount: 100 },
      { description: "Leche", amount: 350.5 },
      { description: "Verduleria", amount: 1200 },
    ]);
    expect(result.failedLines).toEqual(["sin monto"]);
  });

  it("una línea con el monto al inicio falla en bulk, aunque suelta se parsee (bug latente, decisión 2026-12-07)", () => {
    const result = parseBulkLines("100 Pan\nLeche 350");

    expect(result.parsed).toEqual([{ description: "Leche", amount: 350 }]);
    expect(result.failedLines).toEqual(["100 Pan"]);
  });
});
