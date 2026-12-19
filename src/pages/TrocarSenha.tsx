import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { Campo } from '../components/ui';

export default function TrocarSenha() {
  const { recarregarPerfil, sair, perfil } = useAuth();
  const [s1, setS1] = useState('');
  const [s2, setS2] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (s1.length < 6) return setErro('Use pelo menos 6 caracteres.');
    if (s1 !== s2) return setErro('As senhas não conferem.');
    setEnviando(true);
    const { error } = await supabase.auth.updateUser({ password: s1 });
    if (error) { setEnviando(false); return setErro(error.message); }
    await supabase.rpc('senha_trocada');
    await recarregarPerfil();
  }

  return (
    <div className="app">
      <form onSubmit={salvar} className="conteudo" style={{ paddingTop: 48, gap: 16 }}>
        <img src="/logo.png" alt="Cariri Geradores" style={{ height: 48, alignSelf: 'flex-start' }} />
        <h1 style={{ margin: 0, fontSize: 26, fontWeight: 900 }}>Crie sua senha</h1>
        <p className="suave" style={{ margin: 0, fontSize: 14, lineHeight: 1.5 }}>
          Olá{perfil?.nome ? `, ${perfil.nome.split(' ')[0]}` : ''}! Você entrou com uma senha provisória. Escolha uma senha só sua.
        </p>
        <Campo rotulo="Senha nova"><input type="password" value={s1} onChange={(e) => setS1(e.target.value)} autoComplete="new-password" /></Campo>
        <Campo rotulo="Repita a senha"><input type="password" value={s2} onChange={(e) => setS2(e.target.value)} autoComplete="new-password" /></Campo>
        {erro && <div className="aviso erro">{erro}</div>}
        <button className="botao grande" disabled={enviando}>Salvar senha</button>
        <button type="button" className="link-botao" onClick={sair}>Sair</button>
      </form>
    </div>
  );
}
