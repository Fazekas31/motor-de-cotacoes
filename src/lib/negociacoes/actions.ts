"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { exigirAutenticacao } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const etapaSchema = z.enum([
  "novo_lead",
  "cotacao",
  "em_negociacao",
  "venda",
  "perdida",
]);

const criarLeadSchema = z.object({
  cliente_nome: z.string().trim().min(2, "Informe o nome do cliente"),
  cliente_celular: z.string().trim().min(8, "Informe o celular com DDD"),
  cliente_email: z
    .union([z.string().trim().email("E-mail inválido"), z.literal("")])
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  veiculo_tipo: z.enum(["carro", "moto", "caminhao"]).default("carro"),
  veiculo_marca: z.string().trim().optional().default(""),
  veiculo_modelo: z.string().trim().optional().default(""),
  veiculo_ano: z.number().int().min(1950).max(2030).nullable().optional(),
  veiculo_uf: z
    .string()
    .trim()
    .length(2)
    .transform((v) => v.toUpperCase())
    .default("SP"),
  base_id: z.string().trim().min(1),
  observacoes: z.string().trim().max(1000).optional().default(""),
});

export type AcaoResultado =
  | { ok: true; id?: string }
  | { ok: false; erro: string };

export async function moverEtapaNegociacaoAction(
  negociacaoId: string,
  novaEtapa: string,
): Promise<AcaoResultado> {
  await exigirAutenticacao();

  const idParsed = z.string().uuid().safeParse(negociacaoId);
  const etapaParsed = etapaSchema.safeParse(novaEtapa);
  if (!idParsed.success || !etapaParsed.success) {
    return { ok: false, erro: "Negociação ou etapa inválida." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("negociacoes")
    .update({ etapa: etapaParsed.data })
    .eq("id", idParsed.data);

  if (error) {
    return { ok: false, erro: error.message };
  }

  revalidatePath("/");
  revalidatePath("/negociacoes");
  return { ok: true, id: idParsed.data };
}

export async function atualizarObservacoesAction(
  negociacaoId: string,
  observacoes: string,
): Promise<AcaoResultado> {
  await exigirAutenticacao();

  const idParsed = z.string().uuid().safeParse(negociacaoId);
  if (!idParsed.success) {
    return { ok: false, erro: "Identificador inválido." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("negociacoes")
    .update({ observacoes: observacoes.trim() })
    .eq("id", idParsed.data);

  if (error) {
    return { ok: false, erro: error.message };
  }

  revalidatePath("/negociacoes");
  return { ok: true, id: idParsed.data };
}

export async function criarLeadRapidoAction(
  rawInput: z.input<typeof criarLeadSchema>,
): Promise<AcaoResultado> {
  const { userId } = await exigirAutenticacao();

  const parsed = criarLeadSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, erro: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  }

  const entrada = parsed.data;
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("negociacoes")
    .insert({
      etapa: "novo_lead",
      cliente_nome: entrada.cliente_nome,
      cliente_celular: entrada.cliente_celular,
      cliente_email: entrada.cliente_email ?? "",
      veiculo_placa: "",
      veiculo_tipo: entrada.veiculo_tipo,
      veiculo_marca: entrada.veiculo_marca,
      veiculo_modelo: entrada.veiculo_modelo,
      veiculo_ano: entrada.veiculo_ano ?? null,
      veiculo_fipe_centavos: 0,
      veiculo_uf: entrada.veiculo_uf,
      base_id: entrada.base_id,
      vendedor_id: userId,
      observacoes: entrada.observacoes,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, erro: error?.message ?? "Erro ao criar novo lead." };
  }

  revalidatePath("/");
  revalidatePath("/negociacoes");
  return { ok: true, id: String(data.id) };
}
