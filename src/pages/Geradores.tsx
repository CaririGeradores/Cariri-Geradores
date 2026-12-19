import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { useDados } from '../lib/dados';
import { num, rotuloStatusGerador } from '../lib/format';
import { FaixaOffline, Icone, NavInferior, Topo } from '../components/ui';

const CORES = { campo: 'var(--verde)', patio: 'var(--azul)', manutencao: 'var(--laranja)' };

export default function Geradores() {
  const { pode } = useAuth();
  const { db } = useDados();
  const [filtro, setFiltro] = useState<'todos' | 'campo' | 'patio' | 'manutencao'>('todos');
  const [busca, setBusca] = useState('');
  const t = busca.trim().toLowerCase();
  const lista = db.geradores
    .filter((g) => g.ativo && (filtro === 'todos' || g.status === filtro))
    .filter((g) => !t || [g.codigo, g.marca, g.modelo, String(g.kva)].some((x) => x?.toLowerCase().includes(t)))
    .sort((a, b) => a.codigo.localeCompare(b.codigo, 'pt-BR', { numeric: true }));

  return (
    <>
      <Topo direita={<Link to="/clientes" className="botao contorno pequeno">Clientes</Link>} />
      <FaixaOffline />
      <main className="conteudo com-nav" style={{ gap: 18 }}>
        <div className="entre" style={{ alignItems: 'flex-end' }}>
          <div className="titulo-pagina"><h1>Geradores</h1><p>{db.geradores.filter((g) => g.ativo).length} na frota</p></div>
          {pode('cad_geradores') && <Link to="/geradores/novo" className="botao pequeno">{Icone.mais} Novo</Link>}
        </div>
        <input className="entrada" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Código, potência ou marca" aria-label="Buscar gerador" />
        <div role="radiogroup" aria-label="Filtrar" className="chips">
          {(['todos', 'campo', 'patio', 'manutencao'] as const).map((f) => (
            <button key={f} role="radio" aria-checked={filtro === f} className="chip" onClick={() => setFiltro(f)}>
              {f === 'todos' ? 'Todos' : rotuloStatusGerador(f)}
            </button>
          ))}
        </div>
        <section className="pilha">
          {!lista.length && <div className="aviso info">{db.geradores.length ? 'Nenhum gerador nesse filtro.' : 'Cadastre o primeiro gerador no botão Novo.'}</div>}
          {lista.map((g) => (
            <Link key={g.id} to={`/geradores/${g.id}`} className="cartao" style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <span style={{ flex: 'none', width: 48, height: 48, borderRadius: 12, background: 'var(--campo)', border: '1px solid var(--borda)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                <b style={{ fontSize: 14, lineHeight: 1 }}>{num(g.kva)}</b><span style={{ fontSize: 9, fontWeight: 700, color: 'var(--suave)' }}>kVA</span>
              </span>
              <span className="pilha" style={{ gap: 2, flex: 1, minWidth: 0 }}>
                <b style={{ fontSize: 15, fontWeight: 900 }}>{g.codigo}</b>
                <span className="pequeno suave">{[g.marca, g.modelo].filter(Boolean).join(' ') || '—'} · {num(g.horimetro)} h</span>
              </span>
              <span className="etiqueta" style={{ color: CORES[g.status] }}>{rotuloStatusGerador(g.status)}</span>
            </Link>
          ))}
        </section>
      </main>
      <NavInferior />
    </>
  );
}
