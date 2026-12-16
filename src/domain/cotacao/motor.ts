import {
  adicionarDiasIso,
  dividirMeioPraCima,
  normalizarTextoVeiculo,
  validarDataIso,
} from "./math";
import type {
  Adicional,
  AdicionalCotado,
  Base,
  Catalogo,
  Categoria,
  CodigoErro,
  CotacaoErro,
  CotacaoForaDaTabela,
  CotacaoInput,
  CotacaoOk,
  CotacaoResultado,
  CupomPct,
  FaixaPreco,
  MarcaLista,
  MotivoForaDaTabela,
  ParticipacaoCalculada,
  Plano,
  PlanoCotado,
  Regional,
  Servico,
  ServicoResolvido,
  TabelaPreco,
  TipoVeiculo,
} from "./types";

const CUPONS_PERMITIDOS = new Set<number>([5, 10, 15]);

const CATEGORIAS_POR_TIPO: Record<TipoVeiculo, readonly string[]> = {
  carro: ["carro", "importado", "caminhonete_especial", "van"],
  moto: ["moto"],
  caminhao: ["caminhao"],
};

function erro(codigo: CodigoErro, mensagem: string): CotacaoErro {
  return { status: "erro", codigo, mensagem };
}

function foraDaTabela(params: {
  regional: string;
  tabela: string;
  categoria: string | null;
  motivo: MotivoForaDaTabela;
  mensagem: string;
  teto_centavos: number | null;
  cobre_desde: number | null;
}): CotacaoForaDaTabela {
  return { status: "fora_da_tabela", ...params };
}

function ehCupomValido(valor: number): valor is CupomPct {
  return CUPONS_PERMITIDOS.has(valor);
}

function validarEntradaBasica(input: CotacaoInput): CotacaoErro | null {
  if (!validarDataIso(input.data)) {
    return erro("entrada_invalida", "Data da cotacao invalida. Use AAAA-MM-DD.");
  }
  if (!Number.isInteger(input.valor_fipe_centavos) || input.valor_fipe_centavos < 0) {
    return erro("entrada_invalida", "Valor FIPE deve ser um inteiro em centavos >= 0.");
  }
  if (
    input.ano_modelo !== undefined &&
    input.ano_modelo !== null &&
    (!Number.isInteger(input.ano_modelo) || input.ano_modelo < 1900)
  ) {
    return erro("entrada_invalida", "Ano do modelo invalido.");
  }
  if (input.cupom_pct !== undefined && input.cupom_pct !== null) {
    if (!Number.isInteger(input.cupom_pct) || !ehCupomValido(input.cupom_pct)) {
      return erro("entrada_invalida", "Cupom permitido apenas para 5%, 10% ou 15%.");
    }
  }
  if (input.adesoes) {
    for (const [planoId, valor] of Object.entries(input.adesoes)) {
      if (!Number.isInteger(valor) || valor < 0) {
        return erro(
          "entrada_invalida",
          `Adesao combinada invalida para o plano ${planoId}.`,
        );
      }
    }
  }
  return null;
}

function resolverRegional(
  input: CotacaoInput,
  base: Base,
  catalogo: Catalogo,
): { ok: true; regional: Regional } | { ok: false; erro: CotacaoErro } {
  const ufLimpa = input.uf?.trim().toUpperCase() ?? "";

  if (!ufLimpa) {
    if (base.regionais.length === 1) {
      const regionalId = base.regionais[0];
      const regional = catalogo.regionais.find((r) => r.id === regionalId);
      if (!regional) {
        return {
          ok: false,
          erro: erro("regional_fora_da_base", "Regional configurada na base nao existe."),
        };
      }
      return { ok: true, regional };
    }
    return {
      ok: false,
      erro: erro("uf_obrigatoria", "Escolha o estado de circulacao"),
    };
  }

  const regional = catalogo.regionais.find((r) =>
    r.ufs.some((uf) => uf.toUpperCase() === ufLimpa),
  );
  if (!regional) {
    return {
      ok: false,
      erro: erro("uf_sem_regional", `UF ${ufLimpa} nao pertence a nenhuma regional.`),
    };
  }
  if (!base.regionais.includes(regional.id)) {
    return {
      ok: false,
      erro: erro(
        "regional_fora_da_base",
        `A base ${base.nome} nao atende a regional ${regional.nome}.`,
      ),
    };
  }
  return { ok: true, regional };
}

