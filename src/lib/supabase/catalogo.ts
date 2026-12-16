import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  Adicional,
  Base,
  Catalogo,
  Categoria,
  FaixaPreco,
  ListaVeiculosPorCategoria,
  Plano,
  PlanoComposicao,
  Regional,
  Servico,
  TabelaPreco,
} from "@/domain/cotacao/types";
import { createSupabaseServerClient } from "./server";

export async function carregarCatalogo(client?: SupabaseClient): Promise<Catalogo> {
  const supabase = client ?? (await createSupabaseServerClient());

  const [
    regionaisRes,
    basesRes,
    categoriasRes,
    servicosRes,
    adicionaisRes,
    planosRes,
    tabelasRes,
  ] = await Promise.all([
    supabase.from("regionais").select("id, nome, ufs").order("id"),
    supabase.from("bases").select("id, nome, publico, regionais").order("id"),
    supabase.from("categorias").select("id, nome, tipo_veiculo, desempate").order("desempate"),
    supabase.from("servicos").select("id, nome, tipo, descricao").order("id"),
    supabase.from("adicionais").select("id, nome, preco_centavos, conflita_com").order("id"),
    supabase
      .from("planos")
      .select("id, nome, descricao, tipo_veiculo, ordem, regionais, composicao")
      .order("ordem"),
    supabase
      .from("tabelas_preco")
      .select(
        "id, regional, nome, vigente_de, vigente_ate, adesao_padrao_centavos, lista_de_veiculos, teto_centavos, faixas",
      )
      .order("vigente_de", { ascending: false }),
  ]);

  const erros = [
    regionaisRes.error,
    basesRes.error,
    categoriasRes.error,
    servicosRes.error,
    adicionaisRes.error,
    planosRes.error,
    tabelasRes.error,
  ].filter(Boolean);

  if (erros.length > 0) {
    throw new Error(`Erro ao carregar catalogo do Supabase: ${erros[0]?.message}`);
  }

  const listasDeVeiculos: Record<string, ListaVeiculosPorCategoria> = {};
  const PAGE_SIZE = 1000;
  let offset = 0;

  while (true) {
    const { data: rows, error: listaError } = await supabase
      .from("listas_veiculos")
      .select("lista_id, categoria, marca, ano_minimo, familias, versoes")
      .order("lista_id")
      .order("categoria")
      .order("marca")
      .range(offset, offset + PAGE_SIZE - 1);

    if (listaError) {
      throw new Error(`Erro ao carregar listas_veiculos: ${listaError.message}`);
    }

    const batch = rows ?? [];
    for (const row of batch) {
      const listaId = String(row.lista_id);
      const categoria = String(row.categoria);
      if (!listasDeVeiculos[listaId]) {
        listasDeVeiculos[listaId] = {};
      }
      if (!listasDeVeiculos[listaId][categoria]) {
        listasDeVeiculos[listaId][categoria] = [];
      }
      listasDeVeiculos[listaId][categoria].push({
        marca: String(row.marca),
        ano_minimo: typeof row.ano_minimo === "number" ? row.ano_minimo : null,
        familias: Array.isArray(row.familias) ? (row.familias as string[]) : [],
        versoes: Array.isArray(row.versoes) ? (row.versoes as string[]) : [],
      });
    }

    if (batch.length < PAGE_SIZE) break;
    offset += PAGE_SIZE;
  }

  return {
    regionais: (regionaisRes.data ?? []) as Regional[],
    bases: (basesRes.data ?? []) as Base[],
    categorias: (categoriasRes.data ?? []) as Categoria[],
    servicos: (servicosRes.data ?? []).map((s) => ({
      id: s.id,
      nome: s.nome,
      tipo: s.tipo,
      ...(s.descricao ? { descricao: s.descricao } : {}),
    })) as Servico[],
    adicionais: (adicionaisRes.data ?? []) as Adicional[],
    planos: (planosRes.data ?? []).map((p) => ({
      id: p.id,
      nome: p.nome,
      descricao: p.descricao,
      tipo_veiculo: p.tipo_veiculo,
      ordem: p.ordem,
      regionais: p.regionais,
      composicao: p.composicao as Record<string, PlanoComposicao>,
    })) as Plano[],
    tabelas: (tabelasRes.data ?? []).map((t) => ({
      id: t.id,
      regional: t.regional,
      nome: t.nome,
      vigente_de: String(t.vigente_de),
      vigente_ate: t.vigente_ate ? String(t.vigente_ate) : null,
      adesao_padrao_centavos: t.adesao_padrao_centavos,
      lista_de_veiculos: t.lista_de_veiculos,
      teto_centavos: t.teto_centavos as Record<string, number>,
      faixas: t.faixas as FaixaPreco[],
    })) as TabelaPreco[],
    listas_de_veiculos: listasDeVeiculos,
  };
}
