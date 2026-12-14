import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getAvailableYears,
  getItemsForYearDesc,
  getUpcomingMonths,
  getYear,
  hasMultipleYears,
} from "./period";

/** Item with a "YYYY-MM" month, shaped like the history entries the helpers receive. */
interface MonthItem {
  id: string;
  month: string;
}

describe("getYear", () => {
  it("devuelve el año de un \"YYYY-MM\"", () => {
    expect(getYear("2026-04")).toBe("2026");
  });
});

describe("getAvailableYears", () => {
  it("devuelve los años sin repetir, del más nuevo al más viejo", () => {
    expect(getAvailableYears(["2025-03", "2026-01", "2025-11", "2024-12", "2026-05"]))
      .toEqual(["2026", "2025", "2024"]);
  });

  it("sin meses no hay años", () => {
    expect(getAvailableYears([])).toEqual([]);
  });
});

describe("getItemsForYearDesc", () => {
  const items: MonthItem[] = [
    { id: "a", month: "2026-02" },
    { id: "b", month: "2025-12" },
    { id: "c", month: "2026-11" },
    { id: "d", month: "2026-05" },
  ];

  it("filtra los ítems del año y los ordena del mes más nuevo al más viejo", () => {
    const result = getItemsForYearDesc(items, "2026", (item) => item.month);

    expect(result.map((item) => item.id)).toEqual(["c", "d", "a"]);
  });

  it("no modifica el array original", () => {
    getItemsForYearDesc(items, "2026", (item) => item.month);

    expect(items.map((item) => item.id)).toEqual(["a", "b", "c", "d"]);
  });
});

describe("hasMultipleYears", () => {
  it("es false si todos los meses son del mismo año", () => {
    expect(hasMultipleYears(["2026-01", "2026-12"])).toBe(false);
  });

  it("es true si los meses cubren dos años o más", () => {
    expect(hasMultipleYears(["2025-12", "2026-01"])).toBe(true);
  });
});

describe("getUpcomingMonths", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("devuelve el mes actual y los siguientes, en orden ascendente", () => {
    vi.setSystemTime(new Date("2026-04-15T15:00:00Z"));

    expect(getUpcomingMonths(3)).toEqual(["2026-04", "2026-05", "2026-06"]);
  });

  it("cruza de diciembre a enero del año siguiente", () => {
    vi.setSystemTime(new Date("2026-12-15T15:00:00Z"));

    expect(getUpcomingMonths(3)).toEqual(["2026-12", "2027-01", "2027-02"]);
  });
});
