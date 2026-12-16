export function dividirMeioPraCima(numerador: bigint, denominador: bigint): number {
  if (denominador <= 0n) {
    throw new Error("Denominador deve ser positivo.");
  }
  if (numerador < 0n) {
    throw new Error("Numerador deve ser nao-negativo.");
  }
  return Number((numerador + denominador / 2n) / denominador);
}

export function normalizarTextoVeiculo(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

const DATA_ISO_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

export function validarDataIso(dataIso: string): boolean {
  const match = DATA_ISO_REGEX.exec(dataIso);
  if (!match) return false;
  const ano = Number(match[1]);
  const mes = Number(match[2]);
  const dia = Number(match[3]);
  const dt = new Date(Date.UTC(ano, mes - 1, dia));
  return (
    dt.getUTCFullYear() === ano &&
    dt.getUTCMonth() === mes - 1 &&
    dt.getUTCDate() === dia
  );
}

export function adicionarDiasIso(dataIso: string, dias: number): string {
  const match = DATA_ISO_REGEX.exec(dataIso);
  if (!match) {
    throw new Error(`Data invalida: ${dataIso}`);
  }
  const ano = Number(match[1]);
  const mes = Number(match[2]);
  const dia = Number(match[3]);
  const dt = new Date(Date.UTC(ano, mes - 1, dia + dias));
  const y = String(dt.getUTCFullYear()).padStart(4, "0");
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
