import Link from "next/link";
import {
  ArrowRight,
  ArrowSquareOut,
  CheckCircle,
  CurrencyCircleDollar,
  FileText,
  Funnel,
  PlusCircle,
  TrendUp,
} from "@phosphor-icons/react/dist/ssr";
import { AppShell } from "@/components/app-shell";
import { exigirAutenticacao } from "@/lib/auth/session";
import type { RetratoCotacao } from "@/lib/cotacao/snapshot";
import {
  dataHojeSaoPauloIso,
  formatarCentavos,
  formatarDataBr,
  formatarDataHoraBr,
  formatarNumeroCotacao,
  obterMetaEtapa,
  timestampParaIsoSaoPaulo,
} from "@/lib/formatters";
import { createSupabaseServerClient } from "@/lib/supabase/server";

interface NegociacaoResumo {
  id: string;
  etapa: string;
  cliente_nome: string;
  veiculo_marca: string | null;
  veiculo_modelo: string | null;
  veiculo_ano: number | null;
  veiculo_uf: string | null;
  updated_at: string;
}

interface CotacaoResumo {
  id: string;
  numero: number;
  codigo_publico: string;
  status: "ok" | "fora_da_tabela";
  data_cotacao: string;
  mensalidade_final_centavos: number | null;
  plano_escolhido: string | null;
  created_at: string;
  retrato: RetratoCotacao;
}

