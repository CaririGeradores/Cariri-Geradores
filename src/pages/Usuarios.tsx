import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { useDados } from '../lib/dados';
import { data, mascaraCelular } from '../lib/format';
import { chamarAdmin } from '../lib/servicos';
import type { Perfil, Permissoes } from '../lib/types';
import { Campo, Escolha, TopoVoltar, useToast } from '../components/ui';

const PERMS: [keyof Permissoes, string, 'op' | 'adm'][] = [
  ['abrir_os', 'Abrir OS e liberar saída', 'op'],
  ['visita', 'Registrar visita e abastecimento', 'op'],
  ['devolucao', 'Registrar devolução', 'op'],
  ['manutencao', 'Registrar manutenção', 'op'],
  ['cad_clientes', 'Cadastrar clientes', 'op'],
  ['cad_geradores', 'Cadastrar e editar geradores', 'op'],
  ['config_manutencao', 'Mudar intervalos de manutenção', 'adm'],
  ['cancelar_os', 'Cancelar OS', 'adm'],
];
const PADRAO: Permissoes = { abrir_os: true, visita: true, devolucao: true, manutencao: true, cad_clientes: true, cad_geradores: false, config_manutencao: false, cancelar_os: false };

export default function Usuarios() {
  const { perfil: eu } = useAuth();
  const { online } = useDados();
  const { toast, toastEl } = useToast();
  const [usuarios, setUsuarios] = useState<Perfil[]>([]);
  const [nome, setNome] = useState('');
  const [celular, setCelular] = useState('');
  const [papel, setPapel] = useState<'operador' | 'proprietario'>('operador');
  const [perms, setPerms] = useState<Permissoes>(PADRAO);
  const [aberto, setAberto] = useState('');
  const [senhaNova, setSenhaNova] = useState<{ nome: string; celular: string; senha: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const carregar = useCallback(async () => {
    const { data: d } = await supabase.from('profiles').select('*').order('created_at');
    if (d) setUsuarios(d as Perfil[]);
  }, []);
  useEffect(() => { carregar(); }, [carregar]);

  async function criar() {
    if (!nome.trim() || celular.replace(/\D/g, '').length < 10) return toast('Preencha nome e celular com DDD.');
    setOcupado(true);
    try {
      const r = await chamarAdmin({ acao: 'criar', nome: nome.trim(), celular, papel, permissoes: perms });
      setSenhaNova({ nome: nome.trim(), celular, senha: r.senha! });
      setNome(''); setCelular(''); setPerms(PADRAO); setPapel('operador');
      await carregar();
    } catch (e) { toast((e as Error).message); }
    setOcupado(false);
  }

  async function redefinir(u: Perfil) {
    if (!confirm(`Gerar senha provisória para ${u.nome}? A senha atual dele para de funcionar.`)) return;
    setOcupado(true);
    try { const r = await chamarAdmin({ acao: 'redefinir', user_id: u.id }); setSenhaNova({ nome: u.nome, celular: u.celular ?? '', senha: r.senha! }); await carregar(); }
    catch (e) { toast((e as Error).message); }
    setOcupado(false);
  }

  async function bloquear(u: Perfil) {
    const acao = u.ativo ? 'bloquear' : 'desbloquear';
    if (u.ativo && !confirm(`Bloquear o acesso de ${u.nome}? Ele não consegue mais entrar, em nenhum celular.`)) return;
    setOcupado(true);
    try { await chamarAdmin({ acao, user_id: u.id }); toast(u.ativo ? 'Acesso bloqueado' : 'Acesso liberado'); await carregar(); }
    catch (e) { toast((e as Error).message); }
    setOcupado(false);
  }

  async function salvarPerms(u: Perfil, p: Permissoes) {
    setUsuarios((l) => l.map((x) => (x.id === u.id ? { ...x, permissoes: p } : x)));
    const { error } = await supabase.from('profiles').update({ permissoes: p }).eq('id', u.id);
    if (error) toast(error.message);
  }

  const zap = senhaNova && `https://wa.me/55${senhaNova.celular.replace(/\D/g, '')}?text=${encodeURIComponent(`Olá, ${senhaNova.nome.split(' ')[0]}! Seu acesso ao app da Cariri Geradores:\n\nLink: ${window.location.origin}\nLogin: seu celular\nSenha provisória: ${senhaNova.senha}\n\nNo primeiro acesso você cria sua senha.`)}`;

  return (
    <>
      <TopoVoltar titulo="Usuários e permissões" sub="Só o proprietário mexe aqui" voltar="/painel" />
      <div className="conteudo" style={{ gap: 24 }}>
        {!online && <div className="aviso erro">Para mexer em usuários precisa de internet.</div>}

        {senhaNova && (
          <div className="cartao amarelo pilha">
            <span className="pequeno" style={{ color: 'var(--amarelo)', fontWeight: 800 }}>Senha provisória de {senhaNova.nome}</span>
            <b style={{ fontSize: 30, letterSpacing: 5 }}>{senhaNova.senha.replace(/(\d{3})(\d{3})/, '$1 $2')}</b>
            <span className="pequeno" style={{ color: 'var(--suave2)', lineHeight: 1.4 }}>Ele entra com o celular e essa senha, e cria uma nova no primeiro acesso. Anote: ela não aparece de novo.</span>
            <div className="grade-2">
              <a className="botao pequeno" href={zap!} target="_blank" rel="noreferrer">Enviar pelo WhatsApp</a>
              <button className="botao contorno pequeno" onClick={() => setSenhaNova(null)}>Fechar</button>
            </div>
          </div>
        )}

        <section className="pilha">
          <span className="rotulo-secao">Quem acessa</span>
          {usuarios.map((u) => {
            const dono = u.papel === 'proprietario';
            const sou = u.id === eu?.id;
            return (
              <div key={u.id} className="cartao pilha" style={{ opacity: u.ativo ? 1 : 0.7 }}>
                <div className="linha" style={{ gap: 12 }}>
                  <span style={{ flex: 'none', width: 44, height: 44, borderRadius: 22, background: dono ? 'var(--amarelo)' : '#1E2A3A', color: dono ? 'var(--fundo)' : 'var(--azul)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900 }}>
                    {(u.nome || '?').slice(0, 1).toUpperCase()}
                  </span>
                  <span className="pilha" style={{ gap: 2, flex: 1, minWidth: 0 }}>
                    <b style={{ fontSize: 15 }}>{u.nome || 'Sem nome'}{sou ? ' (você)' : ''}</b>
                    <span className="pequeno suave">{u.celular ? mascaraCelular(u.celular) : ''}{u.ultimo_acesso ? ` · último acesso ${data(u.ultimo_acesso, true)}` : ' · ainda não entrou'}</span>
                  </span>
                  <span className="etiqueta" style={{ color: !u.ativo ? 'var(--laranja)' : dono ? 'var(--amarelo)' : 'var(--azul)' }}>{!u.ativo ? 'Bloqueado' : dono ? 'Proprietário' : 'Operador'}</span>
                </div>
                {!sou && (
                  <div className="grade-3" style={{ gap: 6 }}>
                    {!dono && <button className="botao contorno pequeno" onClick={() => setAberto(aberto === u.id ? '' : u.id)}>Permissões</button>}
                    <button className="botao contorno pequeno" disabled={ocupado || !online} onClick={() => redefinir(u)}>Nova senha</button>
                    <button className={`botao contorno pequeno ${u.ativo ? 'laranja' : 'amarelo'}`} disabled={ocupado || !online} onClick={() => bloquear(u)}>{u.ativo ? 'Bloquear' : 'Liberar'}</button>
                  </div>
                )}
                {aberto === u.id && (
                  <div className="lista" style={{ padding: 0 }}>
                    {PERMS.map(([k, r]) => (
                      <label key={k} className="check" style={{ padding: '0 14px' }}>{r}
                        <input type="checkbox" checked={Boolean(u.permissoes?.[k])} onChange={(e) => salvarPerms(u, { ...u.permissoes, [k]: e.target.checked })} />
                      </label>
                    ))}
                    <span className="pequeno suave" style={{ padding: '10px 14px' }}>Valores, faturamento, painel e usuários ficam sempre só com o proprietário.</span>
                  </div>
                )}
              </div>
            );
          })}
        </section>

        <section className="cartao form" aria-label="Novo usuário">
          <span className="rotulo-secao">Novo usuário</span>
          <Campo rotulo="Nome"><input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome do funcionário" /></Campo>
          <Campo rotulo="Celular (vira o login)"><input type="tel" value={celular} onChange={(e) => setCelular(mascaraCelular(e.target.value))} placeholder="(88) 9 0000-0000" /></Campo>
          <div className="pilha" style={{ gap: 6 }}>
            <span style={{ fontSize: 13, fontWeight: 700 }}>Perfil</span>
            <Escolha rotulo="Perfil" opcoes={['operador', 'proprietario'] as const} valor={papel} onChange={setPapel} colunas={2} rotulos={{ operador: 'Operador', proprietario: 'Proprietário' }} />
          </div>
          {papel === 'operador' ? (
            <div className="lista" style={{ padding: 0 }}>
              {PERMS.map(([k, r]) => (
                <label key={k} className="check" style={{ padding: '0 14px', color: perms[k] ? undefined : 'var(--suave)' }}>{r}
                  <input type="checkbox" checked={Boolean(perms[k])} onChange={(e) => setPerms({ ...perms, [k]: e.target.checked })} />
                </label>
              ))}
            </div>
          ) : <div className="aviso info">Proprietário vê e faz tudo, inclusive financeiro e usuários.</div>}
          <button className="botao" disabled={ocupado || !online} onClick={criar}>Criar usuário e gerar senha</button>
        </section>
      </div>
      {toastEl}
    </>
  );
}
