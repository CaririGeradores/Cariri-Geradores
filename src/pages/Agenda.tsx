import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useDados } from '../lib/dados';
import { atrasado, nomeDoDia, nomeDoMes, porData, somarDias } from '../lib/agenda';
import { hoje } from '../lib/format';
import type { Agendamento } from '../lib/types';
import ItemAgenda from '../components/ItemAgenda';
import { FaixaOffline, Icone, NavInferior, Topo, useToast } from '../components/ui';

const SEMANA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

function mudarMes(mes: string, n: number) {
  const [a, m] = mes.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1 + n, 1)).toISOString().slice(0, 7);
}

export default function Agenda() {
  const { db } = useDados();
  const { toast, toastEl } = useToast();
  const [params, setParams] = useSearchParams();
  const h = hoje();
  const pedido = params.get('dia') ?? '';
  const dia = /^\d{4}-\d{2}-\d{2}$/.test(pedido) ? pedido : '';
  const [mes, setMes] = useState((dia || h).slice(0, 7));
  const [verFeitos, setVerFeitos] = useState(false);
  const escolher = (d: string) => setParams(d ? { dia: d } : {}, { replace: true });

  const porDia = useMemo(() => {
    const m = new Map<string, Agendamento[]>();
    for (const a of db.agendamentos.slice().sort(porData)) m.set(a.data, [...(m.get(a.data) ?? []), a]);
    return m;
  }, [db.agendamentos]);

  const primeiro = new Date(mes + '-01T12:00:00Z').getUTCDay();
  const ultimo = Number(somarDias(mudarMes(mes, 1) + '-01', -1).slice(8));
  const dias = Array.from({ length: ultimo }, (_, i) => `${mes}-${String(i + 1).padStart(2, '0')}`);

  const abertos = db.agendamentos.filter((a) => !a.feito);
  const atrasados = abertos.filter(atrasado).sort(porData);
  const grupos: [string, Agendamento[]][] = dia
    ? [[dia, porDia.get(dia) ?? []]]
    : [...porDia.entries()].filter(([d]) => d >= h).map(([d, l]) => [d, l.filter((a) => !a.feito)] as [string, Agendamento[]]).filter(([, l]) => l.length);
  const feitos = db.agendamentos.filter((a) => a.feito).sort((a, b) => porData(b, a));

  return (
    <>
      <Topo />
      <FaixaOffline />
      <main className="conteudo com-nav">
        <div className="entre" style={{ alignItems: 'flex-end' }}>
          <div className="titulo-pagina"><h1>Agenda</h1><p>{abertos.length === 1 ? '1 agendamento' : `${abertos.length} agendamentos`} por fazer</p></div>
          <Link to={`/agenda/novo${dia ? `?data=${dia}` : ''}`} className="botao pequeno">{Icone.mais} Agendar</Link>
        </div>

        <section className="cartao pilha" aria-label="Calendário">
          <div className="entre">
            <button type="button" className="redondo" aria-label="Mês anterior" onClick={() => setMes(mudarMes(mes, -1))}>{Icone.voltar}</button>
            <b style={{ fontSize: 15 }} aria-live="polite">{nomeDoMes(mes)}</b>
            <button type="button" className="redondo" aria-label="Próximo mês" onClick={() => setMes(mudarMes(mes, 1))} ><span style={{ display: 'inline-flex', transform: 'scaleX(-1)' }}>{Icone.voltar}</span></button>
          </div>
          <div className="mes">
            {SEMANA.map((s, i) => <span key={i} className="sem" aria-hidden="true">{s}</span>)}
            {dias.map((d, i) => {
              const l = porDia.get(d) ?? [];
              const falta = l.filter((a) => !a.feito).length;
              return (
                <button key={d} type="button" className={d === h ? 'hoje' : undefined} aria-pressed={d === dia}
                  aria-label={`${nomeDoDia(d)}${l.length ? `, ${falta ? `${falta} por fazer` : 'tudo feito'}` : ''}`}
                  style={i ? undefined : { gridColumnStart: primeiro + 1 }} onClick={() => escolher(d === dia ? '' : d)}>
                  {i + 1}{l.length > 0 && <i className={falta ? (d < h ? 'atraso' : undefined) : 'feito'} />}
                </button>
              );
            })}
          </div>
        </section>

        {!dia && atrasados.length > 0 && (
          <section className="pilha">
            <h2 style={{ color: 'var(--laranja)' }}>Atrasados</h2>
            <div className="lista">{atrasados.map((a) => <ItemAgenda key={a.id} a={a} comDia avisar={toast} />)}</div>
          </section>
        )}

        {grupos.map(([d, l]) => (
          <section key={d} className="pilha">
            <div className="entre">
              <h2>{nomeDoDia(d)}</h2>
              {dia && <button type="button" className="link-botao" onClick={() => escolher('')}>Ver todos</button>}
            </div>
            {l.length ? <div className="lista">{l.map((a) => <ItemAgenda key={a.id} a={a} avisar={toast} />)}</div>
              : <div className="aviso info">Nada marcado neste dia.</div>}
          </section>
        ))}
        {!dia && !grupos.length && !atrasados.length && <div className="aviso info">Nada marcado. Toque em Agendar para criar o primeiro.</div>}

        {!dia && feitos.length > 0 && (
          <section className="pilha">
            <button type="button" className="botao contorno" aria-expanded={verFeitos} onClick={() => setVerFeitos(!verFeitos)}>
              {verFeitos ? 'Esconder feitos' : `Ver feitos (${feitos.length})`}
            </button>
            {verFeitos && <div className="lista">{feitos.slice(0, 50).map((a) => <ItemAgenda key={a.id} a={a} comDia avisar={toast} />)}</div>}
          </section>
        )}
      </main>
      <NavInferior />
      {toastEl}
    </>
  );
}
