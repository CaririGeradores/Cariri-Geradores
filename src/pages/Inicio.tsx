import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { useDados } from '../lib/dados';
import { corFalta, diasDesde, num, pior, NOMES_SERVICO } from '../lib/format';
import { FaixaOffline, Icone, NavInferior, Topo } from '../components/ui';
import ProximosAgendamentos from '../components/ProximosAgendamentos';

export default function Inicio() {
  const { perfil, sair, pode, dono } = useAuth();
  const { db } = useDados();
  const cfg = db.config;
  const aviso = cfg?.aviso_horas ?? 50;
  const ativos = db.geradores.filter((g) => g.ativo);
  const emCampo = ativos.filter((g) => g.status === 'campo').length;
  const noPatio = ativos.filter((g) => g.status === 'patio').length;
  const emManut = ativos.filter((g) => g.status === 'manutencao').length;

  const alertas = ativos
    .map((g) => ({ g, p: pior(g, cfg) }))
    .filter((x) => x.p.falta <= aviso)
    .sort((a, b) => a.p.falta - b.p.falta);

  const abertas = db.ordens
    .filter((o) => o.status === 'aberta')
    .sort((a, b) => (a.previsao_volta ?? '9999').localeCompare(b.previsao_volta ?? '9999'));

  const agora = new Date();
  const hojeBruto = agora.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  const hojeTxt = hojeBruto[0].toUpperCase() + hojeBruto.slice(1);

  return (
    <>
      <Topo direita={
        <div className="linha">
          {dono && <Link to="/painel" className="botao contorno amarelo pequeno">Painel</Link>}
          <button className="redondo" aria-label="Sair" onClick={sair}>{Icone.sair}</button>
        </div>
      } />
      <FaixaOffline />
      <main className="conteudo com-nav">
        <div className="titulo-pagina">
          <p>{hojeTxt}</p>
          <h1>Olá{perfil?.nome ? `, ${perfil.nome.split(' ')[0]}` : ''}! <span style={{ color: 'var(--amarelo)' }}>Sua frota hoje</span></h1>
        </div>

        <div className="grade-3">
          <div className="numero destaque"><b>{emCampo}</b><span>Em campo</span></div>
          <div className="numero"><b>{noPatio}</b><span>No pátio</span></div>
          <div className="numero"><b style={{ color: emManut ? 'var(--laranja)' : undefined }}>{emManut}</b><span>Manutenção</span></div>
        </div>

        {alertas.slice(0, 3).map(({ g, p }) => (
          <Link key={g.id} to="/manutencao" className={`cartao ${p.falta < 0 ? 'laranja' : 'amarelo'}`}>
            <b style={{ fontSize: 14, color: corFalta(p.falta, aviso) }}>
              {NOMES_SERVICO[p.servico]} {p.falta < 0 ? 'vencida' : 'chegando'} · {g.codigo}
            </b>
            <span style={{ fontSize: 13, color: 'var(--suave2)' }}>
              {num(p.desde)} h desde a última (limite {num(p.intervalo)} h).{p.falta < 0 ? ' Não liberar antes da manutenção.' : ` Faltam ${num(p.falta)} h.`}
            </span>
          </Link>
        ))}

        <ProximosAgendamentos />

        <section className="pilha">
          <div className="entre"><h2>Em campo</h2><Link to="/ordens" style={{ fontSize: 13, fontWeight: 700, textDecoration: 'none' }}>Ver todas</Link></div>
          {!abertas.length && <div className="aviso info">Nenhum gerador em campo agora.</div>}
          {abertas.map((o) => {
            const g = db.geradores.find((x) => x.id === o.gerador_id);
            const c = db.clientes.find((x) => x.id === o.cliente_id);
            const volta = o.previsao_volta && o.previsao_volta <= new Date().toISOString().slice(0, 10);
            return (
              <Link key={o.id} to={`/os/${o.id}`} className="cartao">
                <span className="entre">
                  <span className="linha" style={{ gap: 8 }}>
                    <b style={{ fontSize: 15, fontWeight: 900 }}>{g?.codigo ?? '—'}</b>
                    {g?.kva && <span className="etiqueta" style={{ color: 'var(--suave)', borderColor: 'var(--borda-forte)' }}>{num(g.kva)} kVA</span>}
                  </span>
                  <span className="pequeno" style={{ fontWeight: 700, color: volta ? 'var(--azul)' : 'var(--verde)' }}>{volta ? 'Volta hoje' : 'No cliente'}</span>
                </span>
                <span style={{ fontSize: 14, fontWeight: 700 }}>{c?.fantasia || c?.nome || 'Cliente'}</span>
                <span className="pequeno suave">{o.endereco_obra || c?.cidade || ''}</span>
                <span className="pequeno suave linha" style={{ gap: 16 }}>
                  <span>OS {o.numero ? `#${String(o.numero).padStart(4, '0')}` : '(enviando)'}</span>
                  <span>{diasDesde(o.saida)} dias</span>
                  <span>{num(g?.horimetro)} h</span>
                </span>
              </Link>
            );
          })}
        </section>

        {pode('abrir_os') && (
          <Link to="/os/nova" className="botao grande">{Icone.mais} Nova OS</Link>
        )}
      </main>
      <NavInferior />
    </>
  );
}