function resolverTabelaVigente(
  regionalId: string,
  data: string,
  tabelas: TabelaPreco[],
): TabelaPreco | null {
  const vigentes = tabelas.filter((t) => {
    if (t.regional !== regionalId) return false;
    if (t.vigente_de > data) return false;
    if (t.vigente_ate !== null && t.vigente_ate !== "" && data > t.vigente_ate) {
      return false;
    }
    return true;
  });
  if (vigentes.length === 0) return null;
  vigentes.sort((a, b) => b.vigente_de.localeCompare(a.vigente_de));
  return vigentes[0];
}

interface MatchCategoria {
  categoria: Categoria;
  marcaEntry: MarcaLista | null;
  tier: "versao" | "familia" | "direto";
  familiaLen: number;
}

function resolverCategoria(
  input: CotacaoInput,
  tabela: TabelaPreco,
  catalogo: Catalogo,
): MatchCategoria | null {
  const categoriasMap = new Map<string, Categoria>(
    catalogo.categorias.map((c) => [c.id, c]),
  );

  if (input.tipo === "caminhao") {
    const cat = categoriasMap.get("caminhao");
    if (!cat) return null;
    return { categoria: cat, marcaEntry: null, tier: "direto", familiaLen: 0 };
  }

  const lista = catalogo.listas_de_veiculos[tabela.lista_de_veiculos];
  if (!lista) return null;

  const marcaNorm = normalizarTextoVeiculo(input.marca);
  const modeloNorm = normalizarTextoVeiculo(input.modelo);
  if (!marcaNorm || !modeloNorm) return null;

  const candidatas = CATEGORIAS_POR_TIPO[input.tipo];
  const matches: MatchCategoria[] = [];

  for (const catId of candidatas) {
    const categoria = categoriasMap.get(catId);
    const marcas = lista[catId];
    if (!categoria || !marcas) continue;

    for (const marcaEntry of marcas) {
      if (normalizarTextoVeiculo(marcaEntry.marca) !== marcaNorm) continue;

      const temVersaoExata = marcaEntry.versoes.some(
        (v) => normalizarTextoVeiculo(v) === modeloNorm,
      );
      if (temVersaoExata) {
        matches.push({ categoria, marcaEntry, tier: "versao", familiaLen: 0 });
        continue;
      }

      let maiorFamilia = 0;
      for (const fam of marcaEntry.familias) {
        const famNorm = normalizarTextoVeiculo(fam);
        if (famNorm.length > 0 && modeloNorm.startsWith(famNorm)) {
          if (famNorm.length > maiorFamilia) {
            maiorFamilia = famNorm.length;
          }
        }
      }
      if (maiorFamilia > 0) {
        matches.push({
          categoria,
          marcaEntry,
          tier: "familia",
          familiaLen: maiorFamilia,
        });
      }
    }
  }

  if (matches.length === 0) return null;

  matches.sort((a, b) => {
    if (a.tier !== b.tier) {
      return a.tier === "versao" ? -1 : 1;
    }
    if (a.tier === "familia" && b.tier === "familia" && a.familiaLen !== b.familiaLen) {
      return b.familiaLen - a.familiaLen;
    }
    return a.categoria.desempate - b.categoria.desempate;
  });

  return matches[0];
}

function calcularParticipacao(
  faixa: FaixaPreco,
  valorFipeCentavos: number,
): ParticipacaoCalculada {
  if (faixa.participacao.tipo === "fixa") {
    return {
      tipo: "fixa",
      bps: null,
      valor_centavos: faixa.participacao.centavos,
    };
  }
  const valor = dividirMeioPraCima(
    BigInt(valorFipeCentavos) * BigInt(faixa.participacao.bps),
    10000n,
  );
  return {
    tipo: "percentual",
    bps: faixa.participacao.bps,
    valor_centavos: valor,
  };
}

function resolverServicosPlano(
  plano: Plano,
  regionalId: string,
  servicosMap: Map<string, Servico>,
): ServicoResolvido[] {
  const comp = plano.composicao[regionalId];
  if (!comp) return [];

  return comp.servicos.map((ref) => {
    const servico = servicosMap.get(ref.servico);
    const nome = servico?.nome ?? ref.servico;
    const detalhe = ref.detalhe ?? null;
    const texto = detalhe ? `${nome} — ${detalhe}` : nome;
    return {
      id: ref.servico,
      nome,
      detalhe,
      texto,
    };
  });
}

