import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { novoId, useDados, type Operacao } from '../lib/dados';
import { corFalta, data, num, paraNumero, pior, rotuloStatusGerador, NOMES_SERVICO, SERVICOS, reais } from '../lib/format';
import type { Servico } from '../lib/types';
import { Campo, FaixaOffline, Icone, NavInferior, Topo, mensagemSalvo, useToast } from '../components/ui';

export default function Manutencao() {
  const { dono, pode } = useAuth();
  const { db, salvar } = useDados();
  const { toast, toastEl } = useToast();
  const cfg = db.config;
  const aviso = cfg?.aviso_horas ?? 50;
  const frota = db.geradores.filter((g) => g.ativo).map((g) => ({ g, p: pior(g, cfg) })).sort((a, b) => a.p.falta - b.p.falta);
  const vencidas = frota.filter((x) => x.p.falta < 0).length;
  const perto = frota.filter((x) => x.p.falta >= 0 && x.p.falta <= aviso).length;

  const [sel, setSel] = useState<string>('');
  const [feitos, setFeitos] = useState<Servico[]>(['oleo', 'filtro_oleo']);
  const [horimetro, setHorimetro] = useState('');
  const [custo, setCusto] = useState('');
  const [quem, setQuem] = useState('');
  const [enviando, setEnviando] = useState(false);
  const g = db.geradores.find((x) => x.id === sel);

  async function registrar() {
    if (!g) return;
    if (!feitos.length) return toast('Marque o que foi feito.');
    setEnviando(true);
    const hor = paraNumero(horimetro) || g.horimetro;
    const mid = novoId();
    const ultimas = { ...g.ultimas };
    feitos.forEach((s) => { ultimas[s] = hor; });
    const ops: Operacao[] = [
      { tipo: 'insert', tabela: 'manutencoes', dados: { id: mid, gerador_id: g.id, servicos: feitos, horimetro: hor, quem: quem || null } },
      { tipo: 'update', tabela: 'geradores', id: g.id, dados: { ultimas, horimetro: Math.max(hor, g.horimetro), ...(g.status === 'manutencao' ? { status: 'patio' } : {}) } },
    ];
    if (dono && custo) ops.push({ tipo: 'insert', tabela: 'custos_manutencao', dados: { manutencao_id: mid, custo: paraNumero(custo) } });
    try {
      const r = await salvar(`Manutenção · ${g.codigo}`, ops);
      toast(mensagemSalvo(r, `${g.codigo} liberado`));
      setSel(''); setHorimetro(''); setCusto(''); setQuem('');
    } catch (e) { toast((e as Error).message); }
    setEnviando(false);
  }

  const ultimas = db.manutencoes.slice().sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 8);

  return (
    <>
      <Topo direita={(pode('config_manutencao') || dono) ? <Link to="/configuracao" className="redondo" aria-label="Configurar manutenção">{Icone.engrenagem}</Link> : undefined} />
      <FaixaOffline />
      <main className="conteudo com-nav">
        <div className="titulo-pagina"><h1>Manutenção</h1><p>Óleo a cada {num(cfg?.intervalos.oleo ?? 250)} h (padrão) · aviso {num(aviso)} h antes</p></div>
        <div className="grade-3">
          <div className="numero" style={{ background: 'var(--laranja-fundo)', borderColor: 'var(--laranja-borda)' }}><b style={{ color: 'var(--laranja)' }}>{vencidas}</b><span>Vencida</span></div>
          <div className="numero" style={{ background: 'var(--amarelo-fundo)', borderColor: 'var(--amarelo-borda)' }}><b style={{ color: 'var(--amarelo)' }}>{perto}</b><span>Até {num(aviso)} h</span></div>
          <div className="numero"><b>{frota.length - vencidas - perto}</b><span>Em dia</span></div>
        </div>

        <section className="pilha">
          <h2>Frota por horas</h2>
          {!frota.length && <div className="aviso info">Cadastre os geradores para acompanhar a manutenção.</div>}
          {frota.map(({ g: x, p }) => {
            const cor = corFalta(p.falta, aviso);
            return (
              <button key={x.id} type="button" className="opcao" aria-pressed={sel === x.id} onClick={() => { setSel(sel === x.id ? '' : x.id); setHorimetro(String(x.horimetro)); }}
                style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8, borderColor: sel === x.id ? 'var(--amarelo)' : undefined, background: sel === x.id ? 'var(--amarelo-fundo)' : undefined }}>
                <span className="entre">
                  <b style={{ fontSize: 15, fontWeight: 900 }}>{x.codigo} <span className="pequeno suave">· {num(x.kva)} kVA · {rotuloStatusGerador(x.status)}</span></b>
                  <span className="pequeno" style={{ fontWeight: 800, color: cor }}>{p.falta < 0 ? `Vencida há ${num(-p.falta)} h` : p.falta <= aviso ? `Faltam ${num(p.falta)} h` : 'Em dia'}</span>
                </span>
                <span className="barra"><span style={{ width: `${Math.min(100, (p.desde / p.intervalo) * 100)}%`, background: cor }} /></span>
                <span className="pequeno suave">{NOMES_SERVICO[p.servico]}: {num(p.desde)} h desde a última · horímetro {num(x.horimetro)} h</span>
              </button>
            );
          })}
        </section>

        {g && pode('manutencao') && (
          <section className="cartao form" aria-label="Registrar manutenção">
            <span className="rotulo-secao">Registrar manutenção</span>
            <b style={{ fontSize: 18 }}>{g.codigo} · {num(g.kva)} kVA</b>
            <div className="pilha" style={{ gap: 6 }}>
              <span style={{ fontSize: 13, fontWeight: 700 }}>O que foi feito</span>
              <div className="chips">
                {SERVICOS.map((s) => (
                  <button key={s} type="button" className="chip" aria-pressed={feitos.includes(s)}
                    onClick={() => setFeitos(feitos.includes(s) ? feitos.filter((x) => x !== s) : [...feitos, s])}>{NOMES_SERVICO[s]}</button>
                ))}
              </div>
            </div>
            <div className="grade-2">
              <Campo rotulo="Horímetro"><input inputMode="decimal" value={horimetro} onChange={(e) => setHorimetro(e.target.value)} /></Campo>
              {dono ? <Campo rotulo="Custo (R$)"><input inputMode="decimal" value={custo} onChange={(e) => setCusto(e.target.value)} placeholder="0,00" /></Campo> : <span />}
            </div>
            <Campo rotulo="Quem fez"><input value={quem} onChange={(e) => setQuem(e.target.value)} placeholder="Nome do mecânico ou oficina" /></Campo>
            <button className="botao" disabled={enviando} onClick={registrar}>{Icone.ok} Registrar e liberar gerador</button>
          </section>
        )}

        <section className="pilha">
          <h2>Últimas manutenções</h2>
          {!ultimas.length && <span className="pequeno suave">Nenhuma registrada ainda.</span>}
          {ultimas.length > 0 && (
            <div className="lista">
              {ultimas.map((m) => {
                const gg = db.geradores.find((x) => x.id === m.gerador_id);
                const c = db.custos_manutencao.find((x) => x.manutencao_id === m.id);
                return (
                  <div key={m.id} className="entre">
                    <span className="pilha" style={{ gap: 2 }}>
                      <b style={{ fontSize: 13 }}>{gg?.codigo} · {m.servicos.map((s) => NOMES_SERVICO[s].toLowerCase()).join(', ')}</b>
                      <span className="pequeno suave">{num(m.horimetro)} h{m.quem ? ` · ${m.quem}` : ''}{dono && c ? ` · ${reais(c.custo)}` : ''}</span>
                    </span>
                    <span className="pequeno suave">{data(m.created_at)}</span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>
      <NavInferior />
      {toastEl}
    </>
  );
}
