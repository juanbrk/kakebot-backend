import { describe, expect, it } from "vitest";
import {
  chunkItems,
  FAMILY_OWNED_COLLECTIONS,
  isScopedByTelegramUser,
  MAX_BATCH_SIZE,
  planOwnershipBackfill,
} from "./migration-plan";

describe("planOwnershipBackfill", () => {
  const owner = { familyId: "fam1", createdByUserId: "user1" };

  it("completa los dos campos en un documento histórico", () => {
    expect(planOwnershipBackfill({ documentData: {}, ...owner })).toEqual(owner);
  });

  it("completa solo el campo que falta", () => {
    expect(planOwnershipBackfill({ documentData: { familyId: "fam1" }, ...owner }))
      .toEqual({ createdByUserId: "user1" });
  });

  it("no hace nada si el documento ya está completo (idempotencia)", () => {
    expect(planOwnershipBackfill({ documentData: owner, ...owner })).toBeNull();
  });

  it("nunca pisa un familyId que ya tiene otro valor", () => {
    const patch = planOwnershipBackfill({
      documentData: { familyId: "otra", createdByUserId: "otro" },
      ...owner,
    });
    expect(patch).toBeNull();
  });

  it("trata un campo vacío como faltante", () => {
    expect(planOwnershipBackfill({ documentData: { familyId: "" }, ...owner })).toEqual(owner);
  });
});

describe("chunkItems", () => {
  it("corta en grupos del tamaño pedido y deja el resto al final", () => {
    expect(chunkItems([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });

  it("devuelve una lista vacía si no hay ítems", () => {
    expect(chunkItems([], 400)).toEqual([]);
  });

  it("rechaza un tamaño menor a 1", () => {
    expect(() => chunkItems([1], 0)).toThrow();
  });

  it("MAX_BATCH_SIZE queda por debajo del límite de 500 de Firestore", () => {
    expect(MAX_BATCH_SIZE).toBeLessThanOrEqual(400);
  });
});

describe("FAMILY_OWNED_COLLECTIONS", () => {
  it("cubre las 11 colecciones con propiedad de familia, sin repetir", () => {
    expect(new Set(FAMILY_OWNED_COLLECTIONS).size).toBe(11);
  });
});

describe("isScopedByTelegramUser", () => {
  it("categories no se filtra por usuario: no tiene telegramUserId y hoy es global", () => {
    expect(isScopedByTelegramUser("categories")).toBe(false);
  });

  it("el resto de las colecciones con propiedad de familia se filtra por usuario", () => {
    const scoped = FAMILY_OWNED_COLLECTIONS.filter((collection) => collection !== "categories");
    expect(scoped.every(isScopedByTelegramUser)).toBe(true);
  });
});
