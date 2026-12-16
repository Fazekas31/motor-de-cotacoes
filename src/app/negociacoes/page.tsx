import { AppShell } from "@/components/app-shell";
import { exigirAutenticacao } from "@/lib/auth/session";
import type { EtapaFunilId } from "@/lib/formatters";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { FunilClient, type NegociacaoCardItem } from "./funil-client";

const ETAPAS_VALIDAS = new Set<string>([
  "novo_lead",
  "cotacao",
  "em_negociacao",
  "venda",
  "perdida",
]);

export default async function FunilNegociacoesPage() {
  const { perfil } = await exigirAutenticacao();
  const supabase = await createSupabaseServerClient();

  const [negRes, cotRes, basesRes] = await Promise.all([
    supabase
      .from("negociacoes")
      .select(
        "id, etapa, cliente_nome, cliente_celular, veiculo_placa, veiculo_tipo, veiculo_marca, veiculo_modelo, veiculo_ano, veiculo_fipe_centavos, veiculo_uf, base_id, observacoes, updated_at",
      )
      .order("updated_at", { ascending: false }),
    supabase
      .from("cotacoes")
      .select("negociacao_id, numero, codigo_publico, status, mensalidade_final_centavos, plano_escolhido")
      .order("numero", { ascending: false }),
    supabase.from("bases").select("id, nome").order("nome"),
  ]);

  const ultimaPorNegociacao = new Map<
    string,
    NegociacaoCardItem["ultima_cotacao"]
  >();

  for (const c of (cotRes.data ?? []) as Array<Record<string, unknown>>) {
    const negId = c.negociacao_id ? String(c.negociacao_id) : null;
    if (!negId || ultimaPorNegociacao.has(negId)) continue;
    ultimaPorNegociacao.set(negId, {
      numero: Number(c.numero),
      codigo_publico: String(c.codigo_publico),
      status: c.status === "fora_da_tabela" ? "fora_da_tabela" : "ok",
      mensalidade_final_centavos:
        typeof c.mensalidade_final_centavos === "number" ? c.mensalidade_final_centavos : null,
      plano_escolhido: c.plano_escolhido ? String(c.plano_escolhido) : null,
    });
  }

  const negociacoesIniciais: NegociacaoCardItem[] = (
    (negRes.data ?? []) as Array<Record<string, unknown>>
  ).map((n) => {
    const id = String(n.id);
    const etapaRaw = String(n.etapa ?? "novo_lead");
    const etapa: EtapaFunilId = ETAPAS_VALIDAS.has(etapaRaw)
      ? (etapaRaw as EtapaFunilId)
      : "novo_lead";
    const tipo =
      n.veiculo_tipo === "moto" || n.veiculo_tipo === "caminhao"
        ? n.veiculo_tipo
        : "carro";

    return {
      id,
      etapa,
      cliente_nome: String(n.cliente_nome ?? ""),
      cliente_celular: String(n.cliente_celular ?? ""),
      veiculo_placa: n.veiculo_placa ? String(n.veiculo_placa) : null,
      veiculo_tipo: tipo,
      veiculo_marca: n.veiculo_marca ? String(n.veiculo_marca) : null,
      veiculo_modelo: n.veiculo_modelo ? String(n.veiculo_modelo) : null,
      veiculo_ano: typeof n.veiculo_ano === "number" ? n.veiculo_ano : null,
      veiculo_fipe_centavos:
        typeof n.veiculo_fipe_centavos === "number" ? n.veiculo_fipe_centavos : null,
      veiculo_uf: n.veiculo_uf ? String(n.veiculo_uf) : null,
      base_id: n.base_id ? String(n.base_id) : null,
      observacoes: n.observacoes ? String(n.observacoes) : null,
      updated_at: String(n.updated_at ?? ""),
      ultima_cotacao: ultimaPorNegociacao.get(id) ?? null,
    };
  });

  const bases = ((basesRes.data ?? []) as Array<Record<string, unknown>>).map((b) => ({
    id: String(b.id),
    nome: String(b.nome),
  }));

  return (
    <AppShell perfil={perfil}>
      <FunilClient
        negociacoesIniciais={negociacoesIniciais}
        bases={bases}
        defaultBaseId={perfil.base_id ?? bases[0]?.id ?? ""}
      />
    </AppShell>
  );
}
