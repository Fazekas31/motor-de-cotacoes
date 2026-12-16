import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { cotar } from "@/domain/cotacao/motor";
import type { Catalogo } from "@/domain/cotacao/types";
import {
  montarRegistroCotacao,
  novaCotacaoSchema,
  type RetratoCotacao,
} from "./snapshot";

function carregarCatalogoFixture(): Catalogo {
  const raw = readFileSync(resolve(process.cwd(), "data/dados.json"), "utf8");
  return JSON.parse(raw) as Catalogo;
}

describe("novaCotacaoSchema", () => {
  it("valida entrada completa com cliente, veiculo, cupom 10 e adesao combinada zero", () => {
    const parsed = novaCotacaoSchema.safeParse({
      cliente_nome: "Carlos Eduardo Silva",
      cliente_celular: "(11) 99876-5432",
      cliente_email: "carlos@exemplo.com",
      veiculo_placa: "ABC1D23",
      veiculo_tipo: "carro",
      veiculo_marca: "Hyundai",
      veiculo_modelo: "Creta Attitude 1.6 16V Flex Aut.",
      veiculo_ano: 2018,
      veiculo_fipe_centavos: 7782900,
      veiculo_uf: "sp",
      base_id: "ligados-internos",
      data_cotacao: "2026-12-14",
      plano_escolhido: "essencial",
      adicionais: { essencial: ["vidros_75"] },
      adesoes: { essencial: 0 },
      cupom_pct: 10,
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.veiculo_uf).toBe("SP");
      expect(parsed.data.veiculo_placa).toBe("ABC1D23");
      expect(parsed.data.adesoes).toEqual({ essencial: 0 });
    }
  });

  it("rejeita cupom fora de 5, 10 ou 15 e adesao negativa", () => {
    const parsed = novaCotacaoSchema.safeParse({
      cliente_nome: "Ana",
      cliente_celular: "11999990000",
      veiculo_tipo: "carro",
      veiculo_marca: "Fiat",
      veiculo_modelo: "Mobi",
      veiculo_ano: 2024,
      veiculo_fipe_centavos: 5500000,
      veiculo_uf: "SP",
      base_id: "ligados-internos",
      data_cotacao: "2026-12-14",
      adesoes: { essencial: -100 },
      cupom_pct: 20,
    });

    expect(parsed.success).toBe(false);
  });
});

