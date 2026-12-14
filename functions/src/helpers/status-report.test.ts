import { Timestamp } from "firebase-admin/firestore";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StatusReportEntry } from "../types/report.types";
import { buildDueDate } from "./format";
import { buildStatusReportText } from "./status-report";

/** Entry fields a test needs to describe one installment of December 2026. */
interface DecemberEntryParams {
  name: string;
  amount: number;
  dueDay: number;
  isPaid?: boolean;
}

/**
 * Builds a status-report entry whose installment falls due in December 2026.
 *
 * @param {DecemberEntryParams} params - Entry name, amount, due day and paid flag
 * @return {StatusReportEntry} Entry with its installment
 */
function decemberEntry({ name, amount, dueDay, isPaid = false }: DecemberEntryParams): StatusReportEntry {
  return {
    name,
    installment: { amount, dueDate: Timestamp.fromDate(buildDueDate(2026, 12, dueDay)), isPaid },
  };
}

describe("buildStatusReportText", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-15T15:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("sin entradas no hay reporte", () => {
    expect(buildStatusReportText({ title: "Estado de servicios", entries: [] })).toBeNull();
  });

  it("agrupa en las 5 secciones, en orden fijo, ordena por vencimiento y escapa los nombres", () => {
    const entries: StatusReportEntry[] = [
      { name: "Gimnasio", installment: null },
      decemberEntry({ name: "Seguro", amount: 45000, dueDay: 28 }),
      decemberEntry({ name: "Luz & Gas <Edenor>", amount: 23500.5, dueDay: 17 }),
      decemberEntry({ name: "Telefono", amount: 10000, dueDay: 5, isPaid: true }),
      decemberEntry({ name: "Internet", amount: 15000, dueDay: 15 }),
      decemberEntry({ name: "Agua", amount: 12000, dueDay: 10 }),
    ];

    expect(buildStatusReportText({ title: "Estado de servicios", entries })).toBe([
      "<b>Estado de servicios</b>",
      "",
      "<b>Vencidos</b>",
      "• Agua  $ 12.000,00 (venció 10/12)",
      "",
      "<b>Próximos a vencer</b>",
      "• Internet  $ 15.000,00 (vence 15/12)",
      "• Luz &amp; Gas &lt;Edenor&gt;  $ 23.500,50 (vence 17/12)",
      "",
      "<b>Pagados</b>",
      "• Telefono  $ 10.000,00 ✅",
      "",
      "<b>Pendientes</b>",
      "• Seguro  $ 45.000,00 (vence 28/12)",
      "",
      "<b>Sin cuota</b>",
      "• Gimnasio  Sin cuota este mes",
    ].join("\n"));
  });

  it("una cuota que vence dentro de 7 días es próxima; al octavo día pasa a pendiente", () => {
    const entries: StatusReportEntry[] = [
      decemberEntry({ name: "Dia 7", amount: 10000, dueDay: 22 }),
      decemberEntry({ name: "Dia 8", amount: 10000, dueDay: 23 }),
    ];

    expect(buildStatusReportText({ title: "Estado", entries })).toBe([
      "<b>Estado</b>",
      "",
      "<b>Próximos a vencer</b>",
      "• Dia 7  $ 10.000,00 (vence 22/12)",
      "",
      "<b>Pendientes</b>",
      "• Dia 8  $ 10.000,00 (vence 23/12)",
    ].join("\n"));
  });

  it("omite las secciones vacías", () => {
    const entries: StatusReportEntry[] = [decemberEntry({ name: "Telefono", amount: 10000, dueDay: 5, isPaid: true })];

    expect(buildStatusReportText({ title: "Estado", entries })).toBe([
      "<b>Estado</b>",
      "",
      "<b>Pagados</b>",
      "• Telefono  $ 10.000,00 ✅",
    ].join("\n"));
  });
});
