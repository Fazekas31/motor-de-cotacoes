"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowSquareOut,
  Car,
  Check,
  CheckCircle,
  Copy,
  Funnel,
  MagnifyingGlass,
  Motorcycle,
  PlusCircle,
  ShieldCheck,
  Tag,
  Truck,
  WarningCircle,
  WhatsappLogo,
} from "@phosphor-icons/react";
import type { CotacaoResultado, CupomPct, TipoVeiculo } from "@/domain/cotacao/types";
import type { FipeItem, FipeVeiculoDetalhes } from "@/lib/fipe/client";
import { gerarCotacaoAction } from "@/lib/cotacao/actions";
import {
  construirLinkWhatsApp,
  dataHojeSaoPauloIso,
  ESTADOS_BRASIL,
  formatarCentavos,
  formatarDataBr,
  formatarNumeroCotacao,
  parseReaisParaCentavos,
} from "@/lib/formatters";

export interface BaseOption {
  id: string;
  nome: string;
  publico: string;
  regionais: string[];
}

export interface NegociacaoInicial {
  id: string;
  cliente_nome: string;
  cliente_celular: string;
  cliente_email: string | null;
  veiculo_placa: string | null;
  veiculo_tipo: TipoVeiculo;
  veiculo_marca: string;
  veiculo_modelo: string;
  veiculo_ano: number;
  veiculo_fipe_centavos: number;
  veiculo_uf: string;
  base_id: string | null;
  observacoes: string | null;
}

interface Props {
  bases: BaseOption[];
  defaultBaseId: string;
  negociacaoInicial: NegociacaoInicial | null;
}

function centavosParaInputReais(centavos: number): string {
  return (centavos / 100).toFixed(2).replace(".", ",");
}

