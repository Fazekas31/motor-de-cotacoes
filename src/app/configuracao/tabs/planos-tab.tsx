"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { PencilSimple, Plus, Trash } from "@phosphor-icons/react";
import type {
  Adicional,
  Plano,
  PlanoComposicao,
  Regional,
  Servico,
  TipoVeiculo,
} from "@/domain/cotacao/types";
import { excluirPlanoAction, salvarPlanoAction } from "@/lib/configuracao/actions";
import { parseReaisParaCentavos } from "@/lib/formatters";

function centavosParaInput(c: number): string {
  return (c / 100).toFixed(2).replace(".", ",");
}

export function PlanosTab({
  planos,
  regionais,
  servicos,
  adicionais,
  onNotify,
}: {
  planos: Plano[];
  regionais: Regional[];
  servicos: Servico[];
  adicionais: Adicional[];
  onNotify: (msg: string, ok?: boolean) => void;
}) {
  const router = useRouter();
  const [editId, setEditId] = useState("");
  const [editando, setEditando] = useState(false);
  const [nome, setNome] = useState("");
  const [descricao, setDescricao] = useState("");
  const [tipoVeiculo, setTipoVeiculo] = useState<TipoVeiculo>("carro");
  const [ordem, setOrdem] = useState(1);
  const [regionaisSel, setRegionaisSel] = useState<string[]>(
    regionais[0] ? [regionais[0].id] : [],
  );
  const [composicao, setComposicao] = useState<Record<string, PlanoComposicao>>({});
  const [regionalAtiva, setRegionalAtiva] = useState(regionais[0]?.id ?? "");
  const [salvando, setSalvando] = useState(false);

  function carregar(p: Plano) {
    setEditId(p.id);
    setNome(p.nome);
    setDescricao(p.descricao);
    setTipoVeiculo(p.tipo_veiculo);
    setOrdem(p.ordem);
    setRegionaisSel(p.regionais);
    setComposicao(structuredClone(p.composicao));
    setRegionalAtiva(p.regionais[0] ?? regionais[0]?.id ?? "");
    setEditando(true);
  }

  function limpar() {
    setEditId("");
    setNome("");
    setDescricao("");
    setTipoVeiculo("carro");
    setOrdem(planos.length + 1);
    setRegionaisSel(regionais[0] ? [regionais[0].id] : []);
    setComposicao({});
    setRegionalAtiva(regionais[0]?.id ?? "");
    setEditando(false);
  }

  function toggleRegional(regId: string) {
    setRegionaisSel((prev) =>
      prev.includes(regId) ? prev.filter((r) => r !== regId) : [...prev, regId],
    );
    setRegionalAtiva(regId);
  }

  function getComp(regId: string): PlanoComposicao {
    return composicao[regId] ?? { servicos: [], adicionais: [] };
  }

  function toggleServico(servicoId: string) {
    if (!regionalAtiva) return;
    setComposicao((prev) => {
      const atual = prev[regionalAtiva] ?? { servicos: [], adicionais: [] };
      const existe = atual.servicos.some((s) => s.servico === servicoId);
      const novosServicos = existe
        ? atual.servicos.filter((s) => s.servico !== servicoId)
        : [...atual.servicos, { servico: servicoId }];
      return {
        ...prev,
        [regionalAtiva]: { ...atual, servicos: novosServicos },
      };
    });
  }

  function setServicoDetalhe(servicoId: string, detalhe: string) {
    if (!regionalAtiva) return;
    setComposicao((prev) => {
      const atual = prev[regionalAtiva] ?? { servicos: [], adicionais: [] };
      return {
        ...prev,
        [regionalAtiva]: {
          ...atual,
          servicos: atual.servicos.map((s) =>
            s.servico === servicoId
              ? { servico: s.servico, ...(detalhe ? { detalhe } : {}) }
              : s,
          ),
        },
      };
    });
  }

  function toggleAdicional(ad: Adicional) {
    if (!regionalAtiva) return;
    setComposicao((prev) => {
      const atual = prev[regionalAtiva] ?? { servicos: [], adicionais: [] };
      const existe = atual.adicionais.some((a) => a.adicional === ad.id);
      const novosAdicionais = existe
        ? atual.adicionais.filter((a) => a.adicional !== ad.id)
        : [...atual.adicionais, { adicional: ad.id, preco_centavos: ad.preco_centavos }];
      return {
        ...prev,
        [regionalAtiva]: { ...atual, adicionais: novosAdicionais },
      };
    });
  }

  function setAdicionalPreco(adicionalId: string, textoReais: string) {
    if (!regionalAtiva) return;
    const centavos = parseReaisParaCentavos(textoReais);
    if (centavos === null) return;
    setComposicao((prev) => {
      const atual = prev[regionalAtiva] ?? { servicos: [], adicionais: [] };
      return {
        ...prev,
        [regionalAtiva]: {
          ...atual,
          adicionais: atual.adicionais.map((a) =>
            a.adicional === adicionalId ? { ...a, preco_centavos: centavos } : a,
          ),
        },
      };
    });
  }

  async function handleSalvar(e: FormEvent) {
    e.preventDefault();
    setSalvando(true);
    const res = await salvarPlanoAction({
      id: editId,
      nome,
      descricao,
      tipo_veiculo: tipoVeiculo,
      ordem,
      regionais: regionaisSel,
      composicao,
    });
    setSalvando(false);
    if (!res.ok) {
      onNotify(res.erro, false);
      return;
    }
    onNotify("Plano salvo com sucesso.");
    limpar();
    router.refresh();
  }

  async function handleExcluir(id: string) {
    const res = await excluirPlanoAction(id);
    if (!res.ok) {
      onNotify(res.erro, false);
      return;
    }
    onNotify("Plano removido.");
    if (editId === id) limpar();
    router.refresh();
  }

  const compAtual = getComp(regionalAtiva);

  return (
    <div className="space-y-6">
      <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-sm">
        <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-sm">
          <thead className="bg-[#F8FAFC] text-xs font-semibold uppercase tracking-wide text-[#475569]">
            <tr>
              <th className="px-4 py-3">Ordem / Plano</th>
              <th className="px-4 py-3">Tipo</th>
              <th className="px-4 py-3">Regionais</th>
              <th className="px-4 py-3 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {planos.map((p) => (
              <tr key={p.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3">
                  <p className="font-semibold text-[#0F172A]">
                    #{p.ordem} · {p.nome}
                  </p>
                  <p className="text-xs text-[#64748B]">{p.id} · {p.descricao}</p>
                </td>
                <td className="px-4 py-3 text-xs capitalize text-[#475569]">{p.tipo_veiculo}</td>
                <td className="px-4 py-3 text-xs text-[#475569]">{p.regionais.join(", ")}</td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => carregar(p)}
                      aria-label={`Editar ${p.nome}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] text-[#1E293B] hover:bg-slate-50 cursor-pointer"
                    >
                      <PencilSimple size={15} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleExcluir(p.id)}
                      aria-label={`Excluir ${p.nome}`}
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

      <form
        onSubmit={handleSalvar}
        className="rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6 shadow-sm space-y-5"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#0F172A]">
            {editando ? `Editar plano (${editId})` : "Novo plano"}
          </h2>
          {editando && (
            <button
              type="button"
              onClick={limpar}
              className="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
            >
              Criar novo plano
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label htmlFor="pl-id" className="block text-xs font-semibold text-[#1E293B] mb-1">
              ID
            </label>
            <input
              id="pl-id"
              required
              disabled={editando}
              value={editId}
              onChange={(e) => setEditId(e.target.value)}
              placeholder="ex: vip"
              className="w-full min-h-[40px] rounded-xl border border-[#E2E8F0] px-3 text-sm disabled:bg-slate-100"
            />
          </div>
          <div>
            <label htmlFor="pl-nome" className="block text-xs font-semibold text-[#1E293B] mb-1">
              Nome
            </label>
            <input
              id="pl-nome"
              required
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              className="w-full min-h-[40px] rounded-xl border border-[#E2E8F0] px-3 text-sm"
            />
          </div>
          <div>
            <label htmlFor="pl-tipo" className="block text-xs font-semibold text-[#1E293B] mb-1">
              Tipo veículo
            </label>
            <select
              id="pl-tipo"
              value={tipoVeiculo}
              onChange={(e) => setTipoVeiculo(e.target.value as TipoVeiculo)}
              className="w-full min-h-[40px] rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm"
            >
              <option value="carro">Carro</option>
              <option value="moto">Moto</option>
              <option value="caminhao">Caminhão</option>
            </select>
          </div>
          <div>
            <label htmlFor="pl-ordem" className="block text-xs font-semibold text-[#1E293B] mb-1">
              Ordem
            </label>
            <input
              id="pl-ordem"
              type="number"
              min={1}
              required
              value={ordem}
              onChange={(e) => setOrdem(Number(e.target.value) || 1)}
              className="w-full min-h-[40px] rounded-xl border border-[#E2E8F0] px-3 text-sm"
            />
          </div>
          <div>
            <label htmlFor="pl-desc" className="block text-xs font-semibold text-[#1E293B] mb-1">
              Descrição curta
            </label>
            <input
              id="pl-desc"
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              className="w-full min-h-[40px] rounded-xl border border-[#E2E8F0] px-3 text-sm"
            />
          </div>
        </div>

        <div>
          <span className="block text-xs font-semibold text-[#1E293B] mb-2">
            Regionais onde o plano é oferecido
          </span>
          <div className="flex flex-wrap gap-2">
            {regionais.map((r) => (
              <label
                key={r.id}
                className="flex items-center gap-2 rounded-xl border border-[#E2E8F0] px-3 py-1.5 text-xs cursor-pointer hover:bg-slate-50"
              >
                <input
                  type="checkbox"
                  checked={regionaisSel.includes(r.id)}
                  onChange={() => toggleRegional(r.id)}
                  className="h-4 w-4 accent-[#2563EB]"
                />
                <span className="font-semibold text-[#0F172A]">{r.nome}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Editor de composição por regional */}
        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wide text-[#475569]">
              Composição do plano por regional
            </span>
            <div className="flex flex-wrap gap-1.5">
              {regionais.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setRegionalAtiva(r.id)}
                  className={`min-h-[32px] rounded-lg px-3 text-xs font-semibold cursor-pointer ${
                    regionalAtiva === r.id
                      ? "bg-[#2563EB] text-white"
                      : "border border-[#E2E8F0] bg-white text-[#475569]"
                  }`}
                >
                  {r.nome}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Serviços */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#0F172A]">
                Serviços inclusos em {regionalAtiva} ({compAtual.servicos.length})
              </p>
              <div className="max-h-72 overflow-y-auto space-y-1.5 pr-1">
                {servicos.map((srv) => {
                  const marcado = compAtual.servicos.find((s) => s.servico === srv.id);
                  return (
                    <div
                      key={srv.id}
                      className="rounded-lg border border-[#E2E8F0] bg-white p-2.5 space-y-1.5"
                    >
                      <label className="flex items-center gap-2 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(marcado)}
                          onChange={() => toggleServico(srv.id)}
                          className="h-4 w-4 accent-[#2563EB]"
                        />
                        <span className="font-semibold text-[#0F172A]">{srv.nome}</span>
                      </label>
                      {marcado && (
                        <input
                          value={marcado.detalhe ?? ""}
                          onChange={(e) => setServicoDetalhe(srv.id, e.target.value)}
                          placeholder="Detalhe opcional (ex.: 400km / 100% FIPE)"
                          className="w-full min-h-[32px] rounded-lg border border-[#E2E8F0] px-2.5 text-xs"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Adicionais */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#0F172A]">
                Adicionais oferecidos em {regionalAtiva} ({compAtual.adicionais.length})
              </p>
              <div className="space-y-1.5">
                {adicionais.map((ad) => {
                  const marcado = compAtual.adicionais.find((a) => a.adicional === ad.id);
                  return (
                    <div
                      key={ad.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-white p-2.5 text-xs"
                    >
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(marcado)}
                          onChange={() => toggleAdicional(ad)}
                          className="h-4 w-4 accent-[#2563EB]"
                        />
                        <span className="font-semibold text-[#0F172A]">{ad.nome}</span>
                      </label>
                      {marcado && (
                        <input
                          inputMode="decimal"
                          defaultValue={centavosParaInput(marcado.preco_centavos)}
                          onBlur={(e) => setAdicionalPreco(ad.id, e.target.value)}
                          aria-label={`Preço de ${ad.nome} em ${regionalAtiva}`}
                          className="w-24 min-h-[32px] rounded-lg border border-[#E2E8F0] px-2 text-xs text-right tabular-nums"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={salvando}
          className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-6 py-2 text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60 cursor-pointer"
        >
          <Plus size={16} aria-hidden="true" />
          <span>{salvando ? "Salvando..." : editando ? "Atualizar plano" : "Salvar plano"}</span>
        </button>
      </form>
    </div>
  );
}
