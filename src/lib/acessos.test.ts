import { describe, expect, it } from "vitest";
import { validarFormularioUsuario } from "./acessos";

describe("validarFormularioUsuario", () => {
  it("aceita administrador sem departamento de acesso", () => {
    expect(
      validarFormularioUsuario({ email: "a@risefinance.com.br", nome: "Ana", acesso: "admin", departamento_acesso: null }, true),
    ).toEqual({});
  });

  it("exige departamento para gestor, membro e leitor", () => {
    for (const acesso of ["manager", "member", "viewer"] as const) {
      expect(validarFormularioUsuario({ nome: "Ana", acesso, departamento_acesso: null }, false)).toHaveProperty(
        "departamento_acesso",
      );
    }
  });

  it("valida e-mail apenas no convite", () => {
    expect(validarFormularioUsuario({ email: "invalido", nome: "Ana", acesso: "admin", departamento_acesso: null }, true))
      .toHaveProperty("email");
    expect(validarFormularioUsuario({ email: "invalido", nome: "Ana", acesso: "admin", departamento_acesso: null }, false))
      .toEqual({});
  });

  it("exige nome", () => {
    expect(validarFormularioUsuario({ nome: "  ", acesso: "admin", departamento_acesso: null }, false)).toHaveProperty("nome");
  });
});
