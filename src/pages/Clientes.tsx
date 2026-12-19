import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { useDados } from '../lib/dados';
import { Icone, TopoVoltar } from '../components/ui';

export default function Clientes() {
  const { pode } = useAuth();
  const { db } = useDados();
  const [busca, setBusca] = useState('');
  const t = busca.trim().toLowerCase();
  const lista = db.clientes
    .filter((c) => !t || [c.nome, c.fantasia, c.documento, c.cidade].some((x) => x?.toLowerCase().includes(t)))
    .sort((a, b) => (a.fantasia || a.nome).localeCompare(b.fantasia || b.nome));

  return (
    <>
      <TopoVoltar titulo="Clientes" sub={`${db.clientes.length} cadastrados`} voltar="/geradores" />
      <div className="conteudo">
        {pode('cad_clientes') && <Link to="/clientes/novo" className="botao">{Icone.mais} Novo cliente</Link>}
        <input className="entrada" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Nome, CPF/CNPJ ou cidade" aria-label="Buscar cliente" />
        <section className="pilha">
          {!lista.length && <div className="aviso info">Nenhum cliente encontrado.</div>}
          {lista.map((c) => {
            const os = db.ordens.filter((o) => o.cliente_id === c.id);
            const abertas = os.filter((o) => o.status === 'aberta').length;
            return (
              <Link key={c.id} to={`/clientes/${c.id}`} className="cartao" style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <span className="pilha" style={{ gap: 2, flex: 1, minWidth: 0 }}>
                  <b style={{ fontSize: 15 }}>{c.fantasia || c.nome}</b>
                  <span className="pequeno suave">{c.cidade || c.documento || '—'} · {os.length} locaç{os.length === 1 ? 'ão' : 'ões'}</span>
                </span>
                <span className="pequeno" style={{ fontWeight: 800, color: abertas ? 'var(--verde)' : 'var(--suave)' }}>{abertas ? `${abertas} OS aberta${abertas > 1 ? 's' : ''}` : 'Sem OS'}</span>
              </Link>
            );
          })}
        </section>
      </div>
    </>
  );
}
