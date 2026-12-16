"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { PencilSimple, Plus, Trash } from "@phosphor-icons/react";
import type {
  Categoria,
  FaixaPreco,
  Plano,
  Regional,
  TabelaPreco,
} from "@/domain/cotacao/types";
import { excluirTabelaAction, salvarTabelaAction } from "@/lib/configuracao/actions";
import {
  formatarCentavos,
  formatarDataBr,
  parseReaisParaCentavos,
} from "@/lib/formatters";

function centavosParaInput(c: number): string {
  return (c / 100).toFixed(2).replace(".", ",");
}

export function TabelasTab({
  tabelas,
  regionais,
  categorias,
  planos,
  listasDisponiveis,
  onNotify,
}: {
  tabelas: TabelaPreco[];
  regionais: Regional[];
  categorias: Categoria[];
  planos: Plano[];
  listasDisponiveis: string[];
  onNotify: (msg: string, ok?: boolean) => void;
}) {
  const router = useRouter();
  const [editId, setEditId] = useState("");
  const [editando, setEditando] = useState(false);
  const [regional, setRegional] = useState(regionais[0]?.id ?? "");
  const [nome, setNome] = useState("");
  const [vigenteDe, setVigenteDe] = useState("2026-01-01");
  const [vigenteAte, setVigenteAte] = useState("");
  const [adesaoPadraoTexto, setAdesaoPadraoTexto] = useState("249,99");
  const [listaDeVeiculos, setListaDeVeiculos] = useState(listasDisponiveis[0] ?? "");
  const [tetoPorCategoria, setTetoPorCategoria] = useState<Record<string, string>>({});
  const [faixas, setFaixas] = useState<FaixaPreco[]>([]);
  const [salvando, setSalvando] = useState(false);

  function carregar(t: TabelaPreco) {
    setEditId(t.id);
    setRegional(t.regional);
    setNome(t.nome);
    setVigenteDe(t.vigente_de);
    setVigenteAte(t.vigente_ate ?? "");
    setAdesaoPadraoTexto(centavosParaInput(t.adesao_padrao_centavos));
    setListaDeVeiculos(t.lista_de_veiculos);

    const tetos: Record<string, string> = {};
    for (const [catId, val] of Object.entries(t.teto_centavos)) {
      tetos[catId] = centavosParaInput(val);
    }
    setTetoPorCategoria(tetos);
    setFaixas(structuredClone(t.faixas));
    setEditando(true);
  }

  function limpar() {
    setEditId("");
    setRegional(regionais[0]?.id ?? "");
    setNome("");
    setVigenteDe("2026-01-01");
    setVigenteAte("");
    setAdesaoPadraoTexto("249,99");
    setListaDeVeiculos(listasDisponiveis[0] ?? "");
    setTetoPorCategoria({});
    setFaixas([]);
    setEditando(false);
  }

  function adicionarFaixa() {
    const primeiraCat = categorias[0]?.id ?? "carro";
    const planoDefault = planos[0]?.id ?? "essencial";
    setFaixas((prev) => [
      ...prev,
      {
        categoria: primeiraCat,
        fipe_de_centavos: 0,
        fipe_ate_centavos: 2000000,
        adesao_centavos: null,
        participacao: { tipo: "percentual", bps: 700 },
        cobra_rastreador: false,
        mensalidades: { [planoDefault]: 12990 },
      },
    ]);
  }

  function removerFaixa(idx: number) {
    setFaixas((prev) => prev.filter((_, i) => i !== idx));
  }

  function atualizarFaixa(idx: number, patch: Partial<FaixaPreco>) {
    setFaixas((prev) => prev.map((f, i) => (i === idx ? { ...f, ...patch } : f)));
  }

  function atualizarMensalidadeFaixa(idx: number, planoId: string, textoReais: string) {
    const trimmed = textoReais.trim();
    setFaixas((prev) =>
      prev.map((f, i) => {
        if (i !== idx) return f;
        const nextMens = { ...f.mensalidades };
        if (!trimmed) {
          delete nextMens[planoId];
        } else {
          const cent = parseReaisParaCentavos(trimmed);
          if (cent !== null && cent > 0) {
            nextMens[planoId] = cent;
          }
        }
        return { ...f, mensalidades: nextMens };
      }),
    );
  }

  async function handleSalvar(e: FormEvent) {
    e.preventDefault();
    const adesaoPadrao = parseReaisParaCentavos(adesaoPadraoTexto);
    if (adesaoPadrao === null || adesaoPadrao < 0) {
      onNotify("Adesão padrão inválida.", false);
      return;
    }

    const tetosNum: Record<string, number> = {};
    for (const [catId, txt] of Object.entries(tetoPorCategoria)) {
      if (!txt.trim()) continue;
      const cent = parseReaisParaCentavos(txt);
      if (cent !== null && cent > 0) {
        tetosNum[catId] = cent;
      }
    }

    setSalvando(true);
    const res = await salvarTabelaAction({
      id: editId,
      regional,
      nome,
      vigente_de: vigenteDe,
      vigente_ate: vigenteAte || null,
      adesao_padrao_centavos: adesaoPadrao,
      lista_de_veiculos: listaDeVeiculos,
      teto_centavos: tetosNum,
      faixas,
    });
    setSalvando(false);

    if (!res.ok) {
      onNotify(res.erro, false);
      return;
    }
    onNotify("Tabela salva! Novas cotações usarão os novos valores sem alterar retratos antigos.");
    router.refresh();
  }

  async function handleExcluir(id: string) {
    const res = await excluirTabelaAction(id);
    if (!res.ok) {
      onNotify(res.erro, false);
      return;
    }
    onNotify("Tabela removida.");
    if (editId === id) limpar();
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-sm">
            <thead className="bg-[#F8FAFC] text-xs font-semibold uppercase tracking-wide text-[#475569]">
              <tr>
                <th className="px-4 py-3">Tabela</th>
                <th className="px-4 py-3">Regional</th>
                <th className="px-4 py-3">Vigência</th>
                <th className="px-4 py-3">Adesão padrão</th>
                <th className="px-4 py-3">Faixas</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {tabelas.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[#0F172A]">{t.nome}</p>
                    <p className="text-xs text-[#64748B]">{t.id}</p>
                  </td>
                  <td className="px-4 py-3 text-xs font-medium text-[#1E293B]">{t.regional}</td>
                  <td className="px-4 py-3 text-xs text-[#475569] tabular-nums">
                    {formatarDataBr(t.vigente_de)} até{" "}
                    {t.vigente_ate ? formatarDataBr(t.vigente_ate) : "atual"}
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold tabular-nums text-[#0F172A]">
                    {formatarCentavos(t.adesao_padrao_centavos)}
                  </td>
                  <td className="px-4 py-3 text-xs tabular-nums text-[#475569]">
                    {t.faixas.length}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => carregar(t)}
                        aria-label={`Editar ${t.nome}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] text-[#1E293B] hover:bg-slate-50 cursor-pointer"
                      >
                        <PencilSimple size={15} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleExcluir(t.id)}
                        aria-label={`Excluir ${t.nome}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash size={15} aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <form
        onSubmit={handleSalvar}
        className="rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6 shadow-sm space-y-5"
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-[#0F172A]">
              {editando ? `Editar tabela (${editId})` : "Nova tabela de preços"}
            </h2>
            <p className="text-xs text-[#475569]">
              Alterações valem apenas para novas cotações; retratos já gravados permanecem congelados.
            </p>
          </div>
          {editando && (
            <button
              type="button"
              onClick={limpar}
              className="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
            >
              Criar nova tabela
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label htmlFor="tab-id" className="block text-xs font-semibold text-[#1E293B] mb-1">
              ID
            </label>
            <input
              id="tab-id"
              required
              disabled={editando}
              value={editId}
              onChange={(e) => setEditId(e.target.value)}
              placeholder="ex: sudeste-2027-01"
              className="w-full min-h-[40px] rounded-xl border border-[#E2E8F0] px-3 text-sm disabled:bg-slate-100"
            />
          </div>
          <div>
            <label htmlFor="tab-nome" className="block text-xs font-semibold text-[#1E293B] mb-1">
              Nome
            </label>
            <input
              id="tab-nome"
              required
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              className="w-full min-h-[40px] rounded-xl border border-[#E2E8F0] px-3 text-sm"
            />
          </div>
          <div>
            <label htmlFor="tab-reg" className="block text-xs font-semibold text-[#1E293B] mb-1">
              Regional
            </label>
            <select
              id="tab-reg"
              value={regional}
              onChange={(e) => setRegional(e.target.value)}
              className="w-full min-h-[40px] rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm"
            >
              {regionais.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.nome}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="tab-lista" className="block text-xs font-semibold text-[#1E293B] mb-1">
              Lista de veículos
            </label>
            <select
              id="tab-lista"
              value={listaDeVeiculos}
              onChange={(e) => setListaDeVeiculos(e.target.value)}
              className="w-full min-h-[40px] rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm"
            >
              {listasDisponiveis.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label htmlFor="tab-de" className="block text-xs font-semibold text-[#1E293B] mb-1">
              Vigente de
            </label>
            <input
              id="tab-de"
              type="date"
              required
              value={vigenteDe}
              onChange={(e) => setVigenteDe(e.target.value)}
              className="w-full min-h-[40px] rounded-xl border border-[#E2E8F0] px-3 text-sm"
            />
          </div>
          <div>
            <label htmlFor="tab-ate" className="block text-xs font-semibold text-[#1E293B] mb-1">
              Vigente até (vazio = atual)
            </label>
            <input
              id="tab-ate"
              type="date"
              value={vigenteAte}
              onChange={(e) => setVigenteAte(e.target.value)}
              className="w-full min-h-[40px] rounded-xl border border-[#E2E8F0] px-3 text-sm"
            />
          </div>
          <div>
            <label htmlFor="tab-adesao" className="block text-xs font-semibold text-[#1E293B] mb-1">
              Adesão padrão (R$)
            </label>
            <input
              id="tab-adesao"
              required
              inputMode="decimal"
              value={adesaoPadraoTexto}
              onChange={(e) => setAdesaoPadraoTexto(e.target.value)}
              className="w-full min-h-[40px] rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums"
            />
          </div>
        </div>

        {/* Teto por categoria */}
        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2">
          <p className="text-xs font-bold uppercase tracking-wide text-[#475569]">
            Teto FIPE por categoria (R$)
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {categorias.map((c) => (
              <div key={c.id}>
                <label htmlFor={`teto-${c.id}`} className="block text-xs font-medium text-[#1E293B] mb-1">
                  {c.nome}
                </label>
                <input
                  id={`teto-${c.id}`}
                  inputMode="decimal"
                  value={tetoPorCategoria[c.id] ?? ""}
                  onChange={(e) =>
                    setTetoPorCategoria((prev) => ({ ...prev, [c.id]: e.target.value }))
                  }
                  placeholder="Ex.: 200000,00"
                  className="w-full min-h-[36px] rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs tabular-nums"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Faixas de preço */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wide text-[#475569]">
              Faixas FIPE ({faixas.length})
            </p>
            <button
              type="button"
              onClick={adicionarFaixa}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#2563EB] px-3 text-xs font-semibold text-[#2563EB] hover:bg-[#EFF6FF] cursor-pointer"
            >
              <Plus size={14} aria-hidden="true" />
              <span>Adicionar faixa</span>
            </button>
          </div>

          <div className="max-h-96 overflow-y-auto space-y-2 pr-1">
            {faixas.map((f, idx) => (
              <div
                key={`${f.categoria}-${f.fipe_de_centavos}-${idx}`}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2.5 text-xs"
              >
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2 items-end">
                  <div>
                    <label className="block text-[11px] font-medium text-[#475569] mb-0.5">
                      Categoria
                    </label>
                    <select
                      value={f.categoria}
                      onChange={(e) => atualizarFaixa(idx, { categoria: e.target.value })}
                      className="w-full min-h-[34px] rounded-lg border border-[#E2E8F0] bg-white px-2"
                    >
                      {categorias.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nome}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-[#475569] mb-0.5">
                      FIPE de (R$)
                    </label>
                    <input
                      inputMode="decimal"
                      defaultValue={centavosParaInput(f.fipe_de_centavos)}
                      onBlur={(e) => {
                        const val = parseReaisParaCentavos(e.target.value);
                        if (val !== null) atualizarFaixa(idx, { fipe_de_centavos: val });
                      }}
                      className="w-full min-h-[34px] rounded-lg border border-[#E2E8F0] bg-white px-2 tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-[#475569] mb-0.5">
                      FIPE até (R$)
                    </label>
                    <input
                      inputMode="decimal"
                      defaultValue={centavosParaInput(f.fipe_ate_centavos)}
                      onBlur={(e) => {
                        const val = parseReaisParaCentavos(e.target.value);
                        if (val !== null && val > 0) atualizarFaixa(idx, { fipe_ate_centavos: val });
                      }}
                      className="w-full min-h-[34px] rounded-lg border border-[#E2E8F0] bg-white px-2 tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-[#475569] mb-0.5">
                      Participação ({f.participacao.tipo === "fixa" ? "R$" : "bps %"})
                    </label>
                    <div className="flex gap-1">
                      <select
                        value={f.participacao.tipo}
                        onChange={(e) =>
                          atualizarFaixa(idx, {
                            participacao:
                              e.target.value === "fixa"
                                ? { tipo: "fixa", centavos: 100000 }
                                : { tipo: "percentual", bps: 700 },
                          })
                        }
                        className="min-h-[34px] rounded-lg border border-[#E2E8F0] bg-white px-1.5"
                      >
                        <option value="percentual">%</option>
                        <option value="fixa">R$</option>
                      </select>
                      <input
                        inputMode="decimal"
                        defaultValue={
                          f.participacao.tipo === "fixa"
                            ? centavosParaInput(f.participacao.centavos)
                            : String(f.participacao.bps)
                        }
                        onBlur={(e) => {
                          if (f.participacao.tipo === "fixa") {
                            const val = parseReaisParaCentavos(e.target.value);
                            if (val !== null) {
                              atualizarFaixa(idx, { participacao: { tipo: "fixa", centavos: val } });
                            }
                          } else {
                            const bps = Number.parseInt(e.target.value, 10);
                            if (Number.isInteger(bps) && bps > 0) {
                              atualizarFaixa(idx, { participacao: { tipo: "percentual", bps } });
                            }
                          }
                        }}
                        className="w-full min-h-[34px] rounded-lg border border-[#E2E8F0] bg-white px-2 tabular-nums"
                      />
                    </div>
                  </div>

                  <label className="flex items-center gap-1.5 min-h-[34px]">
                    <input
                      type="checkbox"
                      checked={f.cobra_rastreador}
                      onChange={(e) => atualizarFaixa(idx, { cobra_rastreador: e.target.checked })}
                      className="h-4 w-4 accent-[#2563EB]"
                    />
                    <span>Rastreador</span>
                  </label>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => removerFaixa(idx)}
                      aria-label={`Remover faixa ${idx + 1}`}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash size={14} aria-hidden="true" />
                      <span>Remover</span>
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-1 border-t border-[#E2E8F0]">
                  {planos.map((pl) => (
                    <div key={pl.id} className="flex items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-[#475569]">{pl.nome} (R$):</span>
                      <input
                        inputMode="decimal"
                        defaultValue={
                          f.mensalidades[pl.id] !== undefined
                            ? centavosParaInput(f.mensalidades[pl.id])
                            : ""
                        }
                        onBlur={(e) => atualizarMensalidadeFaixa(idx, pl.id, e.target.value)}
                        placeholder="—"
                        className="w-24 min-h-[30px] rounded-lg border border-[#E2E8F0] bg-white px-2 tabular-nums"
                      />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        <button
          type="submit"
          disabled={salvando}
          className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-6 py-2 text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60 cursor-pointer"
        >
          <Plus size={16} aria-hidden="true" />
          <span>{salvando ? "Salvando..." : editando ? "Atualizar tabela" : "Salvar tabela"}</span>
        </button>
      </form>
    </div>
  );
}
