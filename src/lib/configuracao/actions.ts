"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { exigirAdmin } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type ConfigActionResult = { ok: true } | { ok: false; erro: string };

const idSchema = z
  .string()
  .trim()
  .min(1, "ID obrigatório")
  .max(80)
  .regex(/^[a-zA-Z0-9_-]+$/, "ID deve conter apenas letras, números, hífen ou underscore");

const regionalSchema = z.object({
  id: idSchema,
  nome: z.string().trim().min(2, "Informe o nome da regional"),
  ufs: z.array(z.string().trim().length(2).transform((u) => u.toUpperCase())).min(1, "Selecione ao menos uma UF"),
});

const baseSchema = z.object({
  id: idSchema,
  nome: z.string().trim().min(2, "Informe o nome da base"),
  publico: z.string().trim().min(1, "Informe o público"),
  regionais: z.array(z.string().trim().min(1)).min(1, "Selecione ao menos uma regional"),
});

const servicoSchema = z.object({
  id: idSchema,
  nome: z.string().trim().min(2, "Informe o nome do serviço"),
  tipo: z.string().trim().min(1, "Informe o tipo do serviço"),
  descricao: z.string().trim().optional().default(""),
});

const adicionalSchema = z.object({
  id: idSchema,
  nome: z.string().trim().min(2, "Informe o nome do adicional"),
  preco_centavos: z.number().int().min(0, "Preço deve ser >= 0"),
  conflita_com: z.array(z.string().trim().min(1)).default([]),
});

const planoComposicaoSchema = z.object({
  servicos: z.array(
    z.object({
      servico: z.string().trim().min(1),
      detalhe: z.string().trim().optional(),
    }),
  ),
  adicionais: z.array(
    z.object({
      adicional: z.string().trim().min(1),
      preco_centavos: z.number().int().min(0),
    }),
  ),
});

const planoSchema = z.object({
  id: idSchema,
  nome: z.string().trim().min(2, "Informe o nome do plano"),
  descricao: z.string().trim().default(""),
  tipo_veiculo: z.enum(["carro", "moto", "caminhao"]),
  ordem: z.number().int().min(1),
  regionais: z.array(z.string().trim().min(1)).min(1, "Selecione ao menos uma regional"),
  composicao: z.record(z.string(), planoComposicaoSchema),
});

const faixaSchema = z.object({
  categoria: z.string().trim().min(1),
  fipe_de_centavos: z.number().int().min(0),
  fipe_ate_centavos: z.number().int().positive(),
  adesao_centavos: z.number().int().min(0).nullable(),
  participacao: z.discriminatedUnion("tipo", [
    z.object({ tipo: z.literal("fixa"), centavos: z.number().int().min(0) }),
    z.object({ tipo: z.literal("percentual"), bps: z.number().int().min(1) }),
  ]),
  cobra_rastreador: z.boolean(),
  mensalidades: z.record(z.string(), z.number().int().positive()),
});

const tabelaSchema = z.object({
  id: idSchema,
  regional: z.string().trim().min(1, "Selecione a regional"),
  nome: z.string().trim().min(2, "Informe o nome da tabela"),
  vigente_de: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inicial inválida"),
  vigente_ate: z
    .union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.literal(""), z.null()])
    .transform((v) => (v && v.length > 0 ? v : null)),
  adesao_padrao_centavos: z.number().int().min(0),
  lista_de_veiculos: z.string().trim().min(1, "Informe a lista de veículos"),
  teto_centavos: z.record(z.string(), z.number().int().positive()),
  faixas: z.array(faixaSchema).min(1, "Inclua ao menos uma faixa de preço"),
});

const criarUsuarioSchema = z.object({
  nome: z.string().trim().min(2, "Informe o nome"),
  email: z.string().trim().email("E-mail inválido").transform((e) => e.toLowerCase()),
  password: z.string().min(8, "Senha deve ter pelo menos 8 caracteres"),
  whatsapp: z.string().trim().default(""),
  role: z.enum(["administrador", "vendedor"]),
  base_id: z.string().trim().nullable().optional(),
});

const atualizarPerfilSchema = z.object({
  id: z.string().uuid(),
  nome: z.string().trim().min(2, "Informe o nome"),
  whatsapp: z.string().trim().default(""),
  role: z.enum(["administrador", "vendedor"]),
  base_id: z.string().trim().nullable().optional(),
  ativo: z.boolean(),
});

function revalidarCatalogo() {
  revalidatePath("/configuracao");
  revalidatePath("/negociacoes/nova");
}

export async function salvarRegionalAction(
  raw: z.input<typeof regionalSchema>,
): Promise<ConfigActionResult> {
  await exigirAdmin();
  const parsed = regionalSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, erro: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("regionais").upsert(parsed.data, { onConflict: "id" });
  if (error) return { ok: false, erro: error.message };

  revalidarCatalogo();
  return { ok: true };
}

export async function excluirRegionalAction(id: string): Promise<ConfigActionResult> {
  await exigirAdmin();
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return { ok: false, erro: "ID inválido." };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("regionais").delete().eq("id", parsed.data);
  if (error) return { ok: false, erro: error.message };

  revalidarCatalogo();
  return { ok: true };
}

