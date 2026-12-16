"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import {
  ArrowRight,
  ArrowSquareOut,
  ChatText,
  MagnifyingGlass,
  Plus,
  PlusCircle,
  WhatsappLogo,
} from "@phosphor-icons/react";
import {
  atualizarObservacoesAction,
  criarLeadRapidoAction,
  moverEtapaNegociacaoAction,
} from "@/lib/negociacoes/actions";
import {
  construirLinkWhatsApp,
  ESTADOS_BRASIL,
  ETAPAS_FUNIL,
  formatarCentavos,
  formatarDataHoraBr,
  formatarNumeroCotacao,
  obterMetaEtapa,
  type EtapaFunilId,
} from "@/lib/formatters";

export interface NegociacaoCardItem {
  id: string;
  etapa: EtapaFunilId;
  cliente_nome: string;
  cliente_celular: string;
  veiculo_placa: string | null;
  veiculo_tipo: "carro" | "moto" | "caminhao";
  veiculo_marca: string | null;
  veiculo_modelo: string | null;
  veiculo_ano: number | null;
  veiculo_fipe_centavos: number | null;
  veiculo_uf: string | null;
  base_id: string | null;
  observacoes: string | null;
  updated_at: string;
  ultima_cotacao: {
    numero: number;
    codigo_publico: string;
    status: "ok" | "fora_da_tabela";
    mensalidade_final_centavos: number | null;
    plano_escolhido: string | null;
  } | null;
}

interface Props {
  negociacoesIniciais: NegociacaoCardItem[];
  bases: Array<{ id: string; nome: string }>;
  defaultBaseId: string;
}

function proximaEtapa(etapa: EtapaFunilId): EtapaFunilId | null {
  switch (etapa) {
    case "novo_lead":
      return "cotacao";
    case "cotacao":
      return "em_negociacao";
    case "em_negociacao":
      return "venda";
    default:
      return null;
  }
}

