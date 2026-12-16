"use server";

import { revalidatePath } from "next/cache";
import { cotar } from "@/domain/cotacao/motor";
import { exigirAutenticacao } from "@/lib/auth/session";
import { carregarCatalogo } from "@/lib/supabase/catalogo";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  montarRegistroCotacao,
  novaCotacaoSchema,
  type NovaCotacaoInput,
} from "./snapshot";

export type GerarCotacaoResult =
  | {
      ok: true;
      cotacao: {
        id: string;
        numero: number;
        codigo_publico: string;
        negociacao_id: string;
        status: "ok" | "fora_da_tabela";
      };
    }
  | {
      ok: false;
      erro: string;
    };

export async function gerarCotacaoAction(rawInput: NovaCotacaoInput): Promise<GerarCotacaoResult> {
  const { userId, perfil } = await exigirAutenticacao();

  const parsed = novaCotacaoSchema.safeParse(rawInput);
  if (!parsed.success) {
    const primeiraMensagem = parsed.error.issues[0]?.message ?? "Dados da cotação inválidos.";
    return { ok: false, erro: primeiraMensagem };
  }

  const entrada = parsed.data;
  const supabase = await createSupabaseServerClient();
  const catalogo = await carregarCatalogo(supabase);

  const resultado = cotar(
    {
      data: entrada.data_cotacao,
      base: entrada.base_id,
      uf: entrada.veiculo_uf,
      tipo: entrada.veiculo_tipo,
      marca: entrada.veiculo_marca,
      modelo: entrada.veiculo_modelo,
      ano_modelo: entrada.veiculo_ano,
      valor_fipe_centavos: entrada.veiculo_fipe_centavos,
      plano: entrada.plano_escolhido ?? null,
      adicionais: entrada.adicionais,
      adesoes: entrada.adesoes,
      cupom_pct: entrada.cupom_pct ?? null,
    },
    catalogo,
  );

  if (resultado.status === "erro") {
    return { ok: false, erro: resultado.mensagem };
  }

  const dadosNegociacao = {
    etapa: "cotacao" as const,
    cliente_nome: entrada.cliente_nome,
    cliente_celular: entrada.cliente_celular,
    cliente_email: entrada.cliente_email ?? null,
    veiculo_placa: entrada.veiculo_placa || null,
    veiculo_tipo: entrada.veiculo_tipo,
    veiculo_marca: entrada.veiculo_marca,
    veiculo_modelo: entrada.veiculo_modelo,
    veiculo_ano: entrada.veiculo_ano,
    veiculo_fipe_centavos: entrada.veiculo_fipe_centavos,
    veiculo_uf: entrada.veiculo_uf,
    base_id: entrada.base_id,
    observacoes: entrada.observacoes ?? null,
  };

  let negociacaoId: string;

  if (entrada.negociacao_id) {
    const { data: atualizada, error: errNeg } = await supabase
      .from("negociacoes")
      .update(dadosNegociacao)
      .eq("id", entrada.negociacao_id)
      .select("id")
      .single();

    if (errNeg || !atualizada) {
      return {
        ok: false,
        erro: errNeg?.message ?? "Não foi possível atualizar a negociação vinculada.",
      };
    }
    negociacaoId = String(atualizada.id);
  } else {
    const { data: criada, error: errNeg } = await supabase
      .from("negociacoes")
      .insert({
        ...dadosNegociacao,
        vendedor_id: userId,
      })
      .select("id")
      .single();

    if (errNeg || !criada) {
      return {
        ok: false,
        erro: errNeg?.message ?? "Não foi possível registrar a negociação no funil.",
      };
    }
    negociacaoId = String(criada.id);
  }

  const registro = montarRegistroCotacao({
    entrada,
    resultado,
    catalogo,
    vendedor: {
      id: userId,
      nome: perfil.nome,
      whatsapp: perfil.whatsapp,
    },
  });

  const { data: cotacaoCriada, error: errCot } = await supabase
    .from("cotacoes")
    .insert({
      codigo_publico: registro.codigo_publico,
      negociacao_id: negociacaoId,
      vendedor_id: userId,
      status: registro.status,
      data_cotacao: registro.data_cotacao,
      valida_ate: registro.valida_ate,
      regional_id: registro.regional_id,
      tabela_id: registro.tabela_id,
      categoria_id: registro.categoria_id,
      motivo_fora_tabela: registro.motivo_fora_tabela,
      plano_escolhido: registro.plano_escolhido,
      mensalidade_final_centavos: registro.mensalidade_final_centavos,
      adesao_original_centavos: registro.adesao_original_centavos,
      adesao_final_centavos: registro.adesao_final_centavos,
      participacao_centavos: registro.participacao_centavos,
      retrato: registro.retrato,
    })
    .select("id, numero, codigo_publico, status")
    .single();

  if (errCot || !cotacaoCriada) {
    return {
      ok: false,
      erro: errCot?.message ?? "Não foi possível gravar a cotação.",
    };
  }

  revalidatePath("/");
  revalidatePath("/negociacoes");
  revalidatePath("/cotacoes");

  return {
    ok: true,
    cotacao: {
      id: cotacaoCriada.id,
      numero: cotacaoCriada.numero,
      codigo_publico: cotacaoCriada.codigo_publico,
      negociacao_id: negociacaoId,
      status: registro.status,
    },
  };
}
