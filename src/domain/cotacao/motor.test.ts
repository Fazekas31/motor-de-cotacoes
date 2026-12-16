import { describe, expect, it } from "vitest";
import dados from "../../../data/dados.json";
import { adicionarDiasIso, dividirMeioPraCima, normalizarTextoVeiculo } from "./math";
import { cotar } from "./motor";
import type { Catalogo, CotacaoInput } from "./types";

const catalogo = dados as unknown as Catalogo;

interface CasoConferencia {
  id: string;
  titulo: string;
  entrada: CotacaoInput;
  esperado: {
    status: "ok" | "fora_da_tabela";
    regional: string;
    tabela: string;
    categoria: string | null;
    faixa?: [number, number];
    participacao?: {
      tipo: "fixa" | "percentual";
      bps: number | null;
      valor_centavos: number;
    };
    cobra_rastreador?: boolean;
    adesao_final_centavos?: number;
    planos?: Array<{
      plano: string;
      selecionado: boolean;
      qtd_servicos: number;
      adicionais_marcados: string[];
      mensalidade_original_centavos: number;
      adicionais_centavos: number;
      mensalidade_final_centavos: number;
      adesao_original_centavos: number;
      adesao_final_centavos: number;
    }>;
    valida_ate?: string;
    motivo?: string;
    teto_centavos?: number | null;
    cobre_desde?: number | null;
  };
}

const casos = (dados as unknown as { casos_de_conferencia: { casos: CasoConferencia[] } })
  .casos_de_conferencia.casos;

function clonarCatalogo(): Catalogo {
  return structuredClone(catalogo);
}

describe("Utilitarios matematicos e normalizacao", () => {
  it("normaliza marca e modelo conforme R7", () => {
    expect(normalizarTextoVeiculo("VW - VolksWagen")).toBe("VWVOLKSWAGEN");
    expect(normalizarTextoVeiculo("Toro Freedom 2.0 16V")).toBe("TOROFREEDOM2016V");
    expect(normalizarTextoVeiculo("CITROËN")).toBe("CITROEN");
  });

  it("arredonda meio centavo pra cima conforme R17", () => {
    expect(dividirMeioPraCima(2580150n * 700n, 10000n)).toBe(180611);
    expect(dividirMeioPraCima(26467n * 90n, 100n)).toBe(23820);
    expect(dividirMeioPraCima(10010n * 95n, 100n)).toBe(9510);
  });

  it("soma 7 dias em UTC sem desvio de fuso ou virada de ano (R25)", () => {
    expect(adicionarDiasIso("2026-12-28", 7)).toBe("2027-01-04");
  });
});

describe("Motor de cotacoes - casos de conferencia (P01-P10)", () => {
  it.each(casos)("$id: $titulo", (caso) => {
    const resultado = cotar(caso.entrada, catalogo);

    expect(resultado.status).toBe(caso.esperado.status);

    if (caso.esperado.status === "ok" && resultado.status === "ok") {
      expect(resultado.regional).toBe(caso.esperado.regional);
      expect(resultado.tabela).toBe(caso.esperado.tabela);
      expect(resultado.categoria).toBe(caso.esperado.categoria);
      expect(resultado.faixa).toEqual(caso.esperado.faixa);
      expect(resultado.participacao).toEqual(caso.esperado.participacao);
      expect(resultado.cobra_rastreador).toBe(caso.esperado.cobra_rastreador);
      expect(resultado.adesao_final_centavos).toBe(caso.esperado.adesao_final_centavos);
      expect(resultado.valida_ate).toBe(caso.esperado.valida_ate);

      const planosResumo = resultado.planos.map((p) => ({
        plano: p.plano,
        selecionado: p.selecionado,
        qtd_servicos: p.qtd_servicos,
        adicionais_marcados: p.adicionais_marcados,
        mensalidade_original_centavos: p.mensalidade_original_centavos,
        adicionais_centavos: p.adicionais_centavos,
        mensalidade_final_centavos: p.mensalidade_final_centavos,
        adesao_original_centavos: p.adesao_original_centavos,
        adesao_final_centavos: p.adesao_final_centavos,
      }));
      expect(planosResumo).toEqual(caso.esperado.planos);
    }

    if (caso.esperado.status === "fora_da_tabela" && resultado.status === "fora_da_tabela") {
      expect(resultado.regional).toBe(caso.esperado.regional);
      expect(resultado.tabela).toBe(caso.esperado.tabela);
      expect(resultado.categoria).toBe(caso.esperado.categoria);
      expect(resultado.motivo).toBe(caso.esperado.motivo);
      expect(resultado.teto_centavos).toBe(caso.esperado.teto_centavos);
      expect(resultado.cobre_desde).toBe(caso.esperado.cobre_desde);
    }
  });
});

