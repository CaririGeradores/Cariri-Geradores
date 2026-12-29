import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { novoId, useDados, type Operacao } from '../lib/dados';
import { erroAgenda, horaCurta, nomeDoDia } from '../lib/agenda';
import { hoje } from '../lib/format';
import { Campo, Escolha, Icone, TopoVoltar, mensagemSalvo, useToast } from '../components/ui';

export default function AgendaForm() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const { perfil, dono } = useAuth();
  const { db, salvar } = useDados();
  const nav = useNavigate();
  const { toast, toastEl } = useToast();
  const a = db.agendamentos.find((x) => x.id === id);
  const meu = !a || a.created_by === perfil?.id;
  const edita = meu || dono;

  const [dia, setDia] = useState(a?.data ?? params.get('data') ?? hoje());
  const [hora, setHora] = useState(horaCurta(a?.hora ?? null));
  const [descricao, setDescricao] = useState(a?.descricao ?? '');
  const [ligado, setLigado] = useState<'livre' | 'cliente'>(a?.cliente_id ? 'cliente' : 'livre');
  const [clienteId, setClienteId] = useState(a?.cliente_id ?? '');
  const [equipe, setEquipe] = useState(a?.equipe ?? false);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  if (id && !a && !enviando) return <><TopoVoltar titulo="Agendamento" voltar="/agenda" /><div className="conteudo"><div className="aviso erro">Agendamento não encontrado.</div></div></>;

  const clientes = db.clientes.slice().sort((x, y) => (x.fantasia || x.nome).localeCompare(y.fantasia || y.nome));
  const cliente = db.clientes.find((c) => c.id === clienteId);

  async function executar(ops: Operacao[], ok: string) {
    setErro(''); setEnviando(true);
    try {
      const r = await salvar(`Agenda · ${(descricao || a?.descricao || '').slice(0, 40)}`, ops);
      toast(mensagemSalvo(r, ok));
      setTimeout(() => nav('/agenda', { replace: true }), 700);
    } catch (e) { setErro(erroAgenda(e)); setEnviando(false); }
  }

  function gravar() {
    if (!dia) return setErro('Escolha a data.');
    if (!descricao.trim()) return setErro('Escreva a descrição do agendamento.');
    if (ligado === 'cliente' && !clienteId) return setErro('Escolha o cliente ou mude para Livre.');
    const dados = { data: dia, hora: hora || null, descricao: descricao.trim(), cliente_id: ligado === 'cliente' ? clienteId : null, equipe };
    executar([a
      ? { tipo: 'update', tabela: 'agendamentos', id: a.id, dados }
      : { tipo: 'insert', tabela: 'agendamentos', dados: { id: novoId(), ...dados, feito: false, feito_em: null, created_by: perfil!.id } }], 'Agendamento salvo');
  }

  return (
    <>
      <TopoVoltar titulo={a ? 'Agendamento' : 'Novo agendamento'} sub={dia ? nomeDoDia(dia) : undefined} />
      <div className="conteudo">
        {edita ? (
          <section className="cartao form">
            <div className="grade-2">
              <Campo rotulo="Data"><input type="date" value={dia} onChange={(e) => setDia(e.target.value)} /></Campo>
              <Campo rotulo="Hora (opcional)"><input type="time" value={hora} onChange={(e) => setHora(e.target.value)} /></Campo>
            </div>
            <Campo rotulo="Descrição"><textarea rows={3} maxLength={500} value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Ex.: levar o gerador de 55 kVA para a festa" /></Campo>
            <Escolha rotulo="Ligar a um cliente" opcoes={['livre', 'cliente'] as const} valor={ligado} onChange={setLigado} colunas={2} rotulos={{ livre: 'Livre', cliente: 'De um cliente' }} />
            {ligado === 'cliente' && (clientes.length
              ? <Campo rotulo="Cliente"><select value={clienteId} onChange={(e) => setClienteId(e.target.value)}>
                  <option value="">Escolha…</option>
                  {clientes.map((c) => <option key={c.id} value={c.id}>{c.fantasia || c.nome}{c.cidade ? ` · ${c.cidade}` : ''}</option>)}
                </select></Campo>
              : <div className="aviso info">Nenhum cliente cadastrado ainda. Salve como Livre ou <Link to="/clientes/novo?voltar=/agenda/novo">cadastre o cliente</Link>.</div>)}
            <label className="check">
              <span>Mostrar para a equipe<br /><span className="pequeno suave">{equipe ? 'Todos do app veem e podem marcar como feito.' : 'Só você vê este agendamento.'}</span></span>
              <input type="checkbox" checked={equipe} disabled={!meu} onChange={(e) => setEquipe(e.target.checked)} />
            </label>
            {erro && <div className="aviso erro" role="alert">{erro}</div>}
            <button className="botao" disabled={enviando} onClick={gravar}>{Icone.ok} {enviando ? 'Salvando…' : 'Salvar agendamento'}</button>
          </section>
        ) : (
          <section className="cartao pilha">
            <span className="pequeno" style={{ color: 'var(--amarelo)' }}>{[nomeDoDia(a!.data), horaCurta(a!.hora)].filter(Boolean).join(' · ')}</span>
            <b style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{a!.descricao}</b>
            {cliente && <span className="pequeno suave">{cliente.fantasia || cliente.nome}</span>}
            <span className="pequeno suave">Agendamento da equipe. Só quem criou pode mudar.</span>
            {erro && <div className="aviso erro" role="alert">{erro}</div>}
          </section>
        )}
        {a && (
          <button className="botao contorno amarelo" disabled={enviando}
            onClick={() => executar([{ tipo: 'update', tabela: 'agendamentos', id: a.id, dados: { feito: !a.feito, feito_em: a.feito ? null : new Date().toISOString() } }], a.feito ? 'Voltou para a agenda' : 'Marcado como feito')}>
            {a.feito ? 'Voltar para a agenda' : 'Marcar como feito'}
          </button>
        )}
        {a && edita && (
          <button className="botao contorno laranja" disabled={enviando}
            onClick={() => { if (confirm('Excluir este agendamento?')) executar([{ tipo: 'delete', tabela: 'agendamentos', id: a.id }], 'Agendamento excluído'); }}>
            Excluir
          </button>
        )}
      </div>
      {toastEl}
    </>
  );
}
