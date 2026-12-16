import { AppShell } from "@/components/app-shell";
import { exigirAutenticacao } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { TipoVeiculo } from "@/domain/cotacao/types";
import {
  CotadorClient,
  type BaseOption,
  type NegociacaoInicial,
} from "./cotador-client";

export default async function NovaNegociacaoPage({
  searchParams,
}: {
  searchParams: Promise<{ negociacaoId?: string }>;
}) {
  const { perfil } = await exigirAutenticacao();
  const supabase = await createSupabaseServerClient();
  const params = await searchParams;

  const { data: basesRows } = await supabase
    .from("bases")
    .select("id, nome, publico, regionais")
    .order("nome", { ascending: true });

  const bases: BaseOption[] = (basesRows ?? []).map((b: Record<string, unknown>) => ({
    id: String(b.id),
    nome: String(b.nome),
    publico: String(b.publico),
    regionais: Array.isArray(b.regionais) ? b.regionais.map(String) : [],
  }));

  let negociacaoInicial: NegociacaoInicial | null = null;
  if (params.negociacaoId) {
    const { data: neg } = await supabase
      .from("negociacoes")
      .select(
        "id, cliente_nome, cliente_celular, cliente_email, veiculo_placa, veiculo_tipo, veiculo_marca, veiculo_modelo, veiculo_ano, veiculo_fipe_centavos, veiculo_uf, base_id, observacoes",
      )
      .eq("id", params.negociacaoId)
      .maybeSingle();

    if (neg) {
      const tipo =
        neg.veiculo_tipo === "moto" || neg.veiculo_tipo === "caminhao"
          ? (neg.veiculo_tipo as TipoVeiculo)
          : "carro";
      negociacaoInicial = {
        id: String(neg.id),
        cliente_nome: String(neg.cliente_nome ?? ""),
        cliente_celular: String(neg.cliente_celular ?? ""),
        cliente_email: neg.cliente_email ? String(neg.cliente_email) : null,
        veiculo_placa: neg.veiculo_placa ? String(neg.veiculo_placa) : null,
        veiculo_tipo: tipo,
        veiculo_marca: String(neg.veiculo_marca ?? ""),
        veiculo_modelo: String(neg.veiculo_modelo ?? ""),
        veiculo_ano: Number(neg.veiculo_ano ?? 2020),
        veiculo_fipe_centavos: Number(neg.veiculo_fipe_centavos ?? 0),
        veiculo_uf: String(neg.veiculo_uf ?? "SP"),
        base_id: neg.base_id ? String(neg.base_id) : null,
        observacoes: neg.observacoes ? String(neg.observacoes) : null,
      };
    }
  }

  return (
    <AppShell perfil={perfil}>
      <CotadorClient
        bases={bases}
        defaultBaseId={perfil.base_id ?? bases[0]?.id ?? ""}
        negociacaoInicial={negociacaoInicial}
      />
    </AppShell>
  );
}
