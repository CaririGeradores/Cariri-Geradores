import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { useDados } from '../lib/dados';
import { calcularPeriodo } from '../lib/relatorio';
import { data, hoje, num, numeroOS, reais } from '../lib/format';
import { FaixaOffline, Icone, NavInferior, Topo } from '../components/ui';
import ProximosAgendamentos from '../components/ProximosAgendamentos';

export default function Painel() {
  const { sair } = useAuth();
  const { db } = useDados();
  const ini = hoje().slice(0, 8) + '01';
  const r = calcularPeriodo(db, ini, hoje());
  const ativos = db.geradores.filter((g) => g.ativo);
  const emCampo = ativos.filter((g) => g.status === 'campo').length;
  const maxD = Math.max(1, ...r.porGerador.map((x) => x.diarias));

  const aReceber = db.ordens
    .filter((o) => o.status === 'fechada' && !db.ordens_financeiro.find((f) => f.ordem_id === o.id)?.pago)
    .sort((a, b) => (a.volta ?? '').localeCompare(b.volta ?? ''));

  const atividade = [
    ...db.ordens.map((o) => ({ quando: o.created_at ?? o.saida, quem: o.created_by, texto: `Abriu a OS ${numeroOS(o.numero)} · ${db.geradores.find((g) => g.id === o.gerador_id)?.codigo ?? ''}`, link: `/os/${o.id}` })),
    ...db.visitas.map((v) => ({ quando: v.created_at, quem: v.created_by, texto: `${v.litros ? `Abastecimento de ${num(v.litros)} L` : 'Visita'} · ${db.geradores.find((g) => g.id === db.ordens.find((o) => o.id === v.ordem_id)?.gerador_id)?.codigo ?? ''}`, link: `/os/${v.ordem_id}` })),
    ...db.manutencoes.map((m) => ({ quando: m.created_at, quem: null as string | null | undefined, texto: `Manutenção · ${db.geradores.find((g) => g.id === m.gerador_id)?.codigo ?? ''}`, link: '/manutencao' })),
  ].sort((a, b) => (b.quando ?? '').localeCompare(a.quando ?? '')).slice(0, 6);

  return (
    <>
      <Topo direita={<div className="linha"><Link to="/usuarios" className="botao contorno amarelo pequeno">Proprietário</Link><button className="redondo" aria-label="Sair" onClick={sair}>{Icone.sair}</button></div>} />
      <FaixaOffline />
      <main className="conteudo com-nav">
        <div className="titulo-pagina">
          <h1>Painel geral</h1>
          <p>{(() => { const m = new Date().toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }); return m[0].toUpperCase() + m.slice(1); })()} · só você vê esta tela</p>
        </div>

        <ProximosAgendamentos />

        <section style={{ background: 'var(--amarelo)', color: 'var(--fundo)', borderRadius: 20, padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <span style={{ fontSize: 12, fontWeight: 800, letterSpacing: 1, textTransform: 'uppercase' }}>Faturado no mês</span>
          <b style={{ fontSize: 32, fontWeight: 900, lineHeight: 1.1 }}>{reais(r.faturado)}</b>
          <div style={{ background: 'rgba(11,11,13,.1)', borderRadius: 12, padding: '4px 12px' }}>
            {[['Recebido', r.recebido], ['A receber', r.aReceber], ['Gasto com manutenção', r.custoManut]].map(([k, v], i) => (
              <div key={k as string} className="entre" style={{ padding: '8px 0', borderTop: i ? '1px solid rgba(11,11,13,.15)' : 0, fontSize: 13 }}>
                <span style={{ fontWeight: 700 }}>{k}</span><b>{reais(v as number)}</b>
              </div>
            ))}
          </div>
        </section>

        <div className="grade-2">
          <div className="numero"><span>Frota alugada hoje</span><b>{ativos.length ? Math.round((emCampo / ativos.length) * 100) : 0}%</b><span>{emCampo} de {ativos.length} geradores</span></div>
          <div className="numero"><span>Diárias no mês</span><b>{num(r.diarias)}</b><span>em {r.ordens.length} OS</span></div>
          <div className="numero"><span>Horas trabalhadas</span><b>{num(r.horasTot)}</b><span>no mês</span></div>
          <div className="numero"><span>Diesel no mês</span><b>{num(r.litros)} L</b><span>em {r.visitas.filter((v) => v.litros).length} abastecimento{r.visitas.filter((v) => v.litros).length === 1 ? '' : 's'}</span></div>
        </div>

        <section className="pilha">
          <h2>Dias alugado no mês</h2>
          <div className="cartao pilha">
            {!r.porGerador.length && <span className="pequeno suave">Sem dados ainda.</span>}
            {r.porGerador.map((x) => (
              <div key={x.g.id} style={{ display: 'grid', gridTemplateColumns: '56px minmax(0,1fr) 40px', alignItems: 'center', gap: 10 }}>
                <b style={{ fontSize: 13 }}>{x.g.codigo}</b>
                <span className="barra" style={{ height: 10 }}><span style={{ width: `${(x.diarias / maxD) * 100}%`, background: x.ocupacao >= 0.6 ? 'var(--amarelo)' : '#71717A' }} /></span>
                <span className="pequeno" style={{ textAlign: 'right' }}>{x.diarias} d</span>
              </div>
            ))}
          </div>
        </section>

        <section className="pilha">
          <div className="entre"><h2>A receber</h2><Link to="/ordens" style={{ fontSize: 13, fontWeight: 700, textDecoration: 'none' }}>Ver ordens</Link></div>
          {!aReceber.length && <span className="pequeno suave">Nada pendente.</span>}
          {aReceber.slice(0, 5).map((o) => {
            const c = db.clientes.find((x) => x.id === o.cliente_id);
            const f = db.ordens_financeiro.find((x) => x.ordem_id === o.id);
            const fone = c?.whatsapp?.replace(/\D/g, '');
            const msg = encodeURIComponent(`Olá! Aqui é da ${db.config?.empresa.nome ?? 'Cariri Geradores'}. Segue o valor da locação OS ${numeroOS(o.numero)}: ${reais(f?.total ?? 0)}.`);
            return (
              <div key={o.id} className="cartao entre">
                <Link to={`/os/${o.id}`} className="pilha" style={{ gap: 2, color: 'inherit', textDecoration: 'none', minWidth: 0 }}>
                  <b style={{ fontSize: 14 }}>{c?.fantasia || c?.nome}</b>
                  <span className="pequeno suave">OS {numeroOS(o.numero)} · fechou {data(o.volta)} · {reais(f?.total ?? 0)}</span>
                </Link>
                {fone && <a className="botao contorno amarelo pequeno" href={`https://wa.me/55${fone}?text=${msg}`} target="_blank" rel="noreferrer">Cobrar</a>}
              </div>
            );
          })}
        </section>

        <section className="pilha">
          <h2>O que a equipe fez</h2>
          <div className="lista">
            {!atividade.length && <span className="pequeno suave">Nada ainda.</span>}
            {atividade.map((a, i) => (
              <Link key={i} to={a.link} className="entre" style={{ color: 'inherit', textDecoration: 'none' }}>
                <b style={{ fontSize: 13 }}>{a.texto}</b><span className="pequeno suave">{data(a.quando, true)}</span>
              </Link>
            ))}
          </div>
        </section>

        <section className="pilha" style={{ gap: 8 }}>
          <h2>Administração</h2>
          {[
            ['/relatorio', 'Relatório do período'], ['/usuarios', 'Usuários e permissões'], ['/backup', 'Backup e segurança'],
            ['/configuracao', 'Configurações'], ['/clientes', 'Clientes'], ['/', 'Operação do dia'],
          ].map(([to, t], i) => (
            <Link key={to} to={to} className={`cartao entre${i === 0 ? ' amarelo' : ''}`} style={{ flexDirection: 'row', fontWeight: 800, fontSize: 14, color: i === 0 ? 'var(--amarelo)' : undefined }}>
              {t}<span style={{ color: 'var(--amarelo)' }}>›</span>
            </Link>
          ))}
        </section>
      </main>
      <NavInferior />
    </>
  );
}
