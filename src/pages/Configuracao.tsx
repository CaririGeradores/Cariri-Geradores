import { useState } from 'react';
import { useAuth } from '../lib/auth';
import { useDados, type Operacao } from '../lib/dados';
import { NOMES_SERVICO, SERVICOS, num, paraNumero } from '../lib/format';
import type { Config, Servico } from '../lib/types';
import { Campo, TopoVoltar, mensagemSalvo, useToast } from '../components/ui';

function Passo({ valor, onChange, passo = 25, rotulo }: { valor: number; onChange: (n: number) => void; passo?: number; rotulo: string }) {
  return (
    <span className="linha" style={{ gap: 6, flex: 'none' }}>
      <button type="button" className="redondo" style={{ borderRadius: 10, width: 40, height: 40 }} aria-label={`Diminuir ${rotulo}`} onClick={() => onChange(Math.max(passo, valor - passo))}>−</button>
      <b style={{ minWidth: 64, textAlign: 'center' }}>{num(valor)} h</b>
      <button type="button" className="redondo" style={{ borderRadius: 10, width: 40, height: 40 }} aria-label={`Aumentar ${rotulo}`} onClick={() => onChange(valor + passo)}>+</button>
    </span>
  );
}

export default function Configuracao() {
  const { dono, pode } = useAuth();
  const { db, salvar } = useDados();
  const { toast, toastEl } = useToast();
  const cfg = db.config as Config;
  const [ints, setInts] = useState<Record<Servico, number>>({ ...(cfg?.intervalos ?? { oleo: 250, filtro_oleo: 250, filtro_diesel: 500, filtro_ar: 500, correia: 1000 }) });
  const [aviso, setAviso] = useState(cfg?.aviso_horas ?? 50);
  const [bloquear, setBloquear] = useState(cfg?.bloquear_vencida ?? true);
  const [proprios, setProprios] = useState<Record<string, number | null>>(Object.fromEntries(db.geradores.map((g) => [g.id, g.intervalo_oleo])));
  const [aberto, setAberto] = useState('');
  const [empresa, setEmpresa] = useState({ ...(cfg?.empresa ?? { nome: 'Cariri Geradores', razao: '', cnpj: '', endereco: '', cidade: '', whatsapp: '', instagram: '' }) });
  const [clausulas, setClausulas] = useState((cfg?.clausulas ?? []).join('\n'));
  const [diesel, setDiesel] = useState(String(db.config_financeiro?.preco_diesel ?? ''));
  const [enviando, setEnviando] = useState(false);
  const podeEditar = pode('config_manutencao');

  async function gravar() {
    setEnviando(true);
    const dados: Record<string, unknown> = { intervalos: ints, aviso_horas: aviso, bloquear_vencida: bloquear };
    if (dono) { dados.empresa = empresa; dados.clausulas = clausulas.split('\n').map((s) => s.trim()).filter(Boolean); }
    const ops: Operacao[] = [{ tipo: 'update', tabela: 'config', id: '1', dados }];
    db.geradores.forEach((g) => {
      if ((proprios[g.id] ?? null) !== (g.intervalo_oleo ?? null)) ops.push({ tipo: 'update', tabela: 'geradores', id: g.id, dados: { intervalo_oleo: proprios[g.id] ?? null } });
    });
    if (dono) ops.push({ tipo: 'upsert', tabela: 'config_financeiro', dados: { id: 1, preco_diesel: paraNumero(diesel) } });
    try { toast(mensagemSalvo(await salvar('Configuração', ops), 'Configuração salva')); }
    catch (e) { toast((e as Error).message); }
    setEnviando(false);
  }

  if (!podeEditar) return <><TopoVoltar titulo="Configurar manutenção" /><div className="conteudo"><div className="aviso erro">Só o proprietário mexe nas configurações.</div></div></>;

  return (
    <>
      <TopoVoltar titulo="Configurações" sub="Manutenção, empresa e termo" />
      <div className="conteudo" style={{ gap: 26 }}>
        <section className="pilha">
          <span className="rotulo-secao">Padrão da empresa</span>
          <span className="pequeno suave">Vale para todos os geradores, menos os que tiverem intervalo próprio. Confira no manual de cada motor.</span>
          <div className="lista">
            {SERVICOS.map((s) => (
              <div key={s} className="entre">
                <b style={{ fontSize: 14 }}>{NOMES_SERVICO[s]}</b>
                <Passo valor={ints[s]} rotulo={NOMES_SERVICO[s]} onChange={(n) => setInts({ ...ints, [s]: n })} />
              </div>
            ))}
          </div>
        </section>

        <section className="pilha">
          <span className="rotulo-secao">Alerta</span>
          <div className="cartao entre">
            <span className="pilha" style={{ gap: 2 }}><b style={{ fontSize: 14 }}>Avisar quando faltar</b><span className="pequeno suave">Fica amarelo na lista</span></span>
            <Passo valor={aviso} passo={10} rotulo="aviso" onChange={setAviso} />
          </div>
          <label className="cartao check">Bloquear saída com manutenção vencida
            <input type="checkbox" checked={bloquear} onChange={(e) => setBloquear(e.target.checked)} />
          </label>
        </section>

        <section className="pilha">
          <span className="rotulo-secao">Por gerador</span>
          <span className="pequeno suave">Toque num gerador para dar um intervalo próprio de troca de óleo.</span>
          {db.geradores.filter((g) => g.ativo).map((g) => {
            const proprio = proprios[g.id];
            const aberto_ = aberto === g.id;
            return (
              <div key={g.id} className="cartao" style={{ padding: 0, borderColor: aberto_ ? 'var(--amarelo)' : undefined }}>
                <button type="button" onClick={() => setAberto(aberto_ ? '' : g.id)} aria-expanded={aberto_}
                  style={{ width: '100%', background: 'none', border: 0, color: 'inherit', padding: '14px 16px', display: 'flex', justifyContent: 'space-between', cursor: 'pointer', gap: 8 }}>
                  <b>{g.codigo} <span className="pequeno suave">· {num(g.kva)} kVA</span></b>
                  <span className="pequeno" style={{ fontWeight: 700, color: proprio ? 'var(--amarelo)' : 'var(--suave)' }}>{proprio ? `Próprio: óleo a cada ${proprio} h` : 'Usa o padrão'}</span>
                </button>
                {aberto_ && (
                  <div className="pilha" style={{ padding: '0 16px 14px' }}>
                    <label className="check">Usar o padrão da empresa
                      <input type="checkbox" checked={!proprio} onChange={(e) => setProprios({ ...proprios, [g.id]: e.target.checked ? null : ints.oleo })} />
                    </label>
                    {proprio && <div className="entre"><b style={{ fontSize: 14 }}>Troca de óleo</b><Passo valor={proprio} rotulo="intervalo" onChange={(n) => setProprios({ ...proprios, [g.id]: n })} /></div>}
                  </div>
                )}
              </div>
            );
          })}
        </section>

        {dono && (
          <>
            <section className="cartao form">
              <span className="rotulo-secao">Dados da empresa (saem no termo)</span>
              <Campo rotulo="Nome"><input value={empresa.nome} onChange={(e) => setEmpresa({ ...empresa, nome: e.target.value })} /></Campo>
              <Campo rotulo="Razão social"><input value={empresa.razao} onChange={(e) => setEmpresa({ ...empresa, razao: e.target.value })} /></Campo>
              <Campo rotulo="CNPJ"><input value={empresa.cnpj} onChange={(e) => setEmpresa({ ...empresa, cnpj: e.target.value })} /></Campo>
              <Campo rotulo="Endereço"><input value={empresa.endereco} onChange={(e) => setEmpresa({ ...empresa, endereco: e.target.value })} /></Campo>
              <Campo rotulo="Cidade"><input value={empresa.cidade} onChange={(e) => setEmpresa({ ...empresa, cidade: e.target.value })} /></Campo>
              <div className="grade-2">
                <Campo rotulo="WhatsApp"><input value={empresa.whatsapp} onChange={(e) => setEmpresa({ ...empresa, whatsapp: e.target.value })} /></Campo>
                <Campo rotulo="Instagram"><input value={empresa.instagram} onChange={(e) => setEmpresa({ ...empresa, instagram: e.target.value })} /></Campo>
              </div>
            </section>
            <section className="cartao form">
              <span className="rotulo-secao">Cláusulas do termo</span>
              <span className="pequeno suave">Uma por linha. Vale a pena um advogado revisar.</span>
              <textarea className="entrada" style={{ height: 220, padding: 12, lineHeight: 1.5, fontSize: 14 }} value={clausulas} onChange={(e) => setClausulas(e.target.value)} aria-label="Cláusulas do termo" />
            </section>
            <section className="cartao form amarelo">
              <span className="rotulo-secao">Financeiro · só você vê</span>
              <Campo rotulo="Preço do diesel cobrado (R$ por litro)"><input inputMode="decimal" value={diesel} onChange={(e) => setDiesel(e.target.value)} placeholder="0,00" /></Campo>
            </section>
          </>
        )}

        <button className="botao grande" disabled={enviando} onClick={gravar}>{enviando ? 'Salvando…' : 'Salvar configuração'}</button>
      </div>
      {toastEl}
    </>
  );
}
