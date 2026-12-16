"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { PencilSimple, Plus, Trash } from "@phosphor-icons/react";
import type { Adicional } from "@/domain/cotacao/types";
import {
  excluirAdicionalAction,
  salvarAdicionalAction,
} from "@/lib/configuracao/actions";
import { formatarCentavos, parseReaisParaCentavos } from "@/lib/formatters";

export function AdicionaisTab({
  adicionais,
  onNotify,
}: {
  adicionais: Adicional[];
  onNotify: (msg: string, ok?: boolean) => void;
}) {
  const router = useRouter();
  const [editId, setEditId] = useState("");
  const [editando, setEditando] = useState(false);
  const [nome, setNome] = useState("");
  const [precoTexto, setPrecoTexto] = useState("");
  const [conflitaCom, setConflitaCom] = useState<string[]>([]);
  const [salvando, setSalvando] = useState(false);

  function carregar(ad: Adicional) {
    setEditId(ad.id);
    setNome(ad.nome);
    setPrecoTexto((ad.preco_centavos / 100).toFixed(2).replace(".", ","));
    setConflitaCom(ad.conflita_com);
    setEditando(true);
  }

  function limpar() {
    setEditId("");
    setNome("");
    setPrecoTexto("");
    setConflitaCom([]);
    setEditando(false);
  }

  function toggleConflito(id: string) {
    setConflitaCom((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  async function handleSalvar(e: FormEvent) {
    e.preventDefault();
    const centavos = parseReaisParaCentavos(precoTexto);
    if (centavos === null || centavos < 0) {
      onNotify("Informe um valor em reais válido (ex.: 19,90).", false);
      return;
    }

    setSalvando(true);
    const res = await salvarAdicionalAction({
      id: editId,
      nome,
      preco_centavos: centavos,
      conflita_com: conflitaCom.filter((c) => c !== editId),
    });
    setSalvando(false);
    if (!res.ok) {
      onNotify(res.erro, false);
      return;
    }
    onNotify("Adicional salvo com sucesso.");
    limpar();
    router.refresh();
  }

  async function handleExcluir(id: string) {
    const res = await excluirAdicionalAction(id);
    if (!res.ok) {
      onNotify(res.erro, false);
      return;
    }
    onNotify("Adicional removido.");
    if (editId === id) limpar();
    router.refresh();
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <form
        onSubmit={handleSalvar}
        className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#0F172A]">
            {editando ? `Editar adicional (${editId})` : "Novo adicional"}
          </h2>
          {editando && (
            <button
              type="button"
              onClick={limpar}
              className="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
            >
              Criar novo
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="ad-id" className="block text-xs font-semibold text-[#1E293B] mb-1">
              ID
            </label>
            <input
              id="ad-id"
              required
              disabled={editando}
              value={editId}
              onChange={(e) => setEditId(e.target.value)}
              placeholder="ex: vidros_100"
              className="w-full min-h-[40px] rounded-xl border border-[#E2E8F0] px-3 text-sm disabled:bg-slate-100"
            />
          </div>
          <div>
            <label htmlFor="ad-preco" className="block text-xs font-semibold text-[#1E293B] mb-1">
              Preço mensal padrão (R$)
            </label>
            <input
              id="ad-preco"
              required
              inputMode="decimal"
              value={precoTexto}
              onChange={(e) => setPrecoTexto(e.target.value)}
              placeholder="19,90"
              className="w-full min-h-[40px] rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums"
            />
          </div>
        </div>

        <div>
          <label htmlFor="ad-nome" className="block text-xs font-semibold text-[#1E293B] mb-1">
            Nome do adicional
          </label>
          <input
            id="ad-nome"
            required
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            className="w-full min-h-[40px] rounded-xl border border-[#E2E8F0] px-3 text-sm"
          />
        </div>

        <div>
          <span className="block text-xs font-semibold text-[#1E293B] mb-2">
            Conflita com (mutuamente exclusivos)
          </span>
          <div className="space-y-1.5">
            {adicionais
              .filter((a) => a.id !== editId)
              .map((a) => (
                <label
                  key={a.id}
                  className="flex items-center gap-2 rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs cursor-pointer hover:bg-slate-50"
                >
                  <input
                    type="checkbox"
                    checked={conflitaCom.includes(a.id)}
                    onChange={() => toggleConflito(a.id)}
                    className="h-4 w-4 accent-[#2563EB]"
                  />
                  <span className="font-semibold text-[#0F172A]">{a.nome}</span>
                </label>
              ))}
          </div>
        </div>

        <button
          type="submit"
          disabled={salvando}
          className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60 cursor-pointer"
        >
          <Plus size={16} aria-hidden="true" />
          <span>{salvando ? "Salvando..." : editando ? "Atualizar adicional" : "Salvar adicional"}</span>
        </button>
      </form>

      <div className="lg:col-span-7 overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-sm">
        <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-sm">
          <thead className="bg-[#F8FAFC] text-xs font-semibold uppercase tracking-wide text-[#475569]">
            <tr>
              <th className="px-4 py-3">Adicional</th>
              <th className="px-4 py-3">Preço padrão</th>
              <th className="px-4 py-3">Conflitos</th>
              <th className="px-4 py-3 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {adicionais.map((ad) => (
              <tr key={ad.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3">
                  <p className="font-semibold text-[#0F172A]">{ad.nome}</p>
                  <p className="text-xs text-[#64748B]">{ad.id}</p>
                </td>
                <td className="px-4 py-3 font-semibold tabular-nums text-[#0F172A]">
                  {formatarCentavos(ad.preco_centavos)}
                </td>
                <td className="px-4 py-3 text-xs text-[#475569]">
                  {ad.conflita_com.length > 0 ? ad.conflita_com.join(", ") : "Nenhum"}
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => carregar(ad)}
                      aria-label={`Editar ${ad.nome}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] text-[#1E293B] hover:bg-slate-50 cursor-pointer"
                    >
                      <PencilSimple size={15} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleExcluir(ad.id)}
                      aria-label={`Excluir ${ad.nome}`}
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
  );
}
