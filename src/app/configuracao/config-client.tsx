"use client";

import { useState } from "react";
import { CheckCircle, WarningCircle } from "@phosphor-icons/react";
import type { Catalogo } from "@/domain/cotacao/types";
import type { PerfilUsuario } from "@/lib/auth/session";
import { AdicionaisTab } from "./tabs/adicionais-tab";
import { BasesTab } from "./tabs/bases-tab";
import { PlanosTab } from "./tabs/planos-tab";
import { RegionaisTab } from "./tabs/regionais-tab";
import { ServicosTab } from "./tabs/servicos-tab";
import { TabelasTab } from "./tabs/tabelas-tab";
import { UsuariosTab } from "./tabs/usuarios-tab";
import { VeiculosTab, type VeiculoListaResumo } from "./tabs/veiculos-tab";

const TABS = [
  { id: "tabelas", label: "Tabelas de preços" },
  { id: "planos", label: "Planos" },
  { id: "regionais", label: "Regionais" },
  { id: "bases", label: "Bases" },
  { id: "servicos", label: "Serviços" },
  { id: "adicionais", label: "Adicionais" },
  { id: "usuarios", label: "Usuários" },
  { id: "veiculos", label: "Veículos (consulta)" },
] as const;

type TabId = (typeof TABS)[number]["id"];

export function ConfiguracaoClient({
  catalogo,
  usuarios,
  veiculosResumo,
  initialTab,
}: {
  catalogo: Omit<Catalogo, "listas_de_veiculos">;
  usuarios: PerfilUsuario[];
  veiculosResumo: VeiculoListaResumo[];
  initialTab?: string;
}) {
  const tabInicialValida = TABS.some((t) => t.id === initialTab)
    ? (initialTab as TabId)
    : "tabelas";

  const [tabAtiva, setTabAtiva] = useState<TabId>(tabInicialValida);
  const [notificacao, setNotificacao] = useState<{
    msg: string;
    ok: boolean;
  } | null>(null);

  function onNotify(msg: string, ok = true) {
    setNotificacao({ msg, ok });
  }

  const listasDisponiveis = Array.from(
    new Set(veiculosResumo.map((v) => v.lista_id)),
  ).sort();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A]">Configuração do motor</h1>
        <p className="text-sm text-[#475569] mt-0.5">
          Área exclusiva do administrador. Alterações atualizam novas cotações preservando todos os retratos já emitidos.
        </p>
      </div>

      {/* Navegação de abas */}
      <div
        role="tablist"
        aria-label="Seções de configuração"
        className="flex flex-wrap gap-2 rounded-2xl border border-[#E2E8F0] bg-white p-2 shadow-sm"
      >
        {TABS.map((t) => {
          const ativa = tabAtiva === t.id;
          return (
            <button
              key={t.id}
              role="tab"
              aria-selected={ativa}
              type="button"
              onClick={() => {
                setTabAtiva(t.id);
                setNotificacao(null);
              }}
              className={`min-h-[38px] rounded-xl px-3.5 py-1.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                ativa
                  ? "bg-[#2563EB] text-white shadow-sm"
                  : "text-[#475569] hover:bg-slate-100 hover:text-[#0F172A]"
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {notificacao && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-xl border p-3.5 text-sm ${
            notificacao.ok
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          {notificacao.ok ? (
            <CheckCircle size={18} weight="fill" aria-hidden="true" />
          ) : (
            <WarningCircle size={18} weight="fill" aria-hidden="true" />
          )}
          <span>{notificacao.msg}</span>
        </div>
      )}

      {tabAtiva === "regionais" && (
        <RegionaisTab regionais={catalogo.regionais} onNotify={onNotify} />
      )}
      {tabAtiva === "bases" && (
        <BasesTab
          bases={catalogo.bases}
          regionais={catalogo.regionais}
          onNotify={onNotify}
        />
      )}
      {tabAtiva === "servicos" && (
        <ServicosTab servicos={catalogo.servicos} onNotify={onNotify} />
      )}
      {tabAtiva === "adicionais" && (
        <AdicionaisTab adicionais={catalogo.adicionais} onNotify={onNotify} />
      )}
      {tabAtiva === "planos" && (
        <PlanosTab
          planos={catalogo.planos}
          regionais={catalogo.regionais}
          servicos={catalogo.servicos}
          adicionais={catalogo.adicionais}
          onNotify={onNotify}
        />
      )}
      {tabAtiva === "tabelas" && (
        <TabelasTab
          tabelas={catalogo.tabelas}
          regionais={catalogo.regionais}
          categorias={catalogo.categorias}
          planos={catalogo.planos}
          listasDisponiveis={listasDisponiveis}
          onNotify={onNotify}
        />
      )}
      {tabAtiva === "usuarios" && (
        <UsuariosTab
          usuarios={usuarios}
          bases={catalogo.bases}
          onNotify={onNotify}
        />
      )}
      {tabAtiva === "veiculos" && <VeiculosTab registros={veiculosResumo} />}
    </div>
  );
}
