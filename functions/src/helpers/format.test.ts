import { Timestamp } from "firebase-admin/firestore";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildDueDate,
  escapeHtml,
  formatDueDateDayMonth,
  getCurrentMonth,
  getDaysInMonth,
  getMonthLabel,
} from "./format";

describe("getDaysInMonth", () => {
  it("devuelve los días de cada mes", () => {
    expect(getDaysInMonth("2026-01")).toBe(31);
    expect(getDaysInMonth("2026-04")).toBe(30);
  });

  it("febrero tiene 29 días en año bisiesto y 28 en el resto", () => {
    expect(getDaysInMonth("2024-02")).toBe(29);
    expect(getDaysInMonth("2026-02")).toBe(28);
  });
});

describe("getMonthLabel", () => {
  it("devuelve el nombre del mes con el año", () => {
    expect(getMonthLabel("2026-04")).toBe("Abril 2026");
  });

  it("devuelve solo el nombre del mes si se pide", () => {
    expect(getMonthLabel("2026-12", true)).toBe("Diciembre");
  });
});

describe("escapeHtml", () => {
  it("escapa & < > y escapa el & primero, para no escapar dos veces", () => {
    expect(escapeHtml("<a&b>")).toBe("&lt;a&amp;b&gt;");
  });

  it("deja intacto el texto sin caracteres especiales", () => {
    expect(escapeHtml("Netflix_AR")).toBe("Netflix_AR");
  });
});

describe("buildDueDate", () => {
  it("ancla el vencimiento a mediodía UTC", () => {
    expect(buildDueDate(2026, 4, 20).toISOString()).toBe("2026-04-20T12:00:00.000Z");
  });
});

describe("formatDueDateDayMonth", () => {
  it("muestra el mismo día y mes en cualquier huso horario", () => {
    expect(formatDueDateDayMonth(Timestamp.fromDate(buildDueDate(2026, 4, 1)))).toBe("01/04");
  });
});

describe("getCurrentMonth", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("devuelve el mes actual como \"YYYY-MM\"", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-03-15T15:00:00Z"));

    expect(getCurrentMonth()).toBe("2026-03");
  });
});
