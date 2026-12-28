import { describe, expect, it } from "vitest";
import { isValidWebhookSecret } from "./webhook-secret";

const SECRET = "s3cr3t-Token_from-Telegram";

describe("isValidWebhookSecret", () => {
  it("acepta el pedido cuando el header trae exactamente el secreto", () => {
    expect(isValidWebhookSecret(SECRET, SECRET)).toBe(true);
  });

  it("rechaza el pedido cuando el header no viene", () => {
    expect(isValidWebhookSecret(undefined, SECRET)).toBe(false);
  });

  it("rechaza el pedido cuando el header trae otro secreto del mismo largo", () => {
    const sameLengthSecret = SECRET.slice(0, -1) + "X";
    expect(isValidWebhookSecret(sameLengthSecret, SECRET)).toBe(false);
  });

  it("rechaza el pedido cuando el header trae un secreto de otro largo", () => {
    expect(isValidWebhookSecret(SECRET + "extra", SECRET)).toBe(false);
  });

  it("distingue mayúsculas de minúsculas", () => {
    expect(isValidWebhookSecret(SECRET.toUpperCase(), SECRET)).toBe(false);
  });

  it("rechaza todo cuando el secreto esperado está vacío, aunque el header también lo esté", () => {
    expect(isValidWebhookSecret("", "")).toBe(false);
    expect(isValidWebhookSecret(undefined, "")).toBe(false);
    expect(isValidWebhookSecret("cualquiera", "")).toBe(false);
  });
});
