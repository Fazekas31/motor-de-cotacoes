"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowSquareOut,
  Check,
  Copy,
  Eye,
  MagnifyingGlass,
  PlusCircle,
  ShieldCheck,
  X,
} from "@phosphor-icons/react";
import type { RetratoCotacao } from "@/lib/cotacao/snapshot";
import {
  formatarCentavos,
  formatarDataBr,
  formatarDataHoraBr,
  formatarNumeroCotacao,
} from "@/lib/formatters";

export interface CotacaoHistoricoItem {
  id: string;
  numero: number;
  codigo_publico: string;
  status: "ok" | "fora_da_tabela";
  data_cotacao: string;
  valida_ate: string | null;
  plano_escolhido: string | null;
  mensalidade_final_centavos: number | null;
  adesao_final_centavos: number | null;
  motivo_fora_tabela: string | null;
  created_at: string;
  retrato: RetratoCotacao;
}

export function HistoricoCotacoesClient({
  cotacoes,
}: {
  cotacoes: CotacaoHistoricoItem[];
}) {
  const [busca, setBusca] = useState("");
  const [filtroStatus, setFiltroStatus] = useState<"todos" | "ok" | "fora_da_tabela">("todos");
  const [selecionada, setSelecionada] = useState<CotacaoHistoricoItem | null>(null);
  const [copiadoCodigo, setCopiadoCodigo] = useState<string | null>(null);

  const filtradas = cotacoes.filter((item) => {
    if (filtroStatus !== "todos" && item.status !== filtroStatus) {
      return false;
    }

    const q = busca.trim().toLowerCase();
    if (!q) return true;

    const texto = [
      formatarNumeroCotacao(item.numero),
      String(item.numero),
      item.retrato.cliente.nome,
      item.retrato.cliente.celular,
      item.retrato.veiculo.marca,
      item.retrato.veiculo.modelo,
      item.retrato.veiculo.placa,
      item.retrato.veiculo.uf,
    ]
      .join(" ")
      .toLowerCase();

    return texto.includes(q);
  });

  async function handleCopiar(codigoPublico: string) {
    const url = `${window.location.origin}/proposta/${codigoPublico}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiadoCodigo(codigoPublico);
      setTimeout(() => setCopiadoCodigo(null), 2000);
    } catch {
      setCopiadoCodigo(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Histórico de cotações</h1>
          <p className="text-sm text-[#475569] mt-0.5">
            Consulte cada retrato gravado (inalterável após emissão) e acesse o link público da proposta.
          </p>
        </div>

        <Link
          href="/negociacoes/nova"
          className="inline-flex min-h-[42px] self-start items-center gap-2 rounded-xl bg-[#EA580C] px-5 py-2 text-sm font-semibold text-white shadow-sm hover:opacity-95"
        >
          <PlusCircle size={18} weight="bold" aria-hidden="true" />
          <span>Nova cotação</span>
        </Link>
      </div>

      {/* Filtros */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <MagnifyingGlass
            size={18}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748B]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por número (#0001), cliente, placa, marca ou modelo..."
            aria-label="Buscar cotações"
            className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] bg-white pl-10 pr-4 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
          />
        </div>

        <div className="inline-flex rounded-xl border border-[#E2E8F0] bg-white p-1 self-start">
          {(
            [
              { id: "todos", label: "Todas" },
              { id: "ok", label: "Na tabela" },
              { id: "fora_da_tabela", label: "Fora da tabela" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFiltroStatus(tab.id)}
              className={`min-h-[34px] rounded-lg px-3.5 text-xs font-semibold cursor-pointer ${
                filtroStatus === tab.id
                  ? "bg-[#2563EB] text-white"
                  : "text-[#475569] hover:text-[#0F172A]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {filtradas.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-8 text-center text-sm text-[#475569]">
          Nenhuma cotação encontrada para os filtros aplicados.
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-sm">
              <thead className="bg-[#F8FAFC] text-xs font-semibold uppercase tracking-wide text-[#475569]">
                <tr>
                  <th className="px-4 py-3.5">Nº</th>
                  <th className="px-4 py-3.5">Cliente</th>
                  <th className="px-4 py-3.5">Veículo / UF</th>
                  <th className="px-4 py-3.5">Condição</th>
                  <th className="px-4 py-3.5">Validade</th>
                  <th className="px-4 py-3.5 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {filtradas.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 align-top">
                      <span className="font-bold text-[#2563EB] tabular-nums">
                        {formatarNumeroCotacao(item.numero)}
                      </span>
                      <span className="block text-[11px] text-[#64748B]">
                        {formatarDataHoraBr(item.created_at)}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <p className="font-semibold text-[#0F172A]">
                        {item.retrato.cliente.nome}
                      </p>
                      <p className="text-xs text-[#475569]">{item.retrato.cliente.celular}</p>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <p className="font-medium text-[#0F172A]">
                        {item.retrato.veiculo.marca} {item.retrato.veiculo.modelo}
                      </p>
                      <p className="text-xs text-[#475569] tabular-nums">
                        {item.retrato.veiculo.ano_modelo} ·{" "}
                        {item.retrato.veiculo.uf}
                        {item.retrato.veiculo.placa ? ` · ${item.retrato.veiculo.placa}` : ""} ·{" "}
                        FIPE {formatarCentavos(item.retrato.veiculo.valor_fipe_centavos)}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      {item.status === "ok" ? (
                        <div>
                          <span className="inline-flex rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                            {item.plano_escolhido ?? "Cotado"}
                          </span>
                          <p className="mt-1 font-bold text-[#0F172A] tabular-nums">
                            {formatarCentavos(item.mensalidade_final_centavos)}/mês
                          </p>
                        </div>
                      ) : (
                        <div>
                          <span className="inline-flex rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
                            Fora da tabela
                          </span>
                          <p className="mt-1 text-xs text-[#64748B]">
                            {item.motivo_fora_tabela}
                          </p>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 align-top text-xs text-[#475569] tabular-nums">
                      {formatarDataBr(item.valida_ate ?? item.retrato.valida_ate)}
                    </td>
                    <td className="px-4 py-3.5 align-top text-right">
                      <div className="inline-flex flex-wrap justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setSelecionada(item)}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-semibold text-[#1E293B] hover:bg-slate-50 cursor-pointer"
                        >
                          <Eye size={14} aria-hidden="true" />
                          <span>Retrato</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleCopiar(item.codigo_publico)}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-semibold text-[#1E293B] hover:bg-slate-50 cursor-pointer"
                        >
                          {copiadoCodigo === item.codigo_publico ? (
                            <Check size={14} className="text-emerald-600" aria-hidden="true" />
                          ) : (
                            <Copy size={14} aria-hidden="true" />
                          )}
                          <span>
                            {copiadoCodigo === item.codigo_publico ? "Copiado" : "Link"}
                          </span>
                        </button>

                        <Link
                          href={`/proposta/${item.codigo_publico}`}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#EFF6FF] px-2.5 py-1 text-xs font-semibold text-[#1D4ED8] hover:bg-blue-100"
                        >
                          <span>Proposta</span>
                          <ArrowSquareOut size={13} aria-hidden="true" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal de Retrato Imutável */}
      {selecionada && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-retrato-titulo"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xl space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] pb-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                  Retrato imutável da cotação (R26)
                </p>
                <h2 id="modal-retrato-titulo" className="text-xl font-bold text-[#0F172A] mt-0.5">
                  Cotação {formatarNumeroCotacao(selecionada.numero)} ·{" "}
                  {selecionada.retrato.cliente.nome}
                </h2>
                <p className="text-xs text-[#475569] mt-0.5">
                  Emitida por {selecionada.retrato.vendedor.nome} em{" "}
                  {formatarDataHoraBr(selecionada.retrato.emitido_em)} · Base{" "}
                  {selecionada.retrato.base_nome}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelecionada(null)}
                aria-label="Fechar retrato"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E8F0] text-[#475569] hover:bg-slate-50 cursor-pointer"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 text-xs">
              <div>
                <span className="block text-[#475569]">Veículo</span>
                <strong className="text-[#0F172A]">
                  {selecionada.retrato.veiculo.marca} {selecionada.retrato.veiculo.modelo}
                </strong>
              </div>
              <div>
                <span className="block text-[#475569]">Ano / UF / Placa</span>
                <strong className="text-[#0F172A]">
                  {selecionada.retrato.veiculo.ano_modelo} · {selecionada.retrato.veiculo.uf}
                  {selecionada.retrato.veiculo.placa
                    ? ` · ${selecionada.retrato.veiculo.placa}`
                    : ""}
                </strong>
              </div>
              <div>
                <span className="block text-[#475569]">FIPE na data</span>
                <strong className="text-[#0F172A] tabular-nums">
                  {formatarCentavos(selecionada.retrato.veiculo.valor_fipe_centavos)}
                </strong>
              </div>
              <div>
                <span className="block text-[#475569]">Validade</span>
                <strong className="text-[#0F172A]">
                  {formatarDataBr(selecionada.retrato.valida_ate)}
                </strong>
              </div>
            </div>

            {selecionada.retrato.status === "fora_da_tabela" ? (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 space-y-1">
                <p className="font-bold">
                  Fora da tabela ({selecionada.retrato.motivo})
                </p>
                <p>{selecionada.retrato.mensagem}</p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="rounded-lg border border-[#E2E8F0] p-3">
                    <span className="block text-[#475569]">Regional</span>
                    <strong className="text-[#0F172A]">{selecionada.retrato.regional_nome}</strong>
                  </div>
                  <div className="rounded-lg border border-[#E2E8F0] p-3">
                    <span className="block text-[#475569]">Tabela congelada</span>
                    <strong className="text-[#0F172A]">{selecionada.retrato.tabela_nome}</strong>
                  </div>
                  <div className="rounded-lg border border-[#E2E8F0] p-3">
                    <span className="block text-[#475569]">Categoria / Faixa</span>
                    <strong className="text-[#0F172A] tabular-nums">
                      {selecionada.retrato.categoria_nome} (
                      {formatarCentavos(selecionada.retrato.faixa[0])} –{" "}
                      {formatarCentavos(selecionada.retrato.faixa[1])})
                    </strong>
                  </div>
                  <div className="rounded-lg border border-[#E2E8F0] p-3">
                    <span className="block text-[#475569]">Participação</span>
                    <strong className="text-[#0F172A] tabular-nums">
                      {formatarCentavos(selecionada.retrato.participacao.valor_centavos)}
                    </strong>
                  </div>
                </div>

                <div className="space-y-3">
                  {selecionada.retrato.planos.map((plano) => (
                    <div
                      key={plano.plano}
                      className={`rounded-xl border p-4 space-y-2 ${
                        plano.escolhido
                          ? "border-[#2563EB] bg-[#EFF6FF]/40"
                          : "border-[#E2E8F0]"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-[#0F172A]">{plano.nome}</h3>
                          {plano.escolhido && (
                            <span className="rounded-full bg-[#2563EB] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                              Escolhido
                            </span>
                          )}
                        </div>
                        <div className="text-right text-xs tabular-nums">
                          <span className="font-bold text-sm text-[#0F172A]">
                            Mensalidade: {formatarCentavos(plano.mensalidade_final_centavos)}
                          </span>
                          <span className="block text-[#475569]">
                            Original: {formatarCentavos(plano.mensalidade_original_centavos)} · Adesão:{" "}
                            {formatarCentavos(plano.adesao_final_centavos)} (tab.{" "}
                            {formatarCentavos(plano.adesao_original_centavos)})
                          </span>
                        </div>
                      </div>

                      {plano.adicionais.some((a) => a.marcado) && (
                        <p className="text-xs text-[#1D4ED8]">
                          Adicionais:{" "}
                          {plano.adicionais
                            .filter((a) => a.marcado)
                            .map((a) => `${a.nome} (+${formatarCentavos(a.preco_centavos)})`)
                            .join(", ")}
                        </p>
                      )}

                      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-xs text-[#334155] pt-1">
                        {plano.servicos.map((s) => (
                          <li key={s.id} className="flex items-start gap-1.5">
                            <ShieldCheck
                              size={13}
                              weight="fill"
                              className="text-[#2563EB] shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                            <span>{s.texto}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2.5 border-t border-[#E2E8F0] pt-4">
              <Link
                href={`/proposta/${selecionada.codigo_publico}`}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
              >
                <span>Abrir proposta pública</span>
                <ArrowSquareOut size={15} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
