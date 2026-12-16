import { AppShell } from "@/components/app-shell";
import { exigirAutenticacao } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  HistoricoCotacoesClient,
  type CotacaoHistoricoItem,
} from "./historico-client";

export default async function CotacoesPage() {
  const { perfil } = await exigirAutenticacao();
  const supabase = await createSupabaseServerClient();

  const { data } = await supabase
    .from("cotacoes")
    .select(
      "id, numero, codigo_publico, status, data_cotacao, valida_ate, plano_escolhido, mensalidade_final_centavos, adesao_final_centavos, motivo_fora_tabela, created_at, retrato",
    )
    .order("numero", { ascending: false })
    .limit(200);

  const cotacoes = (data ?? []) as unknown as CotacaoHistoricoItem[];

  return (
    <AppShell perfil={perfil}>
      <HistoricoCotacoesClient cotacoes={cotacoes} />
    </AppShell>
  );
}
