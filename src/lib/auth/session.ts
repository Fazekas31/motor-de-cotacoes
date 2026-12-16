import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type PerfilRole = "administrador" | "vendedor";

export interface PerfilUsuario {
  id: string;
  nome: string;
  email: string;
  whatsapp: string;
  role: PerfilRole;
  base_id: string | null;
  ativo: boolean;
}

export async function obterUsuarioAtual(): Promise<{
  userId: string;
  email: string;
  perfil: PerfilUsuario;
} | null> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: perfil, error } = await supabase
    .from("perfis")
    .select("id, nome, email, whatsapp, role, base_id, ativo")
    .eq("id", user.id)
    .single();

  if (error || !perfil || !perfil.ativo) {
    return null;
  }

  return {
    userId: user.id,
    email: user.email ?? perfil.email,
    perfil: perfil as PerfilUsuario,
  };
}

export async function exigirAutenticacao() {
  const atual = await obterUsuarioAtual();
  if (!atual) {
    redirect("/login");
  }
  return atual;
}

export async function exigirAdmin() {
  const atual = await exigirAutenticacao();
  if (atual.perfil.role !== "administrador") {
    redirect("/");
  }
  return atual;
}
