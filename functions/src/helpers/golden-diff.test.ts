import { describe, expect, it } from "vitest";
import { compareGoldenReports, diffLines } from "./golden-diff";

const MARCH = {
  detail: ["<b>Reporte Marzo 2026</b>", "", "<b>COMIDA</b> $ 12.345,00", "  • Pronto  $ 12.345,00"].join("\n"),
  balance: ["<b>Balance Marzo 2026</b>", "", "<b>EGRESOS</b> $ 12.345,00"].join("\n"),
};

const APRIL = {
  detail: "<b>Reporte Abril 2026</b>",
  balance: "<b>Balance Abril 2026</b>",
};

describe("compareGoldenReports", () => {
  it("no marca diferencias cuando cada mes coincide con su referencia", () => {
    const result = compareGoldenReports({
      golden: { "2026-03": MARCH, "2026-04": APRIL },
      current: { "2026-03": { ...MARCH }, "2026-04": { ...APRIL } },
    });
    expect(result).toEqual({
      matchingMonths: ["2026-03", "2026-04"],
      changedMonths: [],
      missingMonths: [],
      newMonths: [],
      hasDifferences: false,
    });
  });

  it("marca el mes y el campo que cambiaron, con las líneas que se fueron y las que llegaron", () => {
    const changedDetail = MARCH.detail.replace("  • Pronto  $ 12.345,00", "  • Pronto  $ 54.321,00");
    const result = compareGoldenReports({
      golden: { "2026-03": MARCH },
      current: { "2026-03": { ...MARCH, detail: changedDetail } },
    });
    expect(result.hasDifferences).toBe(true);
    expect(result.changedMonths).toEqual([
      {
        month: "2026-03",
        fields: [{ field: "detail", removedLines: ["  • Pronto  $ 12.345,00"], addedLines: ["  • Pronto  $ 54.321,00"] }],
      },
    ]);
  });

  it("cuenta como diferencia un mes de la referencia que ya no tiene reporte", () => {
    const result = compareGoldenReports({ golden: { "2026-03": MARCH, "2026-04": APRIL }, current: { "2026-03": MARCH } });
    expect(result.missingMonths).toEqual(["2026-04"]);
    expect(result.hasDifferences).toBe(true);
  });

  it("informa un mes nuevo sin contarlo como diferencia (datos cargados después de la referencia)", () => {
    const result = compareGoldenReports({ golden: { "2026-03": MARCH }, current: { "2026-03": MARCH, "2026-12": APRIL } });
    expect(result.newMonths).toEqual(["2026-12"]);
    expect(result.hasDifferences).toBe(false);
  });

  it("devuelve los meses ordenados aunque lleguen desordenados", () => {
    const result = compareGoldenReports({
      golden: { "2026-04": APRIL, "2026-03": MARCH },
      current: { "2026-04": APRIL, "2026-03": MARCH },
    });
    expect(result.matchingMonths).toEqual(["2026-03", "2026-04"]);
  });
});

describe("diffLines", () => {
  it("un cambio solo de orden no deja líneas sueltas, pero los textos siguen siendo distintos", () => {
    expect(diffLines({ before: "a\nb", after: "b\na" })).toEqual({ removedLines: [], addedLines: [] });
  });

  it("respeta las líneas repetidas: una copia de menos es una línea que se fue", () => {
    expect(diffLines({ before: "x\nx\ny", after: "x\ny" })).toEqual({ removedLines: ["x"], addedLines: [] });
  });
});
