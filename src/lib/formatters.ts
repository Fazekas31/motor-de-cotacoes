export const ESTADOS_BRASIL = [
  "AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO", "MA", "MG", "MS", "MT",
  "PA", "PB", "PE", "PI", "PR", "RJ", "RN", "RO", "RR", "RS", "SC", "SE", "SP", "TO",
] as const;

export const ETAPAS_FUNIL = [
  {
    id: "novo_lead",
    label: "Novo lead",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
    dotClass: "bg-slate-400",
  },
  {
    id: "cotacao",
    label: "Cotação",
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
    dotClass: "bg-blue-500",
  },
  {
    id: "em_negociacao",
    label: "Em negociação",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    dotClass: "bg-amber-500",
  },
  {
    id: "venda",
    label: "Venda",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
    dotClass: "bg-emerald-500",
  },
  {
    id: "perdida",
    label: "Perdida",
    badgeClass: "bg-red-50 text-red-700 border-red-200",
    dotClass: "bg-red-500",
  },
] as const;

export type EtapaFunilId = (typeof ETAPAS_FUNIL)[number]["id"];

export function obterMetaEtapa(etapa: string) {
  return (
    ETAPAS_FUNIL.find((item) => item.id === etapa) ?? {
      id: "novo_lead" as const,
      label: etapa,
      badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
      dotClass: "bg-slate-400",
    }
  );
}

export function formatarCentavos(centavos: number | null | undefined): string {
  if (centavos === null || centavos === undefined || !Number.isFinite(centavos)) {
    return "—";
  }
  const reais = centavos / 100;
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(reais);
}

/**
 * Converte string monetária em reais ("150,00", "R$ 1.234,56" ou "85000") para centavos inteiros.
 */
export function parseReaisParaCentavos(texto: string): number | null {
  const limpo = texto.replace(/R\$\s?/gi, "").trim();
  if (!limpo) return null;

  // Se houver vírgula, assume padrão pt-BR ("1.234,56" -> "1234.56")
  const normalizado = limpo.includes(",")
    ? limpo.replace(/\./g, "").replace(",", ".")
    : limpo;

  if (!/^\d+(\.\d{1,2})?$/.test(normalizado)) {
    return null;
  }

  const [inteiros, decimais = ""] = normalizado.split(".");
  const centavosStr = decimais.padEnd(2, "0");
  const total = Number(inteiros) * 100 + Number(centavosStr);
  return Number.isSafeInteger(total) ? total : null;
}

export function formatarDataBr(isoDate: string | null | undefined): string {
  if (!isoDate) return "—";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (!match) return isoDate;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function formatarDataHoraBr(isoTimestamp: string | null | undefined): string {
  if (!isoTimestamp) return "—";
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return isoTimestamp;
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function dataHojeSaoPauloIso(): string {
  return timestampParaIsoSaoPaulo(new Date());
}

export function timestampParaIsoSaoPaulo(input: Date | string): string {
  const date = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((p) => p.type === "year")?.value ?? "2026";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

export function formatarNumeroCotacao(numero: number): string {
  return `#${String(numero).padStart(4, "0")}`;
}

export function extrairDigitosTelefone(telefone: string): string {
  return telefone.replace(/\D/g, "");
}

export function construirLinkWhatsApp(telefone: string, mensagem: string): string {
  const digitos = extrairDigitosTelefone(telefone);
  const numeroComDdi = digitos.startsWith("55") ? digitos : `55${digitos}`;
  return `https://wa.me/${numeroComDdi}?text=${encodeURIComponent(mensagem)}`;
}
