import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import type { Catalogo } from "../src/domain/cotacao/types";

function carregarEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

async function main() {
  carregarEnvLocal();

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY sao obrigatorias no .env.local.",
    );
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const dadosPath = path.resolve(process.cwd(), "data", "dados.json");
  const dados = JSON.parse(fs.readFileSync(dadosPath, "utf8")) as Catalogo;

  const upsertOrThrow = async (
    table: string,
    rows: Record<string, unknown>[],
    onConflict: string,
  ) => {
    if (rows.length === 0) return;
    const { error } = await supabase.from(table).upsert(rows, { onConflict });
    if (error) {
      throw new Error(`Erro ao fazer upsert em ${table}: ${error.message}`);
    }
  };

  await upsertOrThrow(
    "regionais",
    dados.regionais.map((r) => ({ id: r.id, nome: r.nome, ufs: r.ufs })),
    "id",
  );

  await upsertOrThrow(
    "bases",
    dados.bases.map((b) => ({
      id: b.id,
      nome: b.nome,
      publico: b.publico,
      regionais: b.regionais,
    })),
    "id",
  );

  await upsertOrThrow(
    "categorias",
    dados.categorias.map((c) => ({
      id: c.id,
      nome: c.nome,
      tipo_veiculo: c.tipo_veiculo,
      desempate: c.desempate,
    })),
    "id",
  );

  await upsertOrThrow(
    "servicos",
    dados.servicos.map((s) => ({
      id: s.id,
      nome: s.nome,
      tipo: s.tipo,
      descricao: s.descricao ?? null,
    })),
    "id",
  );

  await upsertOrThrow(
    "adicionais",
    dados.adicionais.map((a) => ({
      id: a.id,
      nome: a.nome,
      preco_centavos: a.preco_centavos,
      conflita_com: a.conflita_com,
    })),
    "id",
  );

  await upsertOrThrow(
    "planos",
    dados.planos.map((p) => ({
      id: p.id,
      nome: p.nome,
      descricao: p.descricao,
      tipo_veiculo: p.tipo_veiculo,
      ordem: p.ordem,
      regionais: p.regionais,
      composicao: p.composicao,
    })),
    "id",
  );

  await upsertOrThrow(
    "tabelas_preco",
    dados.tabelas.map((t) => ({
      id: t.id,
      regional: t.regional,
      nome: t.nome,
      vigente_de: t.vigente_de,
      vigente_ate: t.vigente_ate,
      adesao_padrao_centavos: t.adesao_padrao_centavos,
      lista_de_veiculos: t.lista_de_veiculos,
      teto_centavos: t.teto_centavos,
      faixas: t.faixas,
    })),
    "id",
  );

  const linhasVeiculos: Record<string, unknown>[] = [];
  for (const [listaId, porCategoria] of Object.entries(dados.listas_de_veiculos)) {
    for (const [categoria, marcas] of Object.entries(porCategoria)) {
      for (const item of marcas) {
        linhasVeiculos.push({
          lista_id: listaId,
          categoria,
          marca: item.marca,
          ano_minimo: item.ano_minimo,
          familias: item.familias,
          versoes: item.versoes,
        });
      }
    }
  }

  const CHUNK_SIZE = 100;
  for (let i = 0; i < linhasVeiculos.length; i += CHUNK_SIZE) {
    const chunk = linhasVeiculos.slice(i, i + CHUNK_SIZE);
    await upsertOrThrow("listas_veiculos", chunk, "lista_id,categoria,marca");
  }

  const usuariosTeste = [
    {
      email: "admin@veloceprotecao.com.br",
      password: "VeloceAdmin2026!",
      nome: "Administrador Veloce",
      whatsapp: "5511999990001",
      role: "administrador" as const,
      base_id: "ligados-internos",
    },
    {
      email: "vendedor@veloceprotecao.com.br",
      password: "VeloceVendas2026!",
      nome: "Consultor Veloce",
      whatsapp: "5511999990002",
      role: "vendedor" as const,
      base_id: "ligados-internos",
    },
  ];

  const { data: listaUsers, error: listUsersError } =
    await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (listUsersError) {
    throw new Error(`Erro ao listar usuarios Auth: ${listUsersError.message}`);
  }

  const existentesPorEmail = new Map(
    listaUsers.users
      .filter((u) => typeof u.email === "string")
      .map((u) => [u.email!.toLowerCase(), u.id]),
  );

  for (const usr of usuariosTeste) {
    let userId = existentesPorEmail.get(usr.email.toLowerCase());
    if (!userId) {
      const { data: criado, error: createError } =
        await supabase.auth.admin.createUser({
          email: usr.email,
          password: usr.password,
          email_confirm: true,
          user_metadata: { nome: usr.nome },
        });
      if (createError || !criado.user) {
        throw new Error(
          `Erro ao criar usuario Auth ${usr.email}: ${createError?.message ?? "desconhecido"}`,
        );
      }
      userId = criado.user.id;
    }

    await upsertOrThrow(
      "perfis",
      [
        {
          id: userId,
          nome: usr.nome,
          email: usr.email,
          whatsapp: usr.whatsapp,
          role: usr.role,
          base_id: usr.base_id,
          ativo: true,
        },
      ],
      "id",
    );
  }

  console.log("Seed concluido com sucesso:", {
    regionais: dados.regionais.length,
    bases: dados.bases.length,
    categorias: dados.categorias.length,
    servicos: dados.servicos.length,
    adicionais: dados.adicionais.length,
    planos: dados.planos.length,
    tabelas_preco: dados.tabelas.length,
    listas_veiculos_registros: linhasVeiculos.length,
    usuarios_teste: usuariosTeste.length,
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
