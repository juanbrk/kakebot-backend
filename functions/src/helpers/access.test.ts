import { describe, expect, it } from "vitest";
import { decideAccess, readAccessMode } from "./access";

describe("readAccessMode", () => {
  it("abre el acceso solo cuando el documento dice exactamente \"open\"", () => {
    expect(readAccessMode("open")).toBe("open");
  });

  it("deja el acceso cerrado cuando el documento dice \"closed\"", () => {
    expect(readAccessMode("closed")).toBe("closed");
  });

  it("deja el acceso cerrado cuando falta el documento o el campo", () => {
    expect(readAccessMode(undefined)).toBe("closed");
  });

  it("deja el acceso cerrado ante cualquier otro valor, incluido un error de tipeo", () => {
    expect(readAccessMode("Open")).toBe("closed");
    expect(readAccessMode("abierto")).toBe("closed");
    expect(readAccessMode(true)).toBe("closed");
  });
});

describe("decideAccess", () => {
  it("deja pasar a un usuario conocido con el acceso cerrado", () => {
    expect(decideAccess({ isKnownUser: true, mode: "closed", isStartCommand: false })).toBe("allow");
  });

  it("deja pasar a un usuario conocido con el acceso abierto, aunque mande /start", () => {
    expect(decideAccess({ isKnownUser: true, mode: "open", isStartCommand: true })).toBe("allow");
  });

  it("ignora a un desconocido que manda /start con el acceso cerrado", () => {
    expect(decideAccess({ isKnownUser: false, mode: "closed", isStartCommand: true })).toBe("ignore");
  });

  it("ignora a un desconocido que manda cualquier otra cosa con el acceso cerrado", () => {
    expect(decideAccess({ isKnownUser: false, mode: "closed", isStartCommand: false })).toBe("ignore");
  });

  it("crea la familia de uno cuando un desconocido manda /start con el acceso abierto", () => {
    expect(decideAccess({ isKnownUser: false, mode: "open", isStartCommand: true })).toBe("create-family-of-one");
  });

  it("ignora a un desconocido que no empieza por /start, aunque el acceso esté abierto", () => {
    expect(decideAccess({ isKnownUser: false, mode: "open", isStartCommand: false })).toBe("ignore");
  });
});