describe("Motor de cotacoes - regras R1 a R26 (borda, precedencia e erros)", () => {
  const entradaBase: CotacaoInput = {
    data: "2026-12-14",
    base: "ligados-internos",
    uf: "SP",
    tipo: "carro",
    marca: "Hyundai",
    modelo: "Creta Attitude 1.6 16V Flex Aut.",
    ano_modelo: 2018,
    valor_fipe_centavos: 7782900,
  };

  it("R1: aceita UF em minusculas e rejeita UF inexistente com uf_sem_regional", () => {
    const ok = cotar({ ...entradaBase, uf: "sp" }, catalogo);
    expect(ok.status).toBe("ok");

    const err = cotar({ ...entradaBase, uf: "XX" }, catalogo);
    expect(err).toEqual({
      status: "erro",
      codigo: "uf_sem_regional",
      mensagem: expect.any(String),
    });
  });

  it("R2: sem UF, falha com uf_obrigatoria para base multi-regional e funciona para base com 1 regional", () => {
    const err = cotar({ ...entradaBase, uf: undefined }, catalogo);
    expect(err.status).toBe("erro");
    if (err.status === "erro") {
      expect(err.codigo).toBe("uf_obrigatoria");
    }

    const cat = clonarCatalogo();
    cat.bases.push({
      id: "base-sul-exclusiva",
      nome: "Base Sul",
      publico: "interno",
      regionais: ["sul"],
    });
    const ok = cotar({ ...entradaBase, base: "base-sul-exclusiva", uf: "" }, cat);
    expect(ok.status).toBe("ok");
    if (ok.status === "ok") {
      expect(ok.regional).toBe("sul");
    }
  });

  it("R3: retorna base_inexistente e regional_fora_da_base", () => {
    const errBase = cotar({ ...entradaBase, base: "nao-existe" }, catalogo);
    expect(errBase.status).toBe("erro");
    if (errBase.status === "erro") {
      expect(errBase.codigo).toBe("base_inexistente");
    }

    const cat = clonarCatalogo();
    cat.bases[0].regionais = ["sul"];
    const errReg = cotar({ ...entradaBase, base: cat.bases[0].id, uf: "SP" }, cat);
    expect(errReg.status).toBe("erro");
    if (errReg.status === "erro") {
      expect(errReg.codigo).toBe("regional_fora_da_base");
    }
  });

  it("R4: respeita bordas de vigencia e retorna sem_tabela_vigente fora da janela", () => {
    const antiga = cotar({ ...entradaBase, data: "2026-09-29" }, catalogo);
    expect(antiga.status).toBe("ok");
    if (antiga.status === "ok") expect(antiga.tabela).toBe("sudeste-2026-09-18");

    const nova = cotar({ ...entradaBase, data: "2026-09-30" }, catalogo);
    expect(nova.status).toBe("ok");
    if (nova.status === "ok") expect(nova.tabela).toBe("sudeste-2026-09-30");

    const antes = cotar({ ...entradaBase, data: "2026-09-17" }, catalogo);
    expect(antes.status).toBe("erro");
    if (antes.status === "erro") expect(antes.codigo).toBe("sem_tabela_vigente");
  });

  it("R5 e R10: caminhao e van retornam fora_da_tabela com motivo sem_faixa", () => {
    const caminhao = cotar(
      {
        ...entradaBase,
        tipo: "caminhao",
        marca: "Volvo",
        modelo: "FH 540",
        valor_fipe_centavos: 45000000,
      },
      catalogo,
    );
    expect(caminhao).toMatchObject({
      status: "fora_da_tabela",
      categoria: "caminhao",
      motivo: "sem_faixa",
      teto_centavos: null,
      cobre_desde: null,
    });

    const van = cotar(
      {
        ...entradaBase,
        tipo: "carro",
        marca: "Fiat",
        modelo: "DUCATO CARGO 2.2 DIESEL (E6)",
        valor_fipe_centavos: 11000000,
      },
      catalogo,
    );
    expect(van).toMatchObject({
      status: "fora_da_tabela",
      categoria: "van",
      motivo: "sem_faixa",
    });
  });

  it("R8: versao exata vence familia em outra categoria, e familia mais longa vence mais curta", () => {
    // Na tabela sudeste-2026-09-18, VW tem familia GOLF em carro e versao exata GOLF GTI 350 TSI... em caminhonete_especial
    const golfGti = cotar(
      {
        ...entradaBase,
        data: "2026-09-20",
        marca: "VW - VolksWagen",
        modelo: "GOLF GTI 350 TSI 2.0 230CV 16V AUT.",
        valor_fipe_centavos: 12000000,
      },
      catalogo,
    );
    expect(golfGti.status).toBe("ok");
    if (golfGti.status === "ok") {
      expect(golfGti.categoria).toBe("caminhonete_especial");
    }

    // T-Cross cai em caminhonete_especial pela familia T-CROSS
    const tcross = cotar(
      {
        ...entradaBase,
        marca: "VW - VolksWagen",
        modelo: "T-Cross Sense 200 TSI 1.0 Flex Aut.",
        valor_fipe_centavos: 9500000,
      },
      catalogo,
    );
    expect(tcross.status).toBe("ok");
    if (tcross.status === "ok") {
      expect(tcross.categoria).toBe("caminhonete_especial");
    }
  });

  it("R9: verifica ano_minimo quando informado e ignora quando omitido", () => {
    const fordAntigo = cotar(
      {
        ...entradaBase,
        marca: "Ford",
        modelo: "KA GL 1.0",
        ano_modelo: 1992,
        valor_fipe_centavos: 1000000,
      },
      catalogo,
    );
    expect(fordAntigo).toMatchObject({
      status: "fora_da_tabela",
      categoria: "carro",
      motivo: "ano_nao_coberto",
      cobre_desde: 1993,
      teto_centavos: null,
    });

    const fordSemAno = cotar(
      {
        ...entradaBase,
        marca: "Ford",
        modelo: "KA GL 1.0",
        ano_modelo: null,
        valor_fipe_centavos: 1000000,
      },
      catalogo,
    );
    expect(fordSemAno.status).toBe("ok");
  });

  it("R13: retorna plano_indisponivel se plano escolhido nao existe na faixa/regional", () => {
    const res = cotar(
      {
        ...entradaBase,
        uf: "BA",
        marca: "Jeep",
        modelo: "COMPASS SPORT T270 1.3 TB 4x2 Flex Aut.",
        valor_fipe_centavos: 9938800,
        plano: "essencial",
      },
      catalogo,
    );
    expect(res.status).toBe("erro");
    if (res.status === "erro") {
      expect(res.codigo).toBe("plano_indisponivel");
    }
  });

  it("R14, R16, R18: adesao da faixa sobrepoe padrao, propaga cobra_rastreador e formata detalhe de servico", () => {
    const cat = clonarCatalogo();
    const tabelaSul = cat.tabelas.find((t) => t.id === "sul-2026-09-30")!;
    const faixa1 = tabelaSul.faixas.find((f) => f.categoria === "carro")!;
    faixa1.adesao_centavos = 19900;
    faixa1.cobra_rastreador = true;

    const res = cotar(
      {
        ...entradaBase,
        uf: "PR",
        marca: "Renault",
        modelo: "Clio 1.0",
        valor_fipe_centavos: 1400000,
      },
      cat,
    );
    expect(res.status).toBe("ok");
    if (res.status === "ok") {
      expect(res.adesao_final_centavos).toBe(19900);
      expect(res.cobra_rastreador).toBe(true);
      const guincho = res.planos[0].servicos.find((s) => s.id === "guincho_reboque");
      expect(guincho?.texto).toContain("— 200km de ida e 200km de volta");
    }
  });

  it("R19, R21: ignora adicional fora da composicao e rejeita adicionais conflitantes no mesmo plano", () => {
    const ignorado = cotar(
      {
        ...entradaBase,
        uf: "PE",
        tipo: "moto",
        marca: "HONDA",
        modelo: "CB 500F",
        valor_fipe_centavos: 2946500,
        plano: "motocicleta",
        adicionais: { motocicleta: ["uso_em_aplicativo"] },
      },
      catalogo,
    );
    expect(ignorado.status).toBe("ok");
    if (ignorado.status === "ok") {
      expect(ignorado.planos[0].adicionais_marcados).toEqual([]);
      expect(ignorado.planos[0].adicionais_centavos).toBe(0);
    }

    const cat = clonarCatalogo();
    const a15 = cat.adicionais.find((a) => a.id === "carro_reserva_mais_15_dias")!;
    a15.conflita_com = ["carro_reserva_mais_30_dias"];

    const conflito = cotar(
      {
        ...entradaBase,
        adicionais: {
          essencial: ["carro_reserva_mais_15_dias", "carro_reserva_mais_30_dias"],
        },
      },
      cat,
    );
    expect(conflito.status).toBe("erro");
    if (conflito.status === "erro") {
      expect(conflito.codigo).toBe("adicionais_conflitantes");
    }
  });

  it("R22 e R23: rejeita cupom invalido e aplica adesao combinada por plano", () => {
    const cupomErr = cotar({ ...entradaBase, cupom_pct: 7 }, catalogo);
    expect(cupomErr.status).toBe("erro");
    if (cupomErr.status === "erro") expect(cupomErr.codigo).toBe("entrada_invalida");

    const semPlano = cotar(
      {
        ...entradaBase,
        adesoes: { principal: 0, essencial: 15000 },
      },
      catalogo,
    );
    expect(semPlano.status).toBe("ok");
    if (semPlano.status === "ok") {
      expect(semPlano.adesao_final_centavos).toBe(24999);
      expect(semPlano.planos.find((p) => p.plano === "essencial")?.adesao_final_centavos).toBe(15000);
      expect(semPlano.planos.find((p) => p.plano === "principal")?.adesao_final_centavos).toBe(0);
    }

    const comPlano = cotar(
      {
        ...entradaBase,
        plano: "principal",
        adesoes: { principal: 0 },
      },
      catalogo,
    );
    expect(comPlano.status).toBe("ok");
    if (comPlano.status === "ok") {
      expect(comPlano.adesao_final_centavos).toBe(0);
      expect(comPlano.adesao_original_centavos).toBe(24999);
    }
  });
});
