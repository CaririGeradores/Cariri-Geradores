import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

export const configurado = Boolean(url && key && !url.includes('SEU-PROJETO'));

export const supabase = createClient(url || 'https://exemplo.supabase.co', key || 'chave', {
  auth: { persistSession: true, autoRefreshToken: true },
});

export const DOMINIO_LOGIN = 'cariri.app';

/** Aceita celular (vira e-mail interno) ou e-mail de verdade. */
export function loginParaEmail(login: string) {
  const t = login.trim();
  if (t.includes('@')) return t.toLowerCase();
  return `${t.replace(/\D/g, '')}@${DOMINIO_LOGIN}`;
}

export const BUCKET = 'arquivos';