function resolverAdicionaisPlano(params: {
  plano: Plano;
  regionalId: string;
  marcadosInput: string[];
  adicionaisMap: Map<string, Adicional>;
}): { ok: true; cotados: AdicionalCotado[]; soma: number } | { ok: false; erro: CotacaoErro } {
  const { plano, regionalId, marcadosInput, adicionaisMap } = params;
  const comp = plano.composicao[regionalId];
  const oferecidos = comp?.adicionais ?? [];
  const solicitados = new Set(marcadosInput);

  const cotados: AdicionalCotado[] = [];
  const idsMarcados: string[] = [];
  let soma = 0;

  for (const ref of oferecidos) {
    const def = adicionaisMap.get(ref.adicional);
    const preco = ref.preco_centavos ?? def?.preco_centavos ?? 0;
    const marcado = solicitados.has(ref.adicional);
    if (marcado) {
      idsMarcados.push(ref.adicional);
      soma += preco;
    }
    cotados.push({
      id: ref.adicional,
      nome: def?.nome ?? ref.adicional,
      preco_centavos: preco,
      marcado,
    });
  }

  for (let i = 0; i < idsMarcados.length; i++) {
    const idA = idsMarcados[i];
    const defA = adicionaisMap.get(idA);
    for (let j = i + 1; j < idsMarcados.length; j++) {
      const idB = idsMarcados[j];
      const defB = adicionaisMap.get(idB);
      const conflita =
        (defA?.conflita_com.includes(idB) ?? false) ||
        (defB?.conflita_com.includes(idA) ?? false);
      if (conflita) {
        return {
          ok: false,
          erro: erro(
            "adicionais_conflitantes",
            `Adicionais conflitantes no plano ${plano.nome}: ${defA?.nome ?? idA} e ${defB?.nome ?? idB}.`,
          ),
        };
      }
    }
  }

  return { ok: true, cotados, soma };
}

