import { AppShell } from "@/components/app-shell";
import { exigirAdmin, type PerfilUsuario } from "@/lib/auth/session";
import { carregarCatalogo } from "@/lib/supabase/catalogo";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ConfiguracaoClient } from "./config-client";
import type { VeiculoListaResumo } from "./tabs/veiculos-tab";

export default async function ConfiguracaoPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { perfil } = await exigirAdmin();
  const params = await searchParams;
  const supabase = await createSupabaseServerClient();

  const [catalogoCompleto, perfisRes] = await Promise.all([
    carregarCatalogo(supabase),
    supabase
      .from("perfis")
      .select("id, nome, email, whatsapp, role, base_id, ativo")
      .order("nome", { ascending: true }),
  ]);

  const usuarios = ((perfisRes.data ?? []) as Array<Record<string, unknown>>).map(
    (u): PerfilUsuario => ({
      id: String(u.id),
      nome: String(u.nome ?? ""),
      email: String(u.email ?? ""),
      whatsapp: String(u.whatsapp ?? ""),
      role: u.role === "administrador" ? "administrador" : "vendedor",
      base_id: u.base_id ? String(u.base_id) : null,
      ativo: Boolean(u.ativo),
    }),
  );

  const veiculosResumo: VeiculoListaResumo[] = [];
  for (const [listaId, categoriasMap] of Object.entries(
    catalogoCompleto.listas_de_veiculos,
  )) {
    for (const [categoria, marcas] of Object.entries(categoriasMap)) {
      for (const item of marcas) {
        veiculosResumo.push({
          lista_id: listaId,
          categoria,
          marca: item.marca,
          ano_minimo: item.ano_minimo,
          familias: item.familias,
          versoes_count: item.versoes.length,
          versoes_amostra: item.versoes.slice(0, 20),
        });
      }
    }
  }

  const catalogoSemVeiculos = {
    regionais: catalogoCompleto.regionais,
    bases: catalogoCompleto.bases,
    categorias: catalogoCompleto.categorias,
    servicos: catalogoCompleto.servicos,
    adicionais: catalogoCompleto.adicionais,
    planos: catalogoCompleto.planos,
    tabelas: catalogoCompleto.tabelas,
  };

  return (
    <AppShell perfil={perfil}>
      <ConfiguracaoClient
        catalogo={catalogoSemVeiculos}
        usuarios={usuarios}
        veiculosResumo={veiculosResumo}
        initialTab={params.tab}
      />
    </AppShell>
  );
}
