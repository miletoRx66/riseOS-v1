import { describe, expect, it } from "vitest";
import { lerHashAuth, redirecionamentoLinkAuth } from "./authLinks";

const HASH_RECOVERY = "#access_token=at&refresh_token=rt&expires_in=3600&type=recovery";
const HASH_INVITE = "#access_token=at&refresh_token=rt&type=invite";

describe("redirecionamentoLinkAuth", () => {
  it("leva link de recuperação da raiz para a tela de definir senha", () => {
    expect(redirecionamentoLinkAuth("/", HASH_RECOVERY)).toBe(`/redefinir-senha${HASH_RECOVERY}`);
  });

  it("leva link de convite para a tela de definir senha", () => {
    expect(redirecionamentoLinkAuth("/", HASH_INVITE)).toBe(`/redefinir-senha${HASH_INVITE}`);
  });

  it("não redireciona quando já está na tela de definir senha", () => {
    expect(redirecionamentoLinkAuth("/redefinir-senha", HASH_RECOVERY)).toBeNull();
  });

  it("ignora outros tipos de link e navegação comum", () => {
    expect(redirecionamentoLinkAuth("/", "#access_token=at&type=magiclink")).toBeNull();
    expect(redirecionamentoLinkAuth("/tarefas", "")).toBeNull();
  });
});

describe("lerHashAuth", () => {
  it("extrai os tokens do link", () => {
    expect(lerHashAuth(HASH_RECOVERY)).toEqual({ tipo: "tokens", accessToken: "at", refreshToken: "rt" });
  });

  it("reconhece link expirado ou inválido", () => {
    expect(lerHashAuth("#error=access_denied&error_code=otp_expired")).toEqual({ tipo: "erro" });
  });

  it("exige os dois tokens", () => {
    expect(lerHashAuth("#access_token=at&type=recovery")).toEqual({ tipo: "vazio" });
    expect(lerHashAuth("")).toEqual({ tipo: "vazio" });
  });
});