export function cotar(input: CotacaoInput, catalogo: Catalogo): CotacaoResultado {
  const erroBasico = validarEntradaBasica(input);
  if (erroBasico) return erroBasico;

  const base = catalogo.bases.find((b) => b.id === input.base);
  if (!base) {
    return erro("base_inexistente", `Base ${input.base} nao existe.`);
  }

  const regionalRes = resolverRegional(input, base, catalogo);
  if (!regionalRes.ok) return regionalRes.erro;
  const { regional } = regionalRes;

  const tabela = resolverTabelaVigente(regional.id, input.data, catalogo.tabelas);
  if (!tabela) {
    return erro(
      "sem_tabela_vigente",
      `Nenhuma tabela vigente para ${regional.nome} na data ${input.data}.`,
    );
  }

  const matchCategoria = resolverCategoria(input, tabela, catalogo);
  if (!matchCategoria) {
    return foraDaTabela({
      regional: regional.id,
      tabela: tabela.id,
      categoria: null,
      motivo: "nao_coberto",
      mensagem: "Sem plano disponivel para esse veiculo",
      teto_centavos: null,
      cobre_desde: null,
    });
  }

  const categoriaId = matchCategoria.categoria.id;

  if (
    matchCategoria.marcaEntry?.ano_minimo != null &&
    input.ano_modelo != null &&
    input.ano_modelo < matchCategoria.marcaEntry.ano_minimo
  ) {
    return foraDaTabela({
      regional: regional.id,
      tabela: tabela.id,
      categoria: categoriaId,
      motivo: "ano_nao_coberto",
      mensagem: `Cobertura apenas a partir do ano ${matchCategoria.marcaEntry.ano_minimo}.`,
      teto_centavos: null,
      cobre_desde: matchCategoria.marcaEntry.ano_minimo,
    });
  }

  const faixasDaCategoria = tabela.faixas.filter((f) => f.categoria === categoriaId);
  if (faixasDaCategoria.length === 0) {
    return foraDaTabela({
      regional: regional.id,
      tabela: tabela.id,
      categoria: categoriaId,
      motivo: "sem_faixa",
      mensagem: `Sem faixa de preco para a categoria ${matchCategoria.categoria.nome}.`,
      teto_centavos: null,
      cobre_desde: null,
    });
  }

  const tetoCategoria =
    tabela.teto_centavos[categoriaId] ??
    Math.max(...faixasDaCategoria.map((f) => f.fipe_ate_centavos));

  if (input.valor_fipe_centavos > tetoCategoria) {
    return foraDaTabela({
      regional: regional.id,
      tabela: tabela.id,
      categoria: categoriaId,
      motivo: "acima_do_teto",
      mensagem: `Valor FIPE acima do teto da categoria.`,
      teto_centavos: tetoCategoria,
      cobre_desde: null,
    });
  }

  const faixa = faixasDaCategoria.find(
    (f) =>
      input.valor_fipe_centavos >= f.fipe_de_centavos &&
      input.valor_fipe_centavos <= f.fipe_ate_centavos,
  );
  if (!faixa) {
    return foraDaTabela({
      regional: regional.id,
      tabela: tabela.id,
      categoria: categoriaId,
      motivo: "sem_faixa",
      mensagem: "Nenhuma faixa encontrada para o valor FIPE informado.",
      teto_centavos: tetoCategoria,
      cobre_desde: null,
    });
  }

  const planosDisponiveis = catalogo.planos
    .filter(
      (p) =>
        faixa.mensalidades[p.id] !== undefined && p.regionais.includes(regional.id),
    )
    .sort((a, b) => a.ordem - b.ordem);

  if (planosDisponiveis.length === 0) {
    return erro(
      "sem_plano_na_faixa",
      "Nenhum plano disponivel nesta faixa para a regional.",
    );
  }

  const planoEscolhido = input.plano ?? null;
  if (planoEscolhido && !planosDisponiveis.some((p) => p.id === planoEscolhido)) {
    return erro(
      "plano_indisponivel",
      `O plano ${planoEscolhido} nao esta disponivel para esta cotacao.`,
    );
  }

  const adesaoTabela = faixa.adesao_centavos ?? tabela.adesao_padrao_centavos;
  const participacao = calcularParticipacao(faixa, input.valor_fipe_centavos);
  const cupomPct: CupomPct | null =
    input.cupom_pct != null && ehCupomValido(input.cupom_pct)
      ? input.cupom_pct
      : null;

  const servicosMap = new Map<string, Servico>(
    catalogo.servicos.map((s) => [s.id, s]),
  );
  const adicionaisMap = new Map<string, Adicional>(
    catalogo.adicionais.map((a) => [a.id, a]),
  );

  const planosCotados: PlanoCotado[] = [];
  for (const plano of planosDisponiveis) {
    const mensalidadeOriginal = faixa.mensalidades[plano.id];
    const marcadosInput = input.adicionais?.[plano.id] ?? [];

    const adicionaisRes = resolverAdicionaisPlano({
      plano,
      regionalId: regional.id,
      marcadosInput,
      adicionaisMap,
    });
    if (!adicionaisRes.ok) return adicionaisRes.erro;

    const subtotal = mensalidadeOriginal + adicionaisRes.soma;
    const mensalidadeFinal = cupomPct
      ? dividirMeioPraCima(BigInt(subtotal) * BigInt(100 - cupomPct), 100n)
      : subtotal;

    const adesaoFinalPlano = input.adesoes?.[plano.id] ?? adesaoTabela;
    const servicos = resolverServicosPlano(plano, regional.id, servicosMap);

    planosCotados.push({
      plano: plano.id,
      nome: plano.nome,
      descricao: plano.descricao,
      selecionado: plano.id === planoEscolhido,
      servicos,
      qtd_servicos: servicos.length,
      adicionais_disponiveis: adicionaisRes.cotados,
      adicionais_marcados: adicionaisRes.cotados
        .filter((a) => a.marcado)
        .map((a) => a.id),
      mensalidade_original_centavos: mensalidadeOriginal,
      adicionais_centavos: adicionaisRes.soma,
      cupom_pct: cupomPct,
      mensalidade_final_centavos: mensalidadeFinal,
      adesao_original_centavos: adesaoTabela,
      adesao_final_centavos: adesaoFinalPlano,
    });
  }

  const planoSelecionado = planosCotados.find((p) => p.selecionado);
  const adesaoCotacaoFinal = planoSelecionado
    ? planoSelecionado.adesao_final_centavos
    : adesaoTabela;

  const resultado: CotacaoOk = {
    status: "ok",
    regional: regional.id,
    tabela: tabela.id,
    categoria: categoriaId,
    faixa: [faixa.fipe_de_centavos, faixa.fipe_ate_centavos],
    participacao,
    cobra_rastreador: faixa.cobra_rastreador,
    adesao_original_centavos: adesaoTabela,
    adesao_final_centavos: adesaoCotacaoFinal,
    cupom_pct: cupomPct,
    planos: planosCotados,
    valida_ate: adicionarDiasIso(input.data, 7),
  };

  return resultado;
}