export default async function HomePage() {
  const { perfil } = await exigirAutenticacao();
  const supabase = await createSupabaseServerClient();
  const hojeIso = dataHojeSaoPauloIso();

  const [negRes, cotRes] = await Promise.all([
    supabase
      .from("negociacoes")
      .select(
        "id, etapa, cliente_nome, veiculo_marca, veiculo_modelo, veiculo_ano, veiculo_uf, updated_at",
      )
      .order("updated_at", { ascending: false })
      .limit(100),
    supabase
      .from("cotacoes")
      .select(
        "id, numero, codigo_publico, status, data_cotacao, mensalidade_final_centavos, plano_escolhido, created_at, retrato",
      )
      .order("numero", { ascending: false })
      .limit(100),
  ]);

  const negociacoes = (negRes.data ?? []) as unknown as NegociacaoResumo[];
  const cotacoes = (cotRes.data ?? []) as unknown as CotacaoResumo[];

  const abertas = negociacoes.filter(
    (n) => n.etapa !== "venda" && n.etapa !== "perdida",
  );
  const vendas = negociacoes.filter((n) => n.etapa === "venda");
  const finalizadas = negociacoes.filter(
    (n) => n.etapa === "venda" || n.etapa === "perdida",
  );
  const propostasHoje = cotacoes.filter(
    (c) =>
      c.data_cotacao === hojeIso ||
      timestampParaIsoSaoPaulo(c.created_at) === hojeIso,
  );
  const taxaConversao =
    finalizadas.length > 0 ? Math.round((vendas.length / finalizadas.length) * 100) : 0;

  const recentesNegociacoes = negociacoes.slice(0, 6);
  const recentesCotacoes = cotacoes.slice(0, 6);

  return (
    <AppShell perfil={perfil}>
      <div className="space-y-6">
        {/* Cabeçalho */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#0F172A]">
              Início · Resumo comercial
            </h1>
            <p className="text-sm text-[#475569] mt-0.5">
              Olá, <strong className="text-[#0F172A]">{perfil.nome}</strong> · Acompanhe o movimento do dia ({formatarDataBr(hojeIso)}).
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/negociacoes"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-semibold text-[#1E293B] hover:bg-slate-50"
            >
              <Funnel size={18} aria-hidden="true" />
              <span>Abrir funil</span>
            </Link>
            <Link
              href="/negociacoes/nova"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#EA580C] px-5 py-2 text-sm font-semibold text-white shadow-sm hover:opacity-95"
            >
              <PlusCircle size={18} weight="bold" aria-hidden="true" />
              <span>Nova negociação</span>
            </Link>
          </div>
        </div>

        {/* KPIs */}
        <section aria-label="Indicadores do dia" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-[#475569]">
                Negociações abertas
              </span>
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB]">
                <Funnel size={18} weight="duotone" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-3 text-3xl font-bold text-[#0F172A] tabular-nums">
              {abertas.length}
            </p>
            <p className="mt-1 text-xs text-[#475569]">
              De {negociacoes.length} registradas no funil
            </p>
          </div>

          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-[#475569]">
                Propostas hoje
              </span>
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFF7ED] text-[#EA580C]">
                <FileText size={18} weight="duotone" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-3 text-3xl font-bold text-[#0F172A] tabular-nums">
              {propostasHoje.length}
            </p>
            <p className="mt-1 text-xs text-[#475569]">
              {cotacoes.length} cotações no histórico total
            </p>
          </div>

          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-[#475569]">
                Vendas fechadas
              </span>
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <CheckCircle size={18} weight="duotone" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-3 text-3xl font-bold text-[#0F172A] tabular-nums">
              {vendas.length}
            </p>
            <p className="mt-1 text-xs text-[#475569]">
              Negociações concluídas com adesão
            </p>
          </div>

          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-[#475569]">
                Taxa de conversão
              </span>
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-[#1E293B]">
                <TrendUp size={18} weight="duotone" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-3 text-3xl font-bold text-[#0F172A] tabular-nums">
              {taxaConversao}%
            </p>
            <p className="mt-1 text-xs text-[#475569]">
              Entre negociações encerradas ({finalizadas.length})
            </p>
          </div>
        </section>

        {/* Listas recentes */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Negociações recentes */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#0F172A]">Negociações recentes</h2>
              <Link
                href="/negociacoes"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline"
              >
                <span>Ver funil completo</span>
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>

            {recentesNegociacoes.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-6 text-center text-sm text-[#475569]">
                Nenhuma negociação iniciada ainda. Clique em{" "}
                <Link href="/negociacoes/nova" className="font-semibold text-[#2563EB] hover:underline">
                  Nova negociação
                </Link>{" "}
                para começar.
              </div>
            ) : (
              <ul className="divide-y divide-[#E2E8F0]">
                {recentesNegociacoes.map((neg) => {
                  const meta = obterMetaEtapa(neg.etapa);
                  return (
                    <li key={neg.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#0F172A]">
                          {neg.cliente_nome}
                        </p>
                        <p className="truncate text-xs text-[#475569]">
                          {[neg.veiculo_marca, neg.veiculo_modelo, neg.veiculo_ano]
                            .filter(Boolean)
                            .join(" ") || "Veículo pendente"}
                          {neg.veiculo_uf ? ` · ${neg.veiculo_uf}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                        <Link
                          href={`/negociacoes/nova?negociacaoId=${neg.id}`}
                          className="rounded-lg border border-[#E2E8F0] px-2.5 py-1 text-xs font-semibold text-[#1E293B] hover:bg-slate-50"
                        >
                          Cotar
                        </Link>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Cotações recentes */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#0F172A]">Últimas cotações e propostas</h2>
              <Link
                href="/cotacoes"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline"
              >
                <span>Ver histórico</span>
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>

            {recentesCotacoes.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-6 text-center text-sm text-[#475569]">
                Nenhuma cotação emitida até o momento.
              </div>
            ) : (
              <ul className="divide-y divide-[#E2E8F0]">
                {recentesCotacoes.map((cot) => (
                  <li key={cot.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#2563EB] tabular-nums">
                          {formatarNumeroCotacao(cot.numero)}
                        </span>
                        <p className="truncate text-sm font-semibold text-[#0F172A]">
                          {cot.retrato.cliente.nome}
                        </p>
                      </div>
                      <p className="truncate text-xs text-[#475569]">
                        {cot.retrato.veiculo.marca} {cot.retrato.veiculo.modelo} ·{" "}
                        {formatarDataHoraBr(cot.created_at)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      {cot.status === "ok" ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-[#0F172A] tabular-nums">
                          <CurrencyCircleDollar size={15} className="text-emerald-600" aria-hidden="true" />
                          {formatarCentavos(cot.mensalidade_final_centavos)}
                        </span>
                      ) : (
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
                          Fora da tabela
                        </span>
                      )}
                      <Link
                        href={`/proposta/${cot.codigo_publico}`}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#EFF6FF] px-2.5 py-1.5 text-xs font-semibold text-[#1D4ED8] hover:bg-blue-100"
                      >
                        <span>Proposta</span>
                        <ArrowSquareOut size={13} aria-hidden="true" />
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </AppShell>
  );
}
