import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { get, set } from 'idb-keyval';
import { supabase } from './supabase';
import type { Perfil, Permissoes } from './types';

type Ctx = {
  sessao: Session | null;
  perfil: Perfil | null;
  carregando: boolean;
  dono: boolean;
  pode: (p: keyof Permissoes) => boolean;
  sair: () => Promise<void>;
  recarregarPerfil: () => Promise<void>;
};

const AuthCtx = createContext<Ctx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [sessao, setSessao] = useState<Session | null>(null);
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [carregando, setCarregando] = useState(true);

  const carregarPerfil = useCallback(async (s: Session | null) => {
    if (!s) { setPerfil(null); return; }
    const chave = `perfil:${s.user.id}`;
    if (navigator.onLine) {
      const { data } = await supabase.from('profiles').select('*').eq('id', s.user.id).single();
      if (data) {
        setPerfil(data as Perfil);
        await set(chave, data);
        supabase.rpc('registrar_acesso');
        return;
      }
    }
    const salvo = await get(chave);
    setPerfil((salvo as Perfil) ?? null);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      setSessao(data.session);
      await carregarPerfil(data.session);
      setCarregando(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((evento, s) => {
      if (evento === 'TOKEN_REFRESHED') { setSessao(s); return; }
      setSessao(s);
      if (evento === 'PASSWORD_RECOVERY' && s) {
        // veio do link de recuperação por e-mail: pede a senha nova
        supabase.from('profiles').update({ trocar_senha: true }).eq('id', s.user.id).then(() => carregarPerfil(s));
        return;
      }
      carregarPerfil(s);
    });
    return () => sub.subscription.unsubscribe();
  }, [carregarPerfil]);

  const dono = perfil?.papel === 'proprietario';
  const pode = useCallback((p: keyof Permissoes) => dono || Boolean(perfil?.permissoes?.[p]), [dono, perfil]);
  const sair = useCallback(async () => { await supabase.auth.signOut(); setPerfil(null); }, []);
  const recarregarPerfil = useCallback(() => carregarPerfil(sessao), [carregarPerfil, sessao]);

  return (
    <AuthCtx.Provider value={{ sessao, perfil, carregando, dono, pode, sair, recarregarPerfil }}>
      {children}
    </AuthCtx.Provider>
  );
}

export function useAuth() {
  const c = useContext(AuthCtx);
  if (!c) throw new Error('useAuth fora do AuthProvider');
  return c;
}
