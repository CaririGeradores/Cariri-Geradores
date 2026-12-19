import { useEffect, useState } from 'react';
import { supabase, loginParaEmail } from '../lib/supabase';
import { mascaraCelular } from '../lib/format';
import { Campo } from '../components/ui';

type Modo = 'entrar' | 'primeiro' | 'recuperar';

export default function Login() {
  const [modo, setModo] = useState<Modo>('entrar');
  const [semDono, setSemDono] = useState(false);
  const [login, setLogin] = useState('');
  const [senha, setSenha] = useState('');
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [erro, setErro] = useState('');
  const [ok, setOk] = useState('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    supabase.rpc('existe_proprietario').then(({ data, error }) => {
      if (!error && data === false) { setSemDono(true); setModo('primeiro'); }
    });
  }, []);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setErro(''); setEnviando(true);
    const { error } = await supabase.auth.signInWithPassword({ email: loginParaEmail(login), password: senha });
    setEnviando(false);
    if (error) setErro(navigator.onLine ? 'Celular ou senha incorretos.' : 'Sem internet. Para entrar a primeira vez precisa de sinal.');
  }

  async function criarDono(e: React.FormEvent) {
    e.preventDefault();
    setErro(''); setEnviando(true);
    const { data, error } = await supabase.auth.signUp({ email: email.trim().toLowerCase(), password: senha, options: { data: { nome } } });
    setEnviando(false);
    if (error) return setErro(error.message.includes('Password') ? 'A senha precisa ter pelo menos 6 caracteres.' : error.message);
    if (!data.session) { setOk('Conta criada. Abra o link de confirmação que chegou no seu e-mail e depois entre aqui.'); setModo('entrar'); setLogin(email); }
  }

  async function recuperar(e: React.FormEvent) {
    e.preventDefault();
    setErro(''); setOk(''); setEnviando(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: window.location.origin });
    setEnviando(false);
    if (error) setErro(error.message); else setOk('Pronto. Abra o link que chegou no seu e-mail para criar a senha nova.');
  }

  return (
    <div className="app">
      <div className="conteudo" style={{ justifyContent: 'center', gap: 32, paddingTop: 32 }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
          <img src="/logo.png" alt="Cariri Geradores" style={{ height: 72 }} />
          <span className="rotulo-secao" style={{ letterSpacing: 2 }}>Controle de frota e OS</span>
        </div>

        {modo === 'entrar' && (
          <form onSubmit={entrar} className="pilha-12">
            <h1 style={{ margin: 0, fontSize: 26, fontWeight: 900 }}>Entrar</h1>
            <Campo rotulo="Celular ou e-mail">
              <input value={login} onChange={(e) => setLogin(/[a-z@]/i.test(e.target.value) ? e.target.value : mascaraCelular(e.target.value))}
                inputMode="email" autoComplete="username" placeholder="(88) 9 0000-0000" required />
            </Campo>
            <Campo rotulo="Senha">
              <input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="current-password" required />
            </Campo>
            {erro && <div className="aviso erro">{erro}</div>}
            {ok && <div className="aviso ok">{ok}</div>}
            <button className="botao grande" disabled={enviando}>{enviando ? 'Entrando…' : 'Entrar'}</button>
            <button type="button" className="link-botao" onClick={() => { setModo('recuperar'); setErro(''); }}>Esqueci minha senha</button>
          </form>
        )}

        {modo === 'recuperar' && (
          <form onSubmit={recuperar} className="pilha-12">
            <h1 style={{ margin: 0, fontSize: 26, fontWeight: 900 }}>Esqueceu a senha?</h1>
            <div className="aviso info">
              <b style={{ color: 'var(--texto)' }}>Operador:</b> peça ao proprietário. Ele gera uma senha provisória na tela de usuários.
            </div>
            <Campo rotulo="Proprietário: seu e-mail">
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="voce@email.com" />
            </Campo>
            {erro && <div className="aviso erro">{erro}</div>}
            {ok && <div className="aviso ok">{ok}</div>}
            <button className="botao grande" disabled={enviando}>Enviar link de recuperação</button>
            <button type="button" className="link-botao" onClick={() => setModo('entrar')}>Voltar para o login</button>
          </form>
        )}

        {modo === 'primeiro' && (
          <form onSubmit={criarDono} className="pilha-12">
            <h1 style={{ margin: 0, fontSize: 24, fontWeight: 900 }}>Primeiro acesso</h1>
            <p className="suave" style={{ margin: 0, fontSize: 14, lineHeight: 1.5 }}>Crie a conta do proprietário. Depois, pelo app, você cria o login dos operadores.</p>
            <Campo rotulo="Seu nome"><input value={nome} onChange={(e) => setNome(e.target.value)} required /></Campo>
            <Campo rotulo="Seu e-mail (para recuperar a senha)"><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></Campo>
            <Campo rotulo="Senha (mínimo 6)"><input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} minLength={6} required /></Campo>
            {erro && <div className="aviso erro">{erro}</div>}
            <button className="botao grande" disabled={enviando}>Criar conta do proprietário</button>
            {!semDono && <button type="button" className="link-botao" onClick={() => setModo('entrar')}>Já tenho conta</button>}
          </form>
        )}
      </div>
    </div>
  );
}
