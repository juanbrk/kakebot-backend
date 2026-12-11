import { describe, expect, it } from "vitest";
import { normalizeUserText } from "./wizard";

describe("normalizeUserText", () => {
  it("colapsa espacios, tabs y saltos de línea en un solo espacio, y recorta", () => {
    expect(normalizeUserText("  Pan\n\ny\tleche   entera  ")).toBe("Pan y leche entera");
  });

  it("quita caracteres de control", () => {
    expect(normalizeUserText("Pan\u0000\u0007 dulce\u007F")).toBe("Pan dulce");
  });

  it("no toca caracteres que el usuario puede escribir", () => {
    expect(normalizeUserText("Netflix_AR <Premium> & Co.")).toBe("Netflix_AR <Premium> & Co.");
  });
});
