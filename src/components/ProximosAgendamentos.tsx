import { Link } from 'react-router-dom';
import { useDados } from '../lib/dados';
import { atrasado, porData, somarDias } from '../lib/agenda';
import { hoje } from '../lib/format';
import ItemAgenda from './ItemAgenda';
import { Icone, useToast } from './ui';

/** Resumo da agenda no Painel e no Início: atrasados e os próximos 7 dias. */
export default function ProximosAgendamentos() {
  const { db } = useDados();
  const { toast, toastEl } = useToast();
  const limite = somarDias(hoje(), 7);
  const lista = db.agendamentos.filter((a) => !a.feito && a.data <= limite).sort(porData);
  const atrasados = lista.filter(atrasado).length;
  return (
    <section className="pilha">
      <div className="entre"><h2>Agenda</h2><Link to="/agenda" style={{ fontSize: 13, fontWeight: 700, textDecoration: 'none' }}>Ver agenda</Link></div>
      {atrasados > 0 && <div className="aviso erro">{atrasados === 1 ? '1 agendamento atrasado.' : `${atrasados} agendamentos atrasados.`} Marque como feito ou mude a data.</div>}
      {lista.length ? (
        <div className="lista">{lista.slice(0, 4).map((a) => <ItemAgenda key={a.id} a={a} comDia avisar={toast} />)}</div>
      ) : <div className="aviso info">Nada marcado para os próximos 7 dias.</div>}
      {lista.length > 4 && <Link to="/agenda" className="pequeno">Mais {lista.length - 4} até a próxima semana</Link>}
      <Link to="/agenda/novo" className="botao contorno amarelo">{Icone.mais} Agendar</Link>
      {toastEl}
    </section>
  );
}