export function CotadorClient({ bases, defaultBaseId, negociacaoInicial }: Props) {
  const [clienteNome, setClienteNome] = useState(negociacaoInicial?.cliente_nome ?? "");
  const [clienteCelular, setClienteCelular] = useState(negociacaoInicial?.cliente_celular ?? "");
  const [clienteEmail, setClienteEmail] = useState(negociacaoInicial?.cliente_email ?? "");
  const [observacoes, setObservacoes] = useState(negociacaoInicial?.observacoes ?? "");

  const [veiculoTipo, setVeiculoTipo] = useState<TipoVeiculo>(
    negociacaoInicial?.veiculo_tipo ?? "carro",
  );
  const [veiculoPlaca, setVeiculoPlaca] = useState(negociacaoInicial?.veiculo_placa ?? "");
  const [veiculoUf, setVeiculoUf] = useState(negociacaoInicial?.veiculo_uf ?? "SP");
  const [baseId, setBaseId] = useState(
    negociacaoInicial?.base_id ?? defaultBaseId ?? bases[0]?.id ?? "",
  );
  const [dataCotacao, setDataCotacao] = useState(dataHojeSaoPauloIso());

  const [veiculoMarca, setVeiculoMarca] = useState(negociacaoInicial?.veiculo_marca ?? "");
  const [veiculoModelo, setVeiculoModelo] = useState(negociacaoInicial?.veiculo_modelo ?? "");
  const [veiculoAnoText, setVeiculoAnoText] = useState(
    negociacaoInicial?.veiculo_ano ? String(negociacaoInicial.veiculo_ano) : "",
  );
  const [fipeInputText, setFipeInputText] = useState(
    negociacaoInicial?.veiculo_fipe_centavos
      ? centavosParaInputReais(negociacaoInicial.veiculo_fipe_centavos)
      : "",
  );

  // FIPE cascading state
  const [fipeAberto, setFipeAberto] = useState(true);
  const [fipeMarcas, setFipeMarcas] = useState<FipeItem[]>([]);
  const [fipeModelos, setFipeModelos] = useState<FipeItem[]>([]);
  const [fipeAnos, setFipeAnos] = useState<FipeItem[]>([]);
  const [marcaCode, setMarcaCode] = useState("");
  const [modeloCode, setModeloCode] = useState("");
  const [anoCode, setAnoCode] = useState("");
  const [fipeStatus, setFipeStatus] = useState<{ loading: boolean; aviso: string | null }>({
    loading: false,
    aviso: null,
  });

  // Cotação adjustment state
  const [planoEscolhido, setPlanoEscolhido] = useState<string | null>(null);
  const [adicionaisPorPlano, setAdicionaisPorPlano] = useState<Record<string, string[]>>({});
  const [adesaoInputPorPlano, setAdesaoInputPorPlano] = useState<Record<string, string>>({});
  const [cupomPct, setCupomPct] = useState<CupomPct | null>(null);

  // Live calculation response
  const [simulando, setSimulando] = useState(false);
  const [resultadoRaw, setResultadoRaw] = useState<CotacaoResultado | null>(null);
  const [conflitosAdicionais, setConflitosAdicionais] = useState<Record<string, string[]>>({});
  const [erroSimulacaoRaw, setErroSimulacaoRaw] = useState<string | null>(null);

  // Submit & confirmation state
  const [salvando, setSalvando] = useState(false);
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  const [cotacaoSalva, setCotacaoSalva] = useState<{
    id: string;
    numero: number;
    codigo_publico: string;
    negociacao_id: string;
    status: "ok" | "fora_da_tabela";
    clienteNome: string;
    clienteCelular: string;
    veiculoResumo: string;
  } | null>(null);
  const [copiado, setCopiado] = useState(false);

  const valorFipeCentavos = useMemo(
    () => parseReaisParaCentavos(fipeInputText),
    [fipeInputText],
  );

  const anoModelo = useMemo(() => {
    const n = Number.parseInt(veiculoAnoText, 10);
    return Number.isInteger(n) && n >= 1950 && n <= 2030 ? n : null;
  }, [veiculoAnoText]);

  const adesoesNumeric = useMemo(() => {
    const out: Record<string, number> = {};
    for (const [planoId, texto] of Object.entries(adesaoInputPorPlano)) {
      const trimmed = texto.trim();
      if (!trimmed) continue;
      const parsed = parseReaisParaCentavos(trimmed);
      if (parsed !== null && parsed >= 0) {
        out[planoId] = parsed;
      }
    }
    return out;
  }, [adesaoInputPorPlano]);

  const prontoParaSimular =
    baseId.length > 0 &&
    veiculoUf.length === 2 &&
    veiculoMarca.trim().length > 0 &&
    veiculoModelo.trim().length > 0 &&
    anoModelo !== null &&
    valorFipeCentavos !== null &&
    valorFipeCentavos > 0 &&
    /^\d{4}-\d{2}-\d{2}$/.test(dataCotacao);

  const resultado = prontoParaSimular ? resultadoRaw : null;
  const erroSimulacao = prontoParaSimular ? erroSimulacaoRaw : null;

  // Fetch FIPE brands whenever vehicle type changes and FIPE lookup is open
  useEffect(() => {
    if (!fipeAberto) return;
    let cancelled = false;

    async function loadMarcas() {
      setFipeStatus({ loading: true, aviso: null });
      setFipeMarcas([]);
      setFipeModelos([]);
      setFipeAnos([]);
      setMarcaCode("");
      setModeloCode("");
      setAnoCode("");

      try {
        const res = await fetch(`/api/fipe?action=marcas&tipo=${veiculoTipo}`);
        const json = (await res.json()) as
          | { ok: true; dados: FipeItem[] }
          | { ok: false; mensagem: string };
        if (cancelled) return;
        if (json.ok) {
          setFipeMarcas(json.dados);
          setFipeStatus({ loading: false, aviso: null });
        } else {
          setFipeStatus({ loading: false, aviso: json.mensagem });
        }
      } catch {
        if (!cancelled) {
          setFipeStatus({
            loading: false,
            aviso: "Tabela FIPE indisponível no momento. Preencha os dados manualmente.",
          });
        }
      }
    }

    void loadMarcas();
    return () => {
      cancelled = true;
    };
  }, [veiculoTipo, fipeAberto]);

  async function handleSelectMarca(code: string) {
    setMarcaCode(code);
    setModeloCode("");
    setAnoCode("");
    setFipeModelos([]);
    setFipeAnos([]);

    const found = fipeMarcas.find((m) => m.code === code);
    if (found) setVeiculoMarca(found.name);
    if (!code) return;

    setFipeStatus({ loading: true, aviso: null });
    try {
      const res = await fetch(
        `/api/fipe?action=modelos&tipo=${veiculoTipo}&marcaCode=${encodeURIComponent(code)}`,
      );
      const json = (await res.json()) as
        | { ok: true; dados: FipeItem[] }
        | { ok: false; mensagem: string };
      if (json.ok) {
        setFipeModelos(json.dados);
        setFipeStatus({ loading: false, aviso: null });
      } else {
        setFipeStatus({ loading: false, aviso: json.mensagem });
      }
    } catch {
      setFipeStatus({
        loading: false,
        aviso: "Erro ao consultar modelos na FIPE. Digite o modelo manualmente.",
      });
    }
  }

  async function handleSelectModelo(code: string) {
    setModeloCode(code);
    setAnoCode("");
    setFipeAnos([]);

    const found = fipeModelos.find((m) => m.code === code);
    if (found) setVeiculoModelo(found.name);
    if (!code || !marcaCode) return;

    setFipeStatus({ loading: true, aviso: null });
    try {
      const res = await fetch(
        `/api/fipe?action=anos&tipo=${veiculoTipo}&marcaCode=${encodeURIComponent(
          marcaCode,
        )}&modeloCode=${encodeURIComponent(code)}`,
      );
      const json = (await res.json()) as
        | { ok: true; dados: FipeItem[] }
        | { ok: false; mensagem: string };
      if (json.ok) {
        setFipeAnos(json.dados);
        setFipeStatus({ loading: false, aviso: null });
      } else {
        setFipeStatus({ loading: false, aviso: json.mensagem });
      }
    } catch {
      setFipeStatus({
        loading: false,
        aviso: "Erro ao consultar anos na FIPE. Digite o ano e o valor manualmente.",
      });
    }
  }

  async function handleSelectAno(code: string) {
    setAnoCode(code);
    if (!code || !marcaCode || !modeloCode) return;

    setFipeStatus({ loading: true, aviso: null });
    try {
      const res = await fetch(
        `/api/fipe?action=valor&tipo=${veiculoTipo}&marcaCode=${encodeURIComponent(
          marcaCode,
        )}&modeloCode=${encodeURIComponent(modeloCode)}&anoCode=${encodeURIComponent(code)}`,
      );
      const json = (await res.json()) as
        | { ok: true; dados: FipeVeiculoDetalhes }
        | { ok: false; mensagem: string };
      if (json.ok) {
        setVeiculoMarca(json.dados.marca);
        setVeiculoModelo(json.dados.modelo);
        setVeiculoAnoText(String(json.dados.ano_modelo));
        setFipeInputText(centavosParaInputReais(json.dados.valor_fipe_centavos));
        setFipeStatus({
          loading: false,
          aviso: `FIPE ${json.dados.codigo_fipe} (${json.dados.mes_referencia}) carregada automaticamente.`,
        });
      } else {
        setFipeStatus({ loading: false, aviso: json.mensagem });
      }
    } catch {
      setFipeStatus({
        loading: false,
        aviso: "Não foi possível buscar o valor FIPE. Digite manualmente.",
      });
    }
  }

  // Real-time quote calculation
  useEffect(() => {
    if (!prontoParaSimular) {
      return;
    }

    const timer = setTimeout(async () => {
      setSimulando(true);
      setErroSimulacaoRaw(null);
      try {
        const res = await fetch("/api/cotar", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            data: dataCotacao,
            base: baseId,
            uf: veiculoUf,
            tipo: veiculoTipo,
            marca: veiculoMarca.trim(),
            modelo: veiculoModelo.trim(),
            ano_modelo: anoModelo,
            valor_fipe_centavos: valorFipeCentavos,
            plano: planoEscolhido,
            adicionais: adicionaisPorPlano,
            adesoes: adesoesNumeric,
            cupom_pct: cupomPct,
          }),
        });

        const json = (await res.json()) as
          | {
              ok: true;
              resultado: CotacaoResultado;
              conflitosAdicionais: Record<string, string[]>;
            }
          | { ok: false; mensagem: string };

        if (!json.ok) {
          setErroSimulacaoRaw(json.mensagem);
          setResultadoRaw(null);
        } else {
          setResultadoRaw(json.resultado);
          setConflitosAdicionais(json.conflitosAdicionais);

          if (json.resultado.status === "ok") {
            const idsDisponiveis = json.resultado.planos.map((p) => p.plano);
            if (!planoEscolhido || !idsDisponiveis.includes(planoEscolhido)) {
              setPlanoEscolhido(json.resultado.planos[0]?.plano ?? null);
            }
          }
        }
      } catch {
        setErroSimulacaoRaw("Erro de comunicação ao calcular a cotação.");
      } finally {
        setSimulando(false);
      }
    }, 220);

    return () => clearTimeout(timer);
  }, [
    prontoParaSimular,
    baseId,
    veiculoUf,
    veiculoTipo,
    veiculoMarca,
    veiculoModelo,
    anoModelo,
    valorFipeCentavos,
    dataCotacao,
    planoEscolhido,
    adicionaisPorPlano,
    adesoesNumeric,
    cupomPct,
  ]);

  function toggleAdicional(planoId: string, adicionalId: string) {
    setAdicionaisPorPlano((prev) => {
      const atuais = new Set(prev[planoId] ?? []);
      if (atuais.has(adicionalId)) {
        atuais.delete(adicionalId);
      } else {
        const conflitos = new Set(conflitosAdicionais[adicionalId] ?? []);
        for (const item of Array.from(atuais)) {
          if (conflitos.has(item)) {
            atuais.delete(item);
          }
        }
        atuais.add(adicionalId);
      }
      return {
        ...prev,
        [planoId]: Array.from(atuais),
      };
    });
  }

  function limparFormularioParaNova() {
    setCotacaoSalva(null);
    setClienteNome("");
    setClienteCelular("");
    setClienteEmail("");
    setObservacoes("");
    setVeiculoPlaca("");
    setVeiculoMarca("");
    setVeiculoModelo("");
    setVeiculoAnoText("");
    setFipeInputText("");
    setMarcaCode("");
    setModeloCode("");
    setAnoCode("");
    setPlanoEscolhido(null);
    setAdicionaisPorPlano({});
    setAdesaoInputPorPlano({});
    setCupomPct(null);
    setResultadoRaw(null);
    setErroSimulacaoRaw(null);
    setErroEnvio(null);
  }

  async function handleGerarCotacao(event: FormEvent) {
    event.preventDefault();
    setErroEnvio(null);

    if (!anoModelo || !valorFipeCentavos) {
      setErroEnvio("Informe ano do modelo e valor FIPE válidos antes de gravar.");
      return;
    }

    if (!resultado || resultado.status === "erro") {
      setErroEnvio(
        resultado?.status === "erro"
          ? resultado.mensagem
          : "Aguarde a simulação da tabela antes de gerar a cotação.",
      );
      return;
    }

    setSalvando(true);
    try {
      const response = await gerarCotacaoAction({
        negociacao_id: negociacaoInicial?.id ?? null,
        cliente_nome: clienteNome,
        cliente_celular: clienteCelular,
        cliente_email: clienteEmail || undefined,
        veiculo_placa: veiculoPlaca,
        veiculo_tipo: veiculoTipo,
        veiculo_marca: veiculoMarca,
        veiculo_modelo: veiculoModelo,
        veiculo_ano: anoModelo,
        veiculo_fipe_centavos: valorFipeCentavos,
        veiculo_uf: veiculoUf,
        base_id: baseId,
        data_cotacao: dataCotacao,
        plano_escolhido: resultado.status === "ok" ? planoEscolhido : null,
        adicionais: adicionaisPorPlano,
        adesoes: adesoesNumeric,
        cupom_pct: cupomPct,
        observacoes: observacoes || undefined,
      });

      if (!response.ok) {
        setErroEnvio(response.erro);
        return;
      }

      setCotacaoSalva({
        ...response.cotacao,
        clienteNome,
        clienteCelular,
        veiculoResumo: `${veiculoMarca} ${veiculoModelo} (${anoModelo})`,
      });
    } finally {
      setSalvando(false);
    }
  }

  async function handleCopiarLink(codigoPublico: string) {
    const url = `${window.location.origin}/proposta/${codigoPublico}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      setCopiado(false);
    }
  }

  if (cotacaoSalva) {
    const propostaPath = `/proposta/${cotacaoSalva.codigo_publico}`;
    const linkAbsoluto =
      typeof window !== "undefined" ? `${window.location.origin}${propostaPath}` : propostaPath;
    const whatsappHref = construirLinkWhatsApp(
      cotacaoSalva.clienteCelular,
      `Olá ${cotacaoSalva.clienteNome}! Segue a proposta ${formatarNumeroCotacao(
        cotacaoSalva.numero,
      )} da Veloce Proteção Veicular para o seu ${cotacaoSalva.veiculoResumo}: ${linkAbsoluto}`,
    );

    return (
      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6 sm:p-8 shadow-sm max-w-3xl mx-auto">
        <div className="flex items-start gap-4">
          <div className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
            <CheckCircle size={28} weight="fill" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
              Cotação gravada com retrato imutável
            </p>
            <h1 className="text-2xl font-bold text-[#0F172A]">
              Proposta {formatarNumeroCotacao(cotacaoSalva.numero)} emitida
            </h1>
            <p className="text-sm text-[#475569]">
              Cliente <strong className="text-[#0F172A]">{cotacaoSalva.clienteNome}</strong> ·{" "}
              {cotacaoSalva.veiculoResumo} ·{" "}
              {cotacaoSalva.status === "ok"
                ? "Cotação dentro da tabela (validade de 7 dias)"
                : "Registrada como fora da tabela com motivo"}
            </p>
          </div>
        </div>

        <div className="mt-6 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#475569]">Link público da proposta (sem login)</p>
            <p className="truncate text-sm font-semibold text-[#1D4ED8] mt-0.5">{propostaPath}</p>
          </div>
          <button
            type="button"
            onClick={() => handleCopiarLink(cotacaoSalva.codigo_publico)}
            className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#1E293B] hover:bg-slate-50 cursor-pointer"
          >
            {copiado ? <Check size={16} className="text-emerald-600" /> : <Copy size={16} />}
            <span>{copiado ? "Link copiado!" : "Copiar link"}</span>
          </button>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href={propostaPath}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1D4ED8]"
          >
            <ArrowSquareOut size={18} aria-hidden="true" />
            <span>Abrir proposta pública</span>
          </Link>

          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#16A34A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#15803D]"
          >
            <WhatsappLogo size={18} weight="fill" aria-hidden="true" />
            <span>Enviar no WhatsApp</span>
          </a>

          <Link
            href="/negociacoes"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-semibold text-[#1E293B] hover:bg-slate-50"
          >
            <Funnel size={18} aria-hidden="true" />
            <span>Ver no Funil</span>
          </Link>

          <button
            type="button"
            onClick={limparFormularioParaNova}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-semibold text-[#1E293B] hover:bg-slate-50 cursor-pointer"
          >
            <PlusCircle size={18} aria-hidden="true" />
            <span>Nova cotação</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <form onSubmit={handleGerarCotacao} className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">
            {negociacaoInicial ? "Cotar negociação" : "Nova negociação e cotação"}
          </h1>
          <p className="text-sm text-[#475569] mt-0.5">
            Preencha cliente e veículo para calcular os planos lado a lado e gerar o retrato imutável.
          </p>
        </div>
        <Link
          href="/negociacoes"
          className="inline-flex min-h-[40px] self-start items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#1E293B] hover:bg-slate-50"
        >
          <Funnel size={16} aria-hidden="true" />
          <span>Voltar ao funil</span>
        </Link>
      </div>

      {/* Seção 1: Dados do Cliente */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6 shadow-sm space-y-4">
        <h2 className="text-base font-bold text-[#0F172A]">1. Dados do cliente</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label htmlFor="clienteNome" className="block text-xs font-semibold text-[#1E293B] mb-1.5">
              Nome completo *
            </label>
            <input
              id="clienteNome"
              required
              value={clienteNome}
              onChange={(e) => setClienteNome(e.target.value)}
              placeholder="Ex.: Mariana Almeida"
              className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
            />
          </div>

          <div>
            <label htmlFor="clienteCelular" className="block text-xs font-semibold text-[#1E293B] mb-1.5">
              Celular / WhatsApp *
            </label>
            <input
              id="clienteCelular"
              type="tel"
              inputMode="tel"
              required
              value={clienteCelular}
              onChange={(e) => setClienteCelular(e.target.value)}
              placeholder="(11) 99999-0000"
              className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
            />
          </div>

          <div>
            <label htmlFor="clienteEmail" className="block text-xs font-semibold text-[#1E293B] mb-1.5">
              E-mail (opcional)
            </label>
            <input
              id="clienteEmail"
              type="email"
              value={clienteEmail}
              onChange={(e) => setClienteEmail(e.target.value)}
              placeholder="cliente@email.com"
              className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
            />
          </div>
        </div>

        <div>
          <label htmlFor="observacoes" className="block text-xs font-semibold text-[#1E293B] mb-1.5">
            Observações internas da negociação (opcional — não aparece na proposta pública)
          </label>
          <input
            id="observacoes"
            value={observacoes}
            onChange={(e) => setObservacoes(e.target.value)}
            placeholder="Ex.: Cliente pediu retorno após as 18h, avaliando cobertura de vidros."
            className="w-full min-h-[40px] rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
          />
        </div>
      </section>

      {/* Seção 2: Veículo, Base, UF e Consulta FIPE */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-[#0F172A]">2. Veículo e enquadramento</h2>

          <div className="inline-flex rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1">
            {(
              [
                { id: "carro", label: "Carro", Icon: Car },
                { id: "moto", label: "Moto", Icon: Motorcycle },
                { id: "caminhao", label: "Caminhão", Icon: Truck },
              ] as const
            ).map(({ id, label, Icon }) => {
              const ativo = veiculoTipo === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setVeiculoTipo(id)}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    ativo
                      ? "bg-[#2563EB] text-white shadow-sm"
                      : "text-[#475569] hover:text-[#0F172A]"
                  }`}
                >
                  <Icon size={16} aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Base, UF, Placa e Data */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label htmlFor="baseId" className="block text-xs font-semibold text-[#1E293B] mb-1.5">
              Base de atendimento *
            </label>
            <select
              id="baseId"
              value={baseId}
              onChange={(e) => setBaseId(e.target.value)}
              className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
            >
              {bases.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.nome}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="veiculoUf" className="block text-xs font-semibold text-[#1E293B] mb-1.5">
              UF de circulação *
            </label>
            <select
              id="veiculoUf"
              value={veiculoUf}
              onChange={(e) => setVeiculoUf(e.target.value)}
              className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
            >
              {ESTADOS_BRASIL.map((uf) => (
                <option key={uf} value={uf}>
                  {uf}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="veiculoPlaca" className="block text-xs font-semibold text-[#1E293B] mb-1.5">
              Placa (opcional)
            </label>
            <input
              id="veiculoPlaca"
              value={veiculoPlaca}
              onChange={(e) => setVeiculoPlaca(e.target.value.toUpperCase())}
              placeholder="ABC1D23"
              maxLength={8}
              className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-sm uppercase text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="dataCotacao" className="block text-xs font-semibold text-[#1E293B] mb-1.5">
              Data de referência
            </label>
            <input
              id="dataCotacao"
              type="date"
              value={dataCotacao}
              onChange={(e) => setDataCotacao(e.target.value)}
              className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
            />
          </div>
        </div>

        {/* Busca rápida FIPE */}
        <div className="rounded-xl border border-[#DBEAFE] bg-[#EFF6FF]/60 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#1E3A8A]">
              <MagnifyingGlass size={18} aria-hidden="true" />
              <span>Consulta rápida na tabela FIPE</span>
            </div>
            <button
              type="button"
              onClick={() => setFipeAberto((prev) => !prev)}
              className="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
            >
              {fipeAberto ? "Ocultar busca FIPE" : "Abrir busca FIPE"}
            </button>
          </div>

          {fipeAberto && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label htmlFor="fipeMarca" className="block text-xs font-medium text-[#334155] mb-1">
                  Marca (FIPE)
                </label>
                <select
                  id="fipeMarca"
                  value={marcaCode}
                  onChange={(e) => void handleSelectMarca(e.target.value)}
                  className="w-full min-h-[40px] rounded-lg border border-[#BFDBFE] bg-white px-3 py-1.5 text-sm text-[#0F172A]"
                >
                  <option value="">
                    {fipeMarcas.length > 0 ? "Selecione a marca..." : "Carregando ou digite abaixo..."}
                  </option>
                  {fipeMarcas.map((m) => (
                    <option key={m.code} value={m.code}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="fipeModelo" className="block text-xs font-medium text-[#334155] mb-1">
                  Modelo (FIPE)
                </label>
                <select
                  id="fipeModelo"
                  value={modeloCode}
                  disabled={!marcaCode}
                  onChange={(e) => void handleSelectModelo(e.target.value)}
                  className="w-full min-h-[40px] rounded-lg border border-[#BFDBFE] bg-white px-3 py-1.5 text-sm text-[#0F172A] disabled:bg-slate-100"
                >
                  <option value="">Selecione o modelo...</option>
                  {fipeModelos.map((m) => (
                    <option key={m.code} value={m.code}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="fipeAno" className="block text-xs font-medium text-[#334155] mb-1">
                  Ano (FIPE)
                </label>
                <select
                  id="fipeAno"
                  value={anoCode}
                  disabled={!modeloCode}
                  onChange={(e) => void handleSelectAno(e.target.value)}
                  className="w-full min-h-[40px] rounded-lg border border-[#BFDBFE] bg-white px-3 py-1.5 text-sm text-[#0F172A] disabled:bg-slate-100"
                >
                  <option value="">Selecione o ano...</option>
                  {fipeAnos.map((a) => (
                    <option key={a.code} value={a.code}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {(fipeStatus.loading || fipeStatus.aviso) && (
            <p className="text-xs text-[#334155]">
              {fipeStatus.loading ? "Consultando tabela FIPE..." : fipeStatus.aviso}
            </p>
          )}
        </div>

        {/* Campos editáveis (preenchidos pela FIPE ou manualmente) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label htmlFor="veiculoMarca" className="block text-xs font-semibold text-[#1E293B] mb-1.5">
              Marca *
            </label>
            <input
              id="veiculoMarca"
              required
              value={veiculoMarca}
              onChange={(e) => setVeiculoMarca(e.target.value)}
              placeholder="Ex.: Hyundai"
              className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <div className="lg:col-span-1">
            <label htmlFor="veiculoModelo" className="block text-xs font-semibold text-[#1E293B] mb-1.5">
              Modelo *
            </label>
            <input
              id="veiculoModelo"
              required
              value={veiculoModelo}
              onChange={(e) => setVeiculoModelo(e.target.value)}
              placeholder="Ex.: Creta Attitude 1.6 Flex"
              className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="veiculoAno" className="block text-xs font-semibold text-[#1E293B] mb-1.5">
              Ano modelo *
            </label>
            <input
              id="veiculoAno"
              type="number"
              inputMode="numeric"
              min={1950}
              max={2030}
              required
              value={veiculoAnoText}
              onChange={(e) => setVeiculoAnoText(e.target.value)}
              placeholder="2020"
              className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-sm tabular-nums text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="valorFipe" className="block text-xs font-semibold text-[#1E293B] mb-1.5">
              Valor FIPE (R$) *
            </label>
            <input
              id="valorFipe"
              inputMode="decimal"
              required
              value={fipeInputText}
              onChange={(e) => setFipeInputText(e.target.value)}
              placeholder="77829,00"
              className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] px-3.5 py-2 text-sm font-semibold tabular-nums text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
            />
            {valorFipeCentavos !== null && (
              <p className="mt-1 text-xs text-[#475569] tabular-nums">
                Confirmado: {formatarCentavos(valorFipeCentavos)}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Seção 3: Simulação & Planos lado a lado */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#0F172A]">3. Planos, adicionais e condições</h2>
            <p className="text-xs text-[#475569]">
              {simulando
                ? "Recalculando tabela e faixas..."
                : "Os valores são calculados em tempo real pelas regras da regional."}
            </p>
          </div>

          {/* Cupom selector */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E293B]">
              <Tag size={15} className="text-[#EA580C]" aria-hidden="true" />
              <span>Cupom mensalidade:</span>
            </span>
            {([null, 5, 10, 15] as const).map((pct) => {
              const ativo = cupomPct === pct;
              return (
                <button
                  key={pct === null ? "sem" : String(pct)}
                  type="button"
                  onClick={() => setCupomPct(pct)}
                  className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-semibold border transition-colors cursor-pointer ${
                    ativo
                      ? "border-[#EA580C] bg-[#FFF7ED] text-[#C2410C]"
                      : "border-[#E2E8F0] bg-white text-[#475569] hover:bg-slate-50"
                  }`}
                >
                  {pct === null ? "Sem cupom" : `${pct}%`}
                </button>
              );
            })}
          </div>
        </div>

        {erroSimulacao && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {erroSimulacao}
          </div>
        )}

        {!resultado && !erroSimulacao && (
          <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-6 text-center text-sm text-[#475569]">
            Preencha marca, modelo, ano e valor FIPE para visualizar os planos disponíveis.
          </div>
        )}

        {resultado?.status === "erro" && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          >
            <WarningCircle size={20} className="shrink-0 mt-0.5 text-red-600" aria-hidden="true" />
            <div>
              <p className="font-semibold">Não foi possível cotar com estes parâmetros</p>
              <p className="text-xs mt-0.5">{resultado.mensagem}</p>
            </div>
          </div>
        )}

        {resultado?.status === "fora_da_tabela" && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-5 space-y-2">
            <div className="flex items-start gap-3">
              <WarningCircle size={22} weight="fill" className="text-amber-600 shrink-0" aria-hidden="true" />
              <div>
                <p className="text-sm font-bold text-amber-950">Veículo fora da tabela ({resultado.motivo})</p>
                <p className="text-sm text-amber-900 mt-1">{resultado.mensagem}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-4 pt-2 text-xs text-amber-900">
              <span>Regional: <strong>{resultado.regional}</strong></span>
              <span>Tabela: <strong>{resultado.tabela}</strong></span>
              {resultado.categoria && <span>Categoria: <strong>{resultado.categoria}</strong></span>}
              {resultado.teto_centavos !== null && (
                <span>Teto da categoria: <strong className="tabular-nums">{formatarCentavos(resultado.teto_centavos)}</strong></span>
              )}
              {resultado.cobre_desde !== null && (
                <span>Ano mínimo coberto: <strong>{resultado.cobre_desde}</strong></span>
              )}
            </div>
          </div>
        )}

        {resultado?.status === "ok" && (
          <>
            {/* Faixa, participação e rastreador */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs">
              <div>
                <span className="block text-[#475569]">Regional</span>
                <strong className="text-[#0F172A] capitalize">{resultado.regional}</strong>
              </div>
              <div>
                <span className="block text-[#475569]">Categoria</span>
                <strong className="text-[#0F172A] capitalize">{resultado.categoria}</strong>
              </div>
              <div>
                <span className="block text-[#475569]">Faixa FIPE</span>
                <strong className="text-[#0F172A] tabular-nums">
                  {formatarCentavos(resultado.faixa[0])} – {formatarCentavos(resultado.faixa[1])}
                </strong>
              </div>
              <div>
                <span className="block text-[#475569]">Participação</span>
                <strong className="text-[#0F172A] tabular-nums">
                  {formatarCentavos(resultado.participacao.valor_centavos)}
                  {resultado.participacao.tipo === "percentual" && resultado.participacao.bps
                    ? ` (${resultado.participacao.bps / 100}%)`
                    : " (Fixa)"}
                </strong>
              </div>
              <div>
                <span className="block text-[#475569]">Rastreador</span>
                <strong className="text-[#0F172A]">
                  {resultado.cobra_rastreador ? "Obrigatório / Cobra" : "Não obrigatório"}
                </strong>
              </div>
              <div>
                <span className="block text-[#475569]">Validade</span>
                <strong className="text-[#0F172A]">{formatarDataBr(resultado.valida_ate)}</strong>
              </div>
            </div>

            {/* Cards de planos lado a lado */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {resultado.planos.map((plano) => {
                const selecionado = planoEscolhido === plano.plano;
                const marcadosSet = new Set(plano.adicionais_marcados);
                const desabilitadosPorConflito = new Set<string>();
                for (const adId of marcadosSet) {
                  for (const conflito of conflitosAdicionais[adId] ?? []) {
                    desabilitadosPorConflito.add(conflito);
                  }
                }

                const houveDescontoOuAdicional =
                  plano.mensalidade_final_centavos !== plano.mensalidade_original_centavos;

                return (
                  <article
                    key={plano.plano}
                    className={`flex flex-col rounded-2xl border p-5 transition-all ${
                      selecionado
                        ? "border-[#2563EB] bg-[#EFF6FF]/35 ring-2 ring-[#2563EB]/20"
                        : "border-[#E2E8F0] bg-white"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-lg font-bold text-[#0F172A]">{plano.nome}</h3>
                        <p className="text-xs text-[#475569] mt-0.5">{plano.descricao}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPlanoEscolhido(plano.plano)}
                        className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                          selecionado
                            ? "bg-[#2563EB] text-white"
                            : "border border-[#E2E8F0] bg-white text-[#1E293B] hover:bg-slate-50"
                        }`}
                      >
                        {selecionado ? "Escolhido" : "Escolher"}
                      </button>
                    </div>

                    {/* Preço mensalidade */}
                    <div className="mt-4 rounded-xl bg-white border border-[#E2E8F0] p-3.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-xs font-medium text-[#475569]">Mensalidade</span>
                        {houveDescontoOuAdicional && (
                          <span className="text-xs text-[#64748B] line-through tabular-nums">
                            Tabela: {formatarCentavos(plano.mensalidade_original_centavos)}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-2xl font-bold text-[#0F172A] tabular-nums">
                        {formatarCentavos(plano.mensalidade_final_centavos)}
                        <span className="text-xs font-normal text-[#475569]">/mês</span>
                      </p>
                      {plano.adicionais_centavos > 0 && (
                        <p className="text-xs text-[#2563EB] mt-0.5 tabular-nums">
                          Inclui +{formatarCentavos(plano.adicionais_centavos)} em adicionais
                        </p>
                      )}
                    </div>

                    {/* Adesão combinada */}
                    <div className="mt-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <label
                          htmlFor={`adesao-${plano.plano}`}
                          className="text-xs font-semibold text-[#1E293B]"
                        >
                          Adesão combinada (R$)
                        </label>
                        <span className="text-xs text-[#475569] tabular-nums">
                          Tabela: {formatarCentavos(plano.adesao_original_centavos)}
                        </span>
                      </div>
                      <input
                        id={`adesao-${plano.plano}`}
                        inputMode="decimal"
                        value={adesaoInputPorPlano[plano.plano] ?? ""}
                        onChange={(e) =>
                          setAdesaoInputPorPlano((prev) => ({
                            ...prev,
                            [plano.plano]: e.target.value,
                          }))
                        }
                        placeholder={centavosParaInputReais(plano.adesao_original_centavos)}
                        className="w-full min-h-[38px] rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-sm font-semibold tabular-nums text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                      />
                    </div>

                    {/* Adicionais */}
                    {plano.adicionais_disponiveis.length > 0 && (
                      <div className="mt-4 space-y-2">
                        <p className="text-xs font-semibold uppercase tracking-wide text-[#475569]">
                          Adicionais opcionais
                        </p>
                        <div className="space-y-1.5">
                          {plano.adicionais_disponiveis.map((ad) => {
                            const checked = marcadosSet.has(ad.id);
                            const conflitante = !checked && desabilitadosPorConflito.has(ad.id);
                            return (
                              <label
                                key={ad.id}
                                className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs ${
                                  conflitante
                                    ? "border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed"
                                    : checked
                                      ? "border-[#2563EB] bg-[#EFF6FF] text-[#0F172A] cursor-pointer"
                                      : "border-[#E2E8F0] bg-white text-[#1E293B] cursor-pointer hover:bg-slate-50"
                                }`}
                              >
                                <span className="flex items-center gap-2 min-w-0">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    disabled={conflitante}
                                    onChange={() => toggleAdicional(plano.plano, ad.id)}
                                    className="h-4 w-4 accent-[#2563EB]"
                                  />
                                  <span className="truncate">
                                    {ad.nome}
                                    {conflitante ? " (conflita)" : ""}
                                  </span>
                                </span>
                                <span className="shrink-0 font-semibold tabular-nums">
                                  +{formatarCentavos(ad.preco_centavos)}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Serviços inclusos */}
                    <div className="mt-4 pt-3 border-t border-[#E2E8F0] space-y-1.5 flex-1">
                      <p className="text-xs font-semibold uppercase tracking-wide text-[#475569]">
                        {plano.qtd_servicos} serviços inclusos
                      </p>
                      <ul className="space-y-1 text-xs text-[#334155]">
                        {plano.servicos.map((s) => (
                          <li key={s.id} className="flex items-start gap-1.5">
                            <ShieldCheck
                              size={14}
                              weight="fill"
                              className="text-[#2563EB] shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                            <span>{s.texto}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}
      </section>

      {erroEnvio && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {erroEnvio}
        </div>
      )}

      {/* Barra de ação final */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
        <div className="text-xs text-[#475569]">
          Ao gerar, o sistema atribui número sequencial e congela valores, serviços e validade como retrato imutável.
        </div>
        <button
          type="submit"
          disabled={salvando || !resultado || resultado.status === "erro"}
          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#EA580C] px-6 py-3 text-sm font-semibold text-white shadow-sm hover:opacity-95 focus:outline-none focus:ring-2 focus:ring-[#EA580C] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          <CheckCircle size={18} weight="fill" aria-hidden="true" />
          <span>
            {salvando
              ? "Gravando cotação..."
              : resultado?.status === "fora_da_tabela"
                ? "Gravar cotação (fora da tabela)"
                : "Gerar cotação e link da proposta"}
          </span>
        </button>
      </div>
    </form>
  );
}
