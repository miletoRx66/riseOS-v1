import { describe, expect, it, vi } from "vitest";

// Cliente falso que, como o real, depende de `this` dentro de rpc().
vi.mock("../supabase", () => {
  const cliente = {
    rest: { chamadas: [] as Array<[string, unknown]> },
    rpc(fn: string, args?: unknown) {
      this.rest.chamadas.push([fn, args]);
      return Promise.resolve({ data: fn === "listar_usuarios" ? [{ id: "1" }] : null, error: null });
    },
    functions: { invoke: vi.fn() },
  };
  return { supabase: cliente };
});

import { supabase } from "../supabase";
import { definirAcesso, listarUsuarios } from "./gestaoUsuarios";

describe("gestaoUsuarios", () => {
  it("chama rpc como método do cliente (não perde o this)", async () => {
    await expect(listarUsuarios()).resolves.toEqual([{ id: "1" }]);
  });

  it("não envia departamento de acesso para administrador", async () => {
    await definirAcesso("u1", {
      nome: "Ana",
      cargo: "CFO",
      departamento_id: "financeiro",
      acesso: "admin",
      departamento_acesso: "financeiro",
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const chamadas = (supabase as any).rest.chamadas;
    expect(chamadas.at(-1)).toEqual([
      "definir_acesso_usuario",
      {
        p_usuario_id: "u1",
        p_nome: "Ana",
        p_cargo: "CFO",
        p_departamento_id: "financeiro",
        p_acesso: "admin",
        p_departamento_acesso: null,
      },
    ]);
  });
});