export function FunilClient({ negociacoesIniciais, bases, defaultBaseId }: Props) {
  const [itens, setItens] = useState<NegociacaoCardItem[]>(negociacoesIniciais);
  const [busca, setBusca] = useState("");
  const [etapaMobile, setEtapaMobile] = useState<EtapaFunilId | "todas">("todas");
  const [erroBanner, setErroBanner] = useState<string | null>(null);
  const [movendoId, setMovendoId] = useState<string | null>(null);

  // Quick Lead Modal/Drawer inline state
  const [leadAberto, setLeadAberto] = useState(false);
  const [leadNome, setLeadNome] = useState("");
  const [leadCelular, setLeadCelular] = useState("");
  const [leadMarca, setLeadMarca] = useState("");
  const [leadModelo, setLeadModelo] = useState("");
  const [leadUf, setLeadUf] = useState("SP");
  const [leadBaseId, setLeadBaseId] = useState(defaultBaseId || bases[0]?.id || "");
  const [criandoLead, setCriandoLead] = useState(false);

  // Notes editor state
  const [editandoObsId, setEditandoObsId] = useState<string | null>(null);
  const [obsTexto, setObsTexto] = useState("");
  const [salvandoObs, setSalvandoObs] = useState(false);

  const filtrados = itens.filter((item) => {
    const q = busca.trim().toLowerCase();
    if (!q) return true;
    const alvo = [
      item.cliente_nome,
      item.cliente_celular,
      item.veiculo_placa ?? "",
      item.veiculo_marca ?? "",
      item.veiculo_modelo ?? "",
      item.ultima_cotacao ? formatarNumeroCotacao(cotNumero(item.ultima_cotacao.numero)) : "",
    ]
      .join(" ")
      .toLowerCase();
    return alvo.includes(q);
  });

  function cotNumero(num: number) {
    return num;
  }

  async function handleMoverEtapa(id: string, novaEtapa: EtapaFunilId) {
    setErroBanner(null);
    const anterior = itens;
    setMovendoId(id);
    setItens((prev) =>
      prev.map((item) => (item.id === id ? { ...item, etapa: novaEtapa } : item)),
    );

    const res = await moverEtapaNegociacaoAction(id, novaEtapa);
    setMovendoId(null);

    if (!res.ok) {
      setItens(anterior);
      setErroBanner(res.erro);
    }
  }

  async function handleCriarLead(e: FormEvent) {
    e.preventDefault();
    setErroBanner(null);
    setCriandoLead(true);

    const res = await criarLeadRapidoAction({
      cliente_nome: leadNome,
      cliente_celular: leadCelular,
      veiculo_marca: leadMarca,
      veiculo_modelo: leadModelo,
      veiculo_uf: leadUf,
      base_id: leadBaseId,
    });

    setCriandoLead(false);
    if (!res.ok || !res.id) {
      setErroBanner(res.ok ? "Erro ao criar lead." : res.erro);
      return;
    }

    const novoCard: NegociacaoCardItem = {
      id: res.id,
      etapa: "novo_lead",
      cliente_nome: leadNome.trim(),
      cliente_celular: leadCelular.trim(),
      veiculo_placa: null,
      veiculo_tipo: "carro",
      veiculo_marca: leadMarca.trim() || null,
      veiculo_modelo: leadModelo.trim() || null,
      veiculo_ano: null,
      veiculo_fipe_centavos: null,
      veiculo_uf: leadUf,
      base_id: leadBaseId,
      observacoes: null,
      updated_at: new Date().toISOString(),
      ultima_cotacao: null,
    };

    setItens((prev) => [novoCard, ...prev]);
    setLeadNome("");
    setLeadCelular("");
    setLeadMarca("");
    setLeadModelo("");
    setLeadAberto(false);
  }

  async function handleSalvarObservacoes(id: string) {
    setSalvandoObs(true);
    setErroBanner(null);
    const res = await atualizarObservacoesAction(id, obsTexto);
    setSalvandoObs(false);

    if (!res.ok) {
      setErroBanner(res.erro);
      return;
    }

    setItens((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, observacoes: obsTexto.trim() || null } : item,
      ),
    );
    setEditandoObsId(null);
  }

  return (
    <div className="space-y-5">
      {/* Cabeçalho e barra de ferramentas */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Funil de negociações</h1>
          <p className="text-sm text-[#475569] mt-0.5">
            Acompanhe cada cliente do primeiro contato até o fechamento e acesse as propostas emitidas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setLeadAberto((prev) => !prev)}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-semibold text-[#1E293B] hover:bg-slate-50 cursor-pointer"
          >
            <Plus size={16} weight="bold" aria-hidden="true" />
            <span>{leadAberto ? "Fechar lead rápido" : "Novo lead rápido"}</span>
          </button>

          <Link
            href="/negociacoes/nova"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#EA580C] px-5 py-2 text-sm font-semibold text-white shadow-sm hover:opacity-95"
          >
            <PlusCircle size={18} weight="bold" aria-hidden="true" />
            <span>Nova negociação e cotação</span>
          </Link>
        </div>
      </div>

      {/* Formulário inline de Lead Rápido */}
      {leadAberto && (
        <form
          onSubmit={handleCriarLead}
          className="rounded-2xl border border-[#DBEAFE] bg-[#EFF6FF]/60 p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#1E3A8A]">Registrar novo lead no funil</h2>
            <button
              type="button"
              onClick={() => setLeadAberto(false)}
              className="text-xs font-semibold text-[#475569] hover:text-[#0F172A] cursor-pointer"
            >
              Cancelar
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <input
              required
              value={leadNome}
              onChange={(e) => setLeadNome(e.target.value)}
              placeholder="Nome do cliente *"
              aria-label="Nome do cliente"
              className="min-h-[40px] rounded-xl border border-[#BFDBFE] bg-white px-3 text-sm lg:col-span-2"
            />
            <input
              required
              value={leadCelular}
              onChange={(e) => setLeadCelular(e.target.value)}
              placeholder="Celular / WhatsApp *"
              aria-label="Celular"
              className="min-h-[40px] rounded-xl border border-[#BFDBFE] bg-white px-3 text-sm"
            />
            <input
              value={leadMarca}
              onChange={(e) => setLeadMarca(e.target.value)}
              placeholder="Marca (opcional)"
              aria-label="Marca do veículo"
              className="min-h-[40px] rounded-xl border border-[#BFDBFE] bg-white px-3 text-sm"
            />
            <input
              value={leadModelo}
              onChange={(e) => setLeadModelo(e.target.value)}
              placeholder="Modelo (opcional)"
              aria-label="Modelo do veículo"
              className="min-h-[40px] rounded-xl border border-[#BFDBFE] bg-white px-3 text-sm"
            />
            <div className="flex gap-2">
              <select
                value={leadUf}
                onChange={(e) => setLeadUf(e.target.value)}
                aria-label="UF"
                className="min-h-[40px] rounded-xl border border-[#BFDBFE] bg-white px-2 text-sm"
              >
                {ESTADOS_BRASIL.map((uf) => (
                  <option key={uf} value={uf}>
                    {uf}
                  </option>
                ))}
              </select>
              <select
                value={leadBaseId}
                onChange={(e) => setLeadBaseId(e.target.value)}
                aria-label="Base"
                className="min-h-[40px] flex-1 rounded-xl border border-[#BFDBFE] bg-white px-2 text-sm min-w-0"
              >
                {bases.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.nome}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={criandoLead}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#2563EB] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60 cursor-pointer"
            >
              <span>{criandoLead ? "Salvando..." : "Adicionar em Novo lead"}</span>
            </button>
          </div>
        </form>
      )}

      {/* Busca e filtros mobile */}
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
            placeholder="Buscar por cliente, telefone, placa, modelo ou nº da cotação..."
            aria-label="Buscar negociações"
            className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] bg-white pl-10 pr-4 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
          />
        </div>
      </div>

      {/* Filtro rápido por etapa (Mobile / Tablet) */}
      <div className="flex lg:hidden flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setEtapaMobile("todas")}
          className={`min-h-[36px] rounded-full border px-3 py-1 text-xs font-semibold cursor-pointer ${
            etapaMobile === "todas"
              ? "border-[#2563EB] bg-[#2563EB] text-white"
              : "border-[#E2E8F0] bg-white text-[#475569]"
          }`}
        >
          Todas ({filtrados.length})
        </button>
        {ETAPAS_FUNIL.map((etapa) => {
          const count = filtrados.filter((i) => i.etapa === etapa.id).length;
          return (
            <button
              key={etapa.id}
              type="button"
              onClick={() => setEtapaMobile(etapa.id)}
              className={`min-h-[36px] rounded-full border px-3 py-1 text-xs font-semibold cursor-pointer ${
                etapaMobile === etapa.id
                  ? "border-[#2563EB] bg-[#2563EB] text-white"
                  : "border-[#E2E8F0] bg-white text-[#475569]"
              }`}
            >
              {etapa.label} ({count})
            </button>
          );
        })}
      </div>

      {erroBanner && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700">
          {erroBanner}
        </div>
      )}

      {/* Colunas do Funil */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:overflow-x-auto lg:pb-4">
        {ETAPAS_FUNIL.map((etapa) => {
          const cards = filtrados.filter((i) => i.etapa === etapa.id);
          const ocultoNoMobile = etapaMobile !== "todas" && etapaMobile !== etapa.id;

          return (
            <section
              key={etapa.id}
              className={`w-full lg:w-[276px] lg:min-w-[276px] lg:shrink-0 2xl:w-auto 2xl:min-w-[248px] 2xl:flex-1 rounded-2xl border border-[#E2E8F0] bg-[#F1F5F9]/70 p-3 space-y-3 ${
                ocultoNoMobile ? "hidden lg:block" : "block"
              }`}
            >
              <header className="flex items-center justify-between gap-2 px-1">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${etapa.dotClass}`} aria-hidden="true" />
                  <h2 className="text-sm font-bold text-[#0F172A] whitespace-nowrap">{etapa.label}</h2>
                </div>
                <span className="shrink-0 rounded-full bg-white border border-[#E2E8F0] px-2 py-0.5 text-xs font-bold text-[#475569] tabular-nums">
                  {cards.length}
                </span>
              </header>

              {cards.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-white/60 p-4 text-center text-xs text-[#64748B]">
                  Nenhuma negociação nesta etapa.
                </div>
              ) : (
                <div className="space-y-3">
                  {cards.map((card) => {
                    const prox = proximaEtapa(card.etapa);
                    const proxMeta = prox ? obterMetaEtapa(prox) : null;
                    const veiculoTexto = [
                      card.veiculo_marca,
                      card.veiculo_modelo,
                      card.veiculo_ano,
                    ]
                      .filter(Boolean)
                      .join(" ");

                    return (
                      <article
                        key={card.id}
                        className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white p-3.5 shadow-sm space-y-3"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="text-sm font-bold text-[#0F172A] leading-snug">
                              {card.cliente_nome}
                            </h3>
                            {card.veiculo_uf && (
                              <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-[#475569]">
                                {card.veiculo_uf}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#475569] mt-0.5">
                            {veiculoTexto || "Veículo não preenchido"}
                            {card.veiculo_placa ? ` · ${card.veiculo_placa}` : ""}
                          </p>
                          {card.veiculo_fipe_centavos ? (
                            <p className="text-xs text-[#64748B] tabular-nums mt-0.5">
                              FIPE: {formatarCentavos(card.veiculo_fipe_centavos)}
                            </p>
                          ) : null}
                        </div>

                        {/* Última cotação vinculada */}
                        {card.ultima_cotacao ? (
                          <div className="rounded-lg border border-[#DBEAFE] bg-[#EFF6FF]/70 p-2.5 space-y-1.5">
                            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs">
                              <span className="font-bold text-[#1D4ED8] tabular-nums whitespace-nowrap">
                                Cotação {formatarNumeroCotacao(card.ultima_cotacao.numero)}
                              </span>
                              {card.ultima_cotacao.status === "ok" ? (
                                <span className="font-bold text-[#0F172A] tabular-nums whitespace-nowrap">
                                  {formatarCentavos(card.ultima_cotacao.mensalidade_final_centavos)}
                                </span>
                              ) : (
                                <span className="font-semibold text-amber-800 whitespace-nowrap">Fora da tabela</span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <Link
                                href={`/proposta/${card.ultima_cotacao.codigo_publico}`}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline"
                              >
                                <span>Proposta</span>
                                <ArrowSquareOut size={12} aria-hidden="true" />
                              </Link>
                              <a
                                href={construirLinkWhatsApp(
                                  card.cliente_celular,
                                  `Olá ${card.cliente_nome}! Podemos avançar com sua cotação ${formatarNumeroCotacao(
                                    card.ultima_cotacao.numero,
                                  )} na Veloce Proteção Veicular?`,
                                )}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
                              >
                                <WhatsappLogo size={13} weight="fill" aria-hidden="true" />
                                <span>WhatsApp</span>
                              </a>
                            </div>
                          </div>
                        ) : (
                          <a
                            href={construirLinkWhatsApp(
                              card.cliente_celular,
                              `Olá ${card.cliente_nome}! Tudo bem? Estou preparando sua cotação na Veloce Proteção Veicular.`,
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
                          >
                            <WhatsappLogo size={14} weight="fill" aria-hidden="true" />
                            <span>{card.cliente_celular}</span>
                          </a>
                        )}

                        {/* Observações inline */}
                        {editandoObsId === card.id ? (
                          <div className="space-y-2">
                            <textarea
                              rows={2}
                              value={obsTexto}
                              onChange={(e) => setObsTexto(e.target.value)}
                              aria-label="Observações da negociação"
                              className="w-full rounded-lg border border-[#CBD5E1] p-2 text-xs text-[#0F172A]"
                            />
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setEditandoObsId(null)}
                                className="rounded-lg border border-[#E2E8F0] px-2.5 py-1 text-xs font-semibold text-[#475569] cursor-pointer"
                              >
                                Cancelar
                              </button>
                              <button
                                type="button"
                                disabled={salvandoObs}
                                onClick={() => void handleSalvarObservacoes(card.id)}
                                className="rounded-lg bg-[#2563EB] px-2.5 py-1 text-xs font-semibold text-white cursor-pointer"
                              >
                                {salvandoObs ? "Salvando..." : "Salvar"}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setEditandoObsId(card.id);
                              setObsTexto(card.observacoes ?? "");
                            }}
                            className="flex w-full items-start gap-1.5 text-left text-xs text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                          >
                            <ChatText size={14} className="shrink-0 mt-0.5" aria-hidden="true" />
                            <span className="line-clamp-2">
                              {card.observacoes || "Adicionar anotação..."}
                            </span>
                          </button>
                        )}

                        {/* Controles de Etapa e Ações */}
                        <div className="pt-2 border-t border-[#E2E8F0] space-y-2">
                          <div className="flex items-center gap-2">
                            <select
                              aria-label={`Etapa de ${card.cliente_nome}`}
                              value={card.etapa}
                              disabled={movendoId === card.id}
                              onChange={(e) =>
                                void handleMoverEtapa(card.id, e.target.value as EtapaFunilId)
                              }
                              className="min-h-[36px] min-w-0 w-full flex-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2 text-xs font-semibold text-[#1E293B]"
                            >
                              {ETAPAS_FUNIL.map((op) => (
                                <option key={op.id} value={op.id}>
                                  {op.label}
                                </option>
                              ))}
                            </select>
                            <Link
                              href={`/negociacoes/nova?negociacaoId=${card.id}`}
                              className="inline-flex min-h-[36px] shrink-0 items-center rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#2563EB] hover:bg-[#EFF6FF]"
                            >
                              Cotar
                            </Link>
                          </div>

                          {prox && proxMeta && (
                            <button
                              type="button"
                              disabled={movendoId === card.id}
                              onClick={() => void handleMoverEtapa(card.id, prox)}
                              className="flex w-full min-h-[34px] items-center justify-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-center text-xs font-semibold text-[#1E293B] hover:bg-slate-200 cursor-pointer"
                            >
                              <span>Avançar para {proxMeta.label}</span>
                              <ArrowRight size={13} className="shrink-0" aria-hidden="true" />
                            </button>
                          )}

                          <p className="text-[11px] text-[#64748B]">
                            Atualizado: {formatarDataHoraBr(card.updated_at)}
                          </p>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
