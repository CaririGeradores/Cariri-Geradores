import { useState } from 'react';
import { useDados } from '../lib/dados';
import { calcularPeriodo } from '../lib/relatorio';
import { data, hoje, num, numeroOS, reais, NOMES_SERVICO } from '../lib/format';
import { baixarArquivo, paraCsv } from '../lib/servicos';
import { TopoVoltar } from '../components/ui';

function deslocar(dias: number) {
  const d = new Date(); d.setDate(d.getDate() - dias);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}
function mesPassado() {
  const d = new Date(); const ini = new Date(d.getFullYear(), d.getMonth() - 1, 1); const fim = new Date(d.getFullYear(), d.getMonth(), 0);
  const f = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  return [f(ini), f(fim)];
}

export default function Relatorio() {
  const { db } = useDados();
  const [ini, setIni] = useState(hoje().slice(0, 8) + '01');
  const [fim, setFim] = useState(hoje());
  const [aba, setAba] = useState<'Geradores' | 'Clientes' | 'OS' | 'Manutenção'>('Geradores');
  const r = calcularPeriodo(db, ini, fim);
  const atalhos: [string, () => void][] = [
    ['Este mês', () => { setIni(hoje().slice(0, 8) + '01'); setFim(hoje()); }],
    ['Mês passado', () => { const [a, b] = mesPassado(); setIni(a); setFim(b); }],
    ['90 dias', () => { setIni(deslocar(90)); setFim(hoje()); }],
  ];

  function exportar() {
    const linhas = r.ordens.map((o) => {
      const c = db.clientes.find((x) => x.id === o.cliente_id);
      const g = db.geradores.find((x) => x.id === o.gerador_id);
      const f = r.fin(o.id);
      const litros = db.visitas.filter((v) => v.ordem_id === o.id).reduce((s, v) => s + (v.litros || 0), 0);
      return {
        OS: o.numero, Gerador: g?.codigo, Cliente: c?.fantasia || c?.nome, Documento: c?.documento, Saida: data(o.saida), Volta: data(o.volta),
        Diarias_no_periodo: r.diasNoPeriodo(o), Horimetro_saida: o.horimetro_saida, Horimetro_volta: o.horimetro_volta, Diesel_L: litros,
        Diaria: f?.diaria ?? '', Total: f?.total ?? '', Pago: f?.pago ? 'sim' : o.status === 'fechada' ? 'não' : '', Situacao: o.status,
      };
    });
    baixarArquivo(`Relatorio ${ini} a ${fim}.csv`, new Blob([paraCsv(linhas)], { type: 'text/csv;charset=utf-8' }));
  }

  const kpis = [
    ['Ordens de serviço', num(r.ordens.length), `${r.fechadas.length} fechadas no período`],
    ['Diárias', num(r.diarias), r.ordens.length ? `média de ${num(r.diarias / r.ordens.length, 1)} por OS` : ''],
    ['Ocupação da frota', `${Math.round(r.ocupacao * 100)}%`, 'dias alugados ÷ dias'],
    ['Horas trabalhadas', `${num(r.horasTot)} h`, 'pelos horímetros'],
    ['Diesel', `${num(r.litros)} L`, `${r.visitas.filter((v) => v.litros).length} abastecimento${r.visitas.filter((v) => v.litros).length === 1 ? '' : 's'}`],
    ['Manutenção', reais(r.custoManut), `${r.manut.length} serviço${r.manut.length === 1 ? '' : 's'}`],
  ];

  return (
    <>
      <TopoVoltar titulo="Relatório do período" sub="Análise da operação · proprietário" voltar="/painel" />
      <div className="conteudo" style={{ gap: 22 }}>
        <section className="pilha">
          <div className="chips">{atalhos.map(([t, f]) => <button key={t} className="chip" onClick={f}>{t}</button>)}</div>
          <div className="grade-2">
            <label className="campo">De<input type="date" value={ini} onChange={(e) => setIni(e.target.value)} /></label>
            <label className="campo">Até<input type="date" value={fim} onChange={(e) => setFim(e.target.value)} /></label>
          </div>
        </section>

        <section className="grade-2">
          <div style={{ gridColumn: '1 / -1', background: 'var(--amarelo)', color: 'var(--fundo)', borderRadius: 18, padding: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 10 }}>
            <span className="pilha" style={{ gap: 2 }}>
              <span style={{ fontSize: 12, fontWeight: 800, letterSpacing: 1, textTransform: 'uppercase' }}>Faturado</span>
              <b style={{ fontSize: 26, fontWeight: 900 }}>{reais(r.faturado)}</b>
            </span>
            <span style={{ fontSize: 12, fontWeight: 700, textAlign: 'right' }}>Menos manutenção<br /><b style={{ fontSize: 15 }}>{reais(r.faturado - r.custoManut)}</b></span>
          </div>
          {kpis.map(([a, b, c]) => (
            <div key={a} className="numero"><span>{a}</span><b style={{ fontSize: 22 }}>{b}</b><span style={{ fontSize: 11 }}>{c}</span></div>
          ))}
        </section>

        <section className="pilha-12">
          <h2>Detalhamento</h2>
          <div role="tablist" className="grade-4" style={{ background: 'var(--cartao)', border: '1px solid var(--borda)', borderRadius: 12, padding: 4, gap: 4 }}>
            {(['Geradores', 'Clientes', 'OS', 'Manutenção'] as const).map((t) => (
              <button key={t} role="tab" aria-selected={aba === t} onClick={() => setAba(t)}
                style={{ minHeight: 40, border: 0, borderRadius: 9, background: aba === t ? 'var(--amarelo)' : 'transparent', color: aba === t ? 'var(--fundo)' : 'var(--suave2)', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}>{t}</button>
            ))}
          </div>

          {aba === 'Geradores' && (
            <div className="tabela-caixa"><table>
              <thead><tr><th>Gerador</th><th className="dir">Diárias</th><th className="dir">Horas</th><th className="dir">Diesel</th><th className="dir">Ocupação</th><th className="dir">Faturado</th></tr></thead>
              <tbody>
                {r.porGerador.map((x) => (
                  <tr key={x.g.id}><td><b>{x.g.codigo}</b> <span className="suave">{num(x.g.kva)} kVA</span></td><td className="dir">{x.diarias}</td><td className="dir">{num(x.horas)} h</td><td className="dir">{num(x.diesel)} L</td>
                    <td className="dir" style={{ fontWeight: 700, color: x.ocupacao >= 0.6 ? 'var(--verde)' : x.ocupacao < 0.35 ? 'var(--laranja)' : undefined }}>{Math.round(x.ocupacao * 100)}%</td><td className="dir">{reais(x.faturado)}</td></tr>
                ))}
                <tr style={{ fontWeight: 900, color: 'var(--amarelo)' }}><td>Total</td><td className="dir">{r.diarias}</td><td className="dir">{num(r.horasTot)} h</td><td className="dir">{num(r.litros)} L</td><td className="dir">{Math.round(r.ocupacao * 100)}%</td><td className="dir">{reais(r.faturado)}</td></tr>
              </tbody>
            </table></div>
          )}

          {aba === 'Clientes' && (
            <div className="lista">
              {!r.porCliente.length && <span className="pequeno suave">Sem locações no período.</span>}
              {r.porCliente.map((x) => (
                <div key={x.c.id} className="entre">
                  <span className="pilha" style={{ gap: 2, minWidth: 0 }}>
                    <b style={{ fontSize: 14 }}>{x.c.fantasia || x.c.nome}</b>
                    <span className="pequeno suave">{x.os} OS · {x.diarias} diárias · {num(x.diesel)} L</span>
                  </span>
                  <span className="pilha" style={{ gap: 2, alignItems: 'flex-end' }}>
                    <b style={{ fontSize: 13 }}>{reais(x.faturado)}</b>
                    {x.aReceber > 0 && <span className="pequeno" style={{ color: 'var(--amarelo)' }}>{reais(x.aReceber)} a receber</span>}
                  </span>
                </div>
              ))}
            </div>
          )}

          {aba === 'OS' && (
            <div className="tabela-caixa"><table>
              <thead><tr><th>OS</th><th>Gerador</th><th>Cliente</th><th>Período</th><th className="dir">Diárias</th><th className="dir">Total</th><th>Situação</th></tr></thead>
              <tbody>
                {r.ordens.map((o) => {
                  const f = r.fin(o.id);
                  const s = o.status === 'aberta' ? ['No cliente', 'var(--verde)'] : f?.pago ? ['Pago', 'var(--suave)'] : ['A receber', 'var(--amarelo)'];
                  return (
                    <tr key={o.id}><td><b>{numeroOS(o.numero)}</b></td><td>{db.geradores.find((g) => g.id === o.gerador_id)?.codigo}</td>
                      <td>{(() => { const c = db.clientes.find((x) => x.id === o.cliente_id); return c?.fantasia || c?.nome; })()}</td>
                      <td className="suave">{data(o.saida)} {o.volta ? `a ${data(o.volta)}` : '→'}</td><td className="dir">{r.diasNoPeriodo(o)}</td>
                      <td className="dir">{f?.total ? reais(f.total) : '—'}</td><td style={{ color: s[1], fontWeight: 700 }}>{s[0]}</td></tr>
                  );
                })}
              </tbody>
            </table></div>
          )}

          {aba === 'Manutenção' && (
            <div className="lista">
              {!r.manut.length && <span className="pequeno suave">Nenhuma manutenção no período.</span>}
              {r.manut.map((m) => (
                <div key={m.id} className="entre">
                  <span className="pilha" style={{ gap: 2 }}>
                    <b style={{ fontSize: 13 }}>{db.geradores.find((g) => g.id === m.gerador_id)?.codigo} · {m.servicos.map((s) => NOMES_SERVICO[s].toLowerCase()).join(', ')}</b>
                    <span className="pequeno suave">{data(m.created_at)} · {num(m.horimetro)} h{m.quem ? ` · ${m.quem}` : ''}</span>
                  </span>
                  <b style={{ fontSize: 13 }}>{reais(db.custos_manutencao.find((c) => c.manutencao_id === m.id)?.custo ?? 0)}</b>
                </div>
              ))}
            </div>
          )}
        </section>

        <button className="botao contorno amarelo" onClick={exportar}>Baixar planilha do período</button>
        <button className="botao contorno" onClick={() => window.print()}>Imprimir ou salvar em PDF</button>
      </div>
    </>
  );
}