describe("montarRegistroCotacao (R25/R26)", () => {
  const catalogo = carregarCatalogoFixture();

  it("congela retrato imutavel completo com servicos como texto, adicionais e validade +7 dias", () => {
    const entrada = novaCotacaoSchema.parse({
      cliente_nome: "Marina Costa",
      cliente_celular: "62991234567",
      cliente_email: "",
      veiculo_placa: "BRA2E19",
      veiculo_tipo: "carro",
      veiculo_marca: "Toyota",
      veiculo_modelo: "ETIOS XLS Sedan 1.5 Flex 16V 4p Mec.",
      veiculo_ano: 2014,
      veiculo_fipe_centavos: 4298500,
      veiculo_uf: "GO",
      base_id: "parceiros-a",
      data_cotacao: "2026-12-14",
      plano_escolhido: "essencial",
      adicionais: { essencial: ["vidros_75", "carro_reserva_mais_15_dias"] },
      adesoes: { essencial: 15000 },
      cupom_pct: 10,
    });

    const resultado = cotar(
      {
        data: entrada.data_cotacao,
        base: entrada.base_id,
        uf: entrada.veiculo_uf,
        tipo: entrada.veiculo_tipo,
        marca: entrada.veiculo_marca,
        modelo: entrada.veiculo_modelo,
        ano_modelo: entrada.veiculo_ano,
        valor_fipe_centavos: entrada.veiculo_fipe_centavos,
        plano: entrada.plano_escolhido,
        adicionais: entrada.adicionais,
        adesoes: entrada.adesoes,
        cupom_pct: entrada.cupom_pct,
      },
      catalogo,
    );

    expect(resultado.status).toBe("ok");
    if (resultado.status !== "ok") return;

    // Copia mutavel do catalogo para comprovar isolamento pos-gravacao (R26)
    const catalogoMutado: Catalogo = structuredClone(catalogo);
    const registro = montarRegistroCotacao({
      entrada,
      resultado,
      catalogo: catalogoMutado,
      vendedor: {
        id: "user-1",
        nome: "Lucas Vendedor",
        whatsapp: "11999991111",
      },
      emitidoEmIso: "2026-12-14T15:30:00.000Z",
    });

    // Simula edicoes futuras feitas pelo administrador apos a gravacao da cotacao
    catalogoMutado.servicos[0].nome = "SERVICO MUTADO";
    catalogoMutado.tabelas[0].adesao_padrao_centavos = 999999;

    const retrato = registro.retrato as RetratoCotacao;
    expect(registro.status).toBe("ok");
    expect(registro.valida_ate).toBe("2026-12-21");
    expect(registro.plano_escolhido).toBe("essencial");
    expect(registro.adesao_original_centavos).toBe(resultado.adesao_original_centavos);
    expect(registro.adesao_final_centavos).toBe(15000);
    expect(registro.mensalidade_final_centavos).toBe(
      retrato.status === "ok"
        ? retrato.planos.find((p) => p.escolhido)?.mensalidade_final_centavos
        : null,
    );

    expect(retrato.status).toBe("ok");
    if (retrato.status === "ok") {
      expect(retrato.emitido_em).toBe("2026-12-14T15:30:00.000Z");
      expect(retrato.valida_ate).toBe("2026-12-21");
      expect(retrato.regional_nome).toBe("Centro-Oeste");
      expect(retrato.categoria_nome).toBe("Carro");
      const essencial = retrato.planos.find((p) => p.plano === "essencial");
      expect(essencial).toBeDefined();
      expect(essencial?.escolhido).toBe(true);
      expect(essencial?.servicos.length).toBeGreaterThan(0);
      expect(essencial?.servicos.some((s) => s.nome === "SERVICO MUTADO")).toBe(false);
      expect(
        essencial?.adicionais
          .filter((a) => a.marcado)
          .map((a) => a.id)
          .sort(),
      ).toEqual(["carro_reserva_mais_15_dias", "vidros_75"]);
      expect(essencial?.adesao_final_centavos).toBe(15000);
    }
  });

  it("grava cotacao fora_da_tabela sem planos e com motivo explicito (P06)", () => {
    const entrada = novaCotacaoSchema.parse({
      cliente_nome: "Roberto Lima",
      cliente_celular: "11988887777",
      veiculo_tipo: "carro",
      veiculo_marca: "BMW",
      veiculo_modelo: "X2 SDRIVE 20i 2.0/2.0 TB A. Flex 16V Aut",
      veiculo_ano: 2021,
      veiculo_fipe_centavos: 16736800,
      veiculo_uf: "SP",
      base_id: "ligados-internos",
      data_cotacao: "2026-12-14",
    });

    const resultado = cotar(
      {
        data: entrada.data_cotacao,
        base: entrada.base_id,
        uf: entrada.veiculo_uf,
        tipo: entrada.veiculo_tipo,
        marca: entrada.veiculo_marca,
        modelo: entrada.veiculo_modelo,
        ano_modelo: entrada.veiculo_ano,
        valor_fipe_centavos: entrada.veiculo_fipe_centavos,
      },
      catalogo,
    );

    expect(resultado.status).toBe("fora_da_tabela");
    if (resultado.status !== "fora_da_tabela") return;

    const registro = montarRegistroCotacao({
      entrada,
      resultado,
      catalogo,
      vendedor: {
        id: "user-1",
        nome: "Lucas Vendedor",
        whatsapp: "11999991111",
      },
      emitidoEmIso: "2026-12-14T15:30:00.000Z",
    });

    expect(registro.status).toBe("fora_da_tabela");
    expect(registro.motivo_fora_tabela).toBe("acima_do_teto");
    expect(registro.plano_escolhido).toBeNull();
    expect(registro.mensalidade_final_centavos).toBeNull();
    expect(registro.retrato.status).toBe("fora_da_tabela");
    if (registro.retrato.status === "fora_da_tabela") {
      expect(registro.retrato.planos).toEqual([]);
      expect(registro.retrato.teto_centavos).toBe(resultado.teto_centavos);
    }
  });
});
