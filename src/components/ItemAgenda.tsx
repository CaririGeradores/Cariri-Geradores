import { Link } from 'react-router-dom';
import { useDados } from '../lib/dados';
import { atrasado, erroAgenda, horaCurta, nomeDoDia } from '../lib/agenda';
import type { Agendamento } from '../lib/types';
import { Icone, mensagemSalvo } from './ui';

export default function ItemAgenda({ a, comDia, avisar }: { a: Agendamento; comDia?: boolean; avisar: (m: string) => void }) {
  const { db, salvar } = useDados();
  const c = db.clientes.find((x) => x.id === a.cliente_id);
  const atraso = atrasado(a);

  async function marcar() {
    const feito = !a.feito;
    try {
      const r = await salvar(`Agenda · ${a.descricao.slice(0, 40)}`, [
        { tipo: 'update', tabela: 'agendamentos', id: a.id, dados: { feito, feito_em: feito ? new Date().toISOString() : null } },
      ]);
      avisar(mensagemSalvo(r, feito ? 'Marcado como feito' : 'Voltou para a agenda'));
    } catch (e) { avisar(erroAgenda(e)); }
  }

  const quando = [comDia ? nomeDoDia(a.data) : '', horaCurta(a.hora)].filter(Boolean).join(' · ');
  return (
    <div className={`compromisso${a.feito ? ' feito' : ''}`}>
      <button type="button" role="checkbox" aria-checked={a.feito} aria-label={`Feito: ${a.descricao}`} className="marcar" onClick={marcar}><span>{Icone.ok}</span></button>
      <Link to={`/agenda/${a.id}`}>
        {quando && <span className="pequeno" style={{ fontWeight: 800, color: atraso ? 'var(--laranja)' : 'var(--amarelo)' }}>{quando}</span>}
        <span className="texto">{a.descricao}</span>
        {(c || a.equipe) && <span className="pequeno suave">{[c && (c.fantasia || c.nome), a.equipe && 'Equipe'].filter(Boolean).join(' · ')}</span>}
      </Link>
    </div>
  );
}