export async function salvarBaseAction(
  raw: z.input<typeof baseSchema>,
): Promise<ConfigActionResult> {
  await exigirAdmin();
  const parsed = baseSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, erro: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("bases").upsert(parsed.data, { onConflict: "id" });
  if (error) return { ok: false, erro: error.message };

  revalidarCatalogo();
  return { ok: true };
}

export async function excluirBaseAction(id: string): Promise<ConfigActionResult> {
  await exigirAdmin();
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return { ok: false, erro: "ID inválido." };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("bases").delete().eq("id", parsed.data);
  if (error) return { ok: false, erro: error.message };

  revalidarCatalogo();
  return { ok: true };
}

export async function salvarServicoAction(
  raw: z.input<typeof servicoSchema>,
): Promise<ConfigActionResult> {
  await exigirAdmin();
  const parsed = servicoSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, erro: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("servicos")
    .upsert(
      {
        id: parsed.data.id,
        nome: parsed.data.nome,
        tipo: parsed.data.tipo,
        descricao: parsed.data.descricao || null,
      },
      { onConflict: "id" },
    );
  if (error) return { ok: false, erro: error.message };

  revalidarCatalogo();
  return { ok: true };
}

export async function excluirServicoAction(id: string): Promise<ConfigActionResult> {
  await exigirAdmin();
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return { ok: false, erro: "ID inválido." };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("servicos").delete().eq("id", parsed.data);
  if (error) return { ok: false, erro: error.message };

  revalidarCatalogo();
  return { ok: true };
}

export async function salvarAdicionalAction(
  raw: z.input<typeof adicionalSchema>,
): Promise<ConfigActionResult> {
  await exigirAdmin();
  const parsed = adicionalSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, erro: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("adicionais").upsert(parsed.data, { onConflict: "id" });
  if (error) return { ok: false, erro: error.message };

  revalidarCatalogo();
  return { ok: true };
}

export async function excluirAdicionalAction(id: string): Promise<ConfigActionResult> {
  await exigirAdmin();
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return { ok: false, erro: "ID inválido." };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("adicionais").delete().eq("id", parsed.data);
  if (error) return { ok: false, erro: error.message };

  revalidarCatalogo();
  return { ok: true };
}

export async function salvarPlanoAction(
  raw: z.input<typeof planoSchema>,
): Promise<ConfigActionResult> {
  await exigirAdmin();
  const parsed = planoSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, erro: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("planos").upsert(parsed.data, { onConflict: "id" });
  if (error) return { ok: false, erro: error.message };

  revalidarCatalogo();
  return { ok: true };
}

export async function excluirPlanoAction(id: string): Promise<ConfigActionResult> {
  await exigirAdmin();
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return { ok: false, erro: "ID inválido." };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("planos").delete().eq("id", parsed.data);
  if (error) return { ok: false, erro: error.message };

  revalidarCatalogo();
  return { ok: true };
}

export async function salvarTabelaAction(
  raw: z.input<typeof tabelaSchema>,
): Promise<ConfigActionResult> {
  await exigirAdmin();
  const parsed = tabelaSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, erro: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("tabelas_preco").upsert(parsed.data, { onConflict: "id" });
  if (error) return { ok: false, erro: error.message };

  revalidarCatalogo();
  return { ok: true };
}

export async function excluirTabelaAction(id: string): Promise<ConfigActionResult> {
  await exigirAdmin();
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return { ok: false, erro: "ID inválido." };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("tabelas_preco").delete().eq("id", parsed.data);
  if (error) return { ok: false, erro: error.message };

  revalidarCatalogo();
  return { ok: true };
}

export async function criarUsuarioAction(
  raw: z.input<typeof criarUsuarioSchema>,
): Promise<ConfigActionResult> {
  await exigirAdmin();
  const parsed = criarUsuarioSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, erro: parsed.error.issues[0]?.message ?? "Dados de usuário inválidos." };
  }

  const entrada = parsed.data;
  const admin = createSupabaseAdminClient();

  const { data: created, error: authErr } = await admin.auth.admin.createUser({
    email: entrada.email,
    password: entrada.password,
    email_confirm: true,
    user_metadata: { nome: entrada.nome },
  });

  if (authErr || !created.user) {
    return { ok: false, erro: authErr?.message ?? "Não foi possível criar o usuário." };
  }

  const { error: perfilErr } = await admin.from("perfis").upsert({
    id: created.user.id,
    nome: entrada.nome,
    email: entrada.email,
    whatsapp: entrada.whatsapp,
    role: entrada.role,
    base_id: entrada.base_id || null,
    ativo: true,
  });

  if (perfilErr) {
    return { ok: false, erro: perfilErr.message };
  }

  revalidarCatalogo();
  return { ok: true };
}

export async function atualizarPerfilAction(
  raw: z.input<typeof atualizarPerfilSchema>,
): Promise<ConfigActionResult> {
  await exigirAdmin();
  const parsed = atualizarPerfilSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, erro: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("perfis")
    .update({
      nome: parsed.data.nome,
      whatsapp: parsed.data.whatsapp,
      role: parsed.data.role,
      base_id: parsed.data.base_id || null,
      ativo: parsed.data.ativo,
    })
    .eq("id", parsed.data.id);

  if (error) return { ok: false, erro: error.message };

  revalidarCatalogo();
  return { ok: true };
}
