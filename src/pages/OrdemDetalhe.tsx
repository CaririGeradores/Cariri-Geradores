import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { useDados } from '../lib/dados';
import { data, diariasEntre, num, numeroOS, paraNumero, reais } from '../lib/format';
import { ImagemArquivo, TopoVoltar, mensagemSalvo, useToast } from '../components/ui';

export default function OrdemDetalhe() {
  const { id } = useParams();
  const { dono, pode } = useAuth();
  const { db, salvar } = useDados();
  const nav = useNavigate();
  const { toast, toastEl } = useToast();
  const o = db.ordens.find((x) => x.id === id);
  const c = db.clientes.find((x) => x.id === o?.cliente_id);
  const g = db.geradores.find((x) => x.id === o?.gerador_id);
  const fin = db.ordens_financeiro.find((f) => f.ordem_id === id);
  const visitas = db.visitas.filter((v) => v.ordem_id === id).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const fotos = db.fotos.filter((f) => f.ordem_id === id);
  const [diaria, setDiaria] = useState(fin ? String(fin.diaria) : '');

  if (!o) return <><TopoVoltar titulo="Ordem de serviço" voltar="/ordens" /><div className="conteudo"><div className="aviso erro">OS não encontrada.</div></div></>;
  const aberta = o.status === 'aberta';
  const litros = visitas.reduce((s, v) => s + (v.litros || 0), 0);
  const corStatus = o.status === 'aberta' ? 'var(--verde)' : o.status === 'cancelada' ? 'var(--laranja)' : 'var(--suave)';

  async function cancelar() {
    if (!confirm('Cancelar esta OS? O gerador volta para o pátio.')) return;
    try {
      const r = await salvar(`OS ${numeroOS(o!.numero)} cancelada`, [
        { tipo: 'update', tabela: 'ordens', id: o!.id, dados: { status: 'cancelada', volta: new Date().toISOString() } },
        ...(g ? [{ tipo: 'update' as const, tabela: 'geradores' as const, id: g.id, dados: { status: 'patio' } }] : []),
      ]);
      toast(mensagemSalvo(r, 'OS cancelada'));
      nav('/ordens');
    } catch (e) { toast((e as Error).message); }
  }

  async function salvarFin(dados: Record<string, unknown>, msg: string) {
    try { toast(mensagemSalvo(await salvar(msg, [{ tipo: 'upsert', tabela: 'ordens_financeiro', dados: { ordem_id: o!.id, ...fin, ...dados } }]), msg)); }
    catch (e) { toast((e as Error).message); }
  }

  return (
    <>
      <TopoVoltar titulo={`OS ${numeroOS(o.numero)}`} sub={`${g?.codigo ?? ''} · ${c?.fantasia || c?.nome || ''}`} />
      <div className="conteudo">
        <div className="cartao pilha">
          <div className="entre">
            <b style={{ fontSize: 16 }}>{c?.fantasia || c?.nome}</b>
            <span className="etiqueta" style={{ color: corStatus }}>{o.status === 'aberta' ? 'No cliente' : o.status === 'fechada' ? 'Fechada' : 'Cancelada'}</span>
          </div>
          <span className="pequeno suave">{o.endereco_obra || c?.cidade}</span>
          {o.lat && <a href={`https://maps.google.com/?q=${o.lat},${o.lng}`} target="_blank" rel="noreferrer" className="pequeno">Abrir no mapa</a>}
          <div className="grade-2" style={{ marginTop: 6 }}>
            {[
              ['Gerador', `${g?.codigo ?? '—'} · ${num(g?.kva)} kVA`], ['Saída', data(o.saida, true)],
              ['Previsão de volta', data(o.previsao_volta)], ['Volta', o.volta ? data(o.volta, true) : '—'],
              ['Horímetro saída', `${num(o.horimetro_saida)} h`], ['Horímetro volta', o.horimetro_volta ? `${num(o.horimetro_volta)} h` : '—'],
              ['Diesel colocado', `${num(litros)} L`], ['Termo', o.termo_assinado_em ? 'Assinado' : 'Pendente'],
            ].map(([r, v]) => (
              <span key={r} className="pilha" style={{ gap: 2 }}><span className="pequeno suave">{r}</span><b style={{ fontSize: 14 }}>{v}</b></span>
            ))}
          </div>
        </div>

        {aberta && (
          <div className="grade-2">
            {pode('visita') && <Link to={`/os/${o.id}/visita`} className="botao contorno amarelo">Visita / diesel</Link>}
            {pode('devolucao') && <Link to={`/os/${o.id}/devolucao`} className="botao">Devolução</Link>}
          </div>
        )}
        <Link to={`/os/${o.id}/termo`} className="botao contorno">{o.termo_assinado_em ? 'Ver termo e enviar PDF' : 'Assinar termo de entrega'}</Link>

        {dono && (
          <section className="cartao amarelo pilha-12">
            <span className="rotulo-secao">Financeiro · só você vê</span>
            <div className="com-botao">
              <label className="campo" style={{ flex: 1 }}>Diária (R$)
                <input inputMode="decimal" value={diaria} onChange={(e) => setDiaria(e.target.value)} />
              </label>
              <button className="botao contorno amarelo pequeno" style={{ alignSelf: 'flex-end', minHeight: 48 }}
                onClick={() => salvarFin({ diaria: paraNumero(diaria) }, 'Diária salva')}>Salvar</button>
            </div>
            {fin && (
              <div className="pilha" style={{ gap: 6, fontSize: 14 }}>
                <span className="entre"><span>{fin.diarias ?? diariasEntre(o.saida, o.volta)} diárias × {reais(fin.diaria)}</span><b>{reais((fin.diarias ?? diariasEntre(o.saida, o.volta)) * fin.diaria)}</b></span>
                <span className="entre"><span>Diesel</span><b>{reais(fin.valor_diesel)}</b></span>
                {o.status === 'fechada' && <span className="entre"><b>Total</b><b style={{ color: 'var(--amarelo)', fontSize: 17 }}>{reais(fin.total)}</b></span>}
              </div>
            )}
            {o.status === 'fechada' && fin && (
              <button className={fin.pago ? 'botao contorno' : 'botao'} onClick={() => salvarFin({ pago: !fin.pago, pago_em: fin.pago ? null : new Date().toISOString() }, fin.pago ? 'Marcado como a receber' : 'Pagamento registrado')}>
                {fin.pago ? `Pago em ${data(fin.pago_em)} · desfazer` : 'Marcar como pago'}
              </button>
            )}
          </section>
        )}

        <section className="pilha">
          <h2>Visitas</h2>
          {!visitas.length && <span className="pequeno suave">Nenhuma visita registrada.</span>}
          {visitas.length > 0 && (
            <div className="lista">
              {visitas.map((v) => (
                <div key={v.id} className="entre">
                  <span className="pilha" style={{ gap: 2 }}>
                    <b style={{ fontSize: 13 }}>{data(v.created_at, true)} · {v.tipo === 'abastecer' ? 'Abastecimento' : v.tipo === 'problema' ? 'Problema' : 'Verificação'}</b>
                    {v.obs && <span className="pequeno suave">{v.obs}</span>}
                  </span>
                  <span className="pequeno suave">{num(v.horimetro)} h · {num(v.litros)} L</span>
                </div>
              ))}
            </div>
          )}
        </section>

        {fotos.length > 0 && (
          <section className="pilha">
            <h2>Fotos</h2>
            <div className="grade-3">
              {fotos.map((f) => (
                <figure key={f.id} style={{ margin: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <ImagemArquivo path={f.path} alt={f.tipo ?? 'foto'} style={{ width: '100%', height: 90, objectFit: 'cover', borderRadius: 10 }} />
                  <figcaption className="pequeno suave">{f.tipo}</figcaption>
                </figure>
              ))}
            </div>
          </section>
        )}

        {aberta && pode('cancelar_os') && <button className="botao contorno laranja" onClick={cancelar}>Cancelar OS</button>}
      </div>
      {toastEl}
    </>
  );
}
