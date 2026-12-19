import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { useDados } from '../lib/dados';
import { data, numeroOS } from '../lib/format';
import { FaixaOffline, Icone, NavInferior, Topo } from '../components/ui';

export default function Ordens() {
  const { dono, pode } = useAuth();
  const { db } = useDados();
  const filtros = dono ? ['Todas', 'Abertas', 'Fechadas', 'A receber'] : ['Todas', 'Abertas', 'Fechadas'];
  const [filtro, setFiltro] = useState('Abertas');
  const [busca, setBusca] = useState('');

  const situacao = (id: string, status: string) => {
    if (status === 'aberta') return { t: 'No cliente', c: 'var(--verde)' };
    if (status === 'cancelada') return { t: 'Cancelada', c: 'var(--laranja)' };
    if (!dono) return { t: 'Fechada', c: 'var(--suave)' };
    const f = db.ordens_financeiro.find((x) => x.ordem_id === id);
    return f?.pago ? { t: 'Pago', c: 'var(--suave)' } : { t: 'A receber', c: 'var(--amarelo)' };
  };

  const lista = useMemo(() => {
    const t = busca.trim().toLowerCase();
    return db.ordens
      .filter((o) => {
        if (filtro === 'Abertas' && o.status !== 'aberta') return false;
        if (filtro === 'Fechadas' && o.status === 'aberta') return false;
        if (filtro === 'A receber') { const f = db.ordens_financeiro.find((x) => x.ordem_id === o.id); if (o.status !== 'fechada' || f?.pago) return false; }
        if (!t) return true;
        const c = db.clientes.find((x) => x.id === o.cliente_id);
        const g = db.geradores.find((x) => x.id === o.gerador_id);
        return [String(o.numero ?? ''), c?.nome, c?.fantasia, g?.codigo, o.endereco_obra].some((x) => x?.toLowerCase().includes(t));
      })
      .sort((a, b) => b.saida.localeCompare(a.saida));
  }, [db, filtro, busca]);

  const mes = new Date().toISOString().slice(0, 7);
  const doMes = db.ordens.filter((o) => o.saida.slice(0, 7) === mes);
  const aReceber = db.ordens.filter((o) => o.status === 'fechada' && !db.ordens_financeiro.find((f) => f.ordem_id === o.id)?.pago).length;

  return (
    <>
      <Topo />
      <FaixaOffline />
      <main className="conteudo com-nav" style={{ gap: 18 }}>
        <div className="entre" style={{ alignItems: 'flex-end' }}>
          <div className="titulo-pagina"><h1>Ordens</h1><p>{(() => { const m = new Date().toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }); return m[0].toUpperCase() + m.slice(1); })()}</p></div>
          {pode('abrir_os') && <Link to="/os/nova" className="botao pequeno">{Icone.mais} Nova OS</Link>}
        </div>
        <div className="grade-3">
          <div className="numero"><b>{db.ordens.filter((o) => o.status === 'aberta').length}</b><span>Abertas</span></div>
          <div className="numero"><b>{doMes.filter((o) => o.status === 'fechada').length}</b><span>Fechadas no mês</span></div>
          {dono
            ? <div className="numero" style={{ background: 'var(--amarelo-fundo)', borderColor: 'var(--amarelo-borda)' }}><b style={{ color: 'var(--amarelo)' }}>{aReceber}</b><span>A receber</span></div>
            : <div className="numero"><b>{doMes.length}</b><span>OS no mês</span></div>}
        </div>
        <input className="entrada" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar nº da OS, cliente ou gerador" aria-label="Buscar OS" />
        <div role="radiogroup" aria-label="Filtrar ordens" className="chips">
          {filtros.map((f) => <button key={f} role="radio" aria-checked={filtro === f} className="chip" onClick={() => setFiltro(f)}>{f}</button>)}
        </div>
        <section className="pilha">
          {!lista.length && <div className="aviso info">Nenhuma OS aqui.</div>}
          {lista.map((o) => {
            const c = db.clientes.find((x) => x.id === o.cliente_id);
            const g = db.geradores.find((x) => x.id === o.gerador_id);
            const s = situacao(o.id, o.status);
            return (
              <Link key={o.id} to={`/os/${o.id}`} className="cartao" style={{ gap: 6 }}>
                <span className="entre">
                  <b style={{ fontSize: 15, fontWeight: 900 }}>OS {numeroOS(o.numero)} <span className="suave pequeno">· {g?.codigo}</span></b>
                  <span className="etiqueta" style={{ color: s.c }}>{s.t}</span>
                </span>
                <b style={{ fontSize: 14 }}>{c?.fantasia || c?.nome}</b>
                <span className="pequeno suave">{c?.cidade || o.endereco_obra} · {data(o.saida)}{o.volta ? ` a ${data(o.volta)}` : ''}</span>
              </Link>
            );
          })}
        </section>
      </main>
      <NavInferior />
    </>
  );
}
