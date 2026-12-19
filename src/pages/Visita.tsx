import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { novoId, useDados, type Operacao } from '../lib/dados';
import { data, num, numeroOS, paraNumero, pior } from '../lib/format';
import { Campo, Escolha, Icone, SeletorFotos, TopoVoltar, mensagemSalvo, useToast, type FotoNova } from '../components/ui';

const MOTIVOS = ['abastecer', 'verificar', 'problema'] as const;
const ROTULOS = { abastecer: 'Abastecer', verificar: 'Verificar', problema: 'Problema' };

export default function Visita() {
  const { id } = useParams();
  const { db, salvar } = useDados();
  const nav = useNavigate();
  const { toast, toastEl } = useToast();
  const o = db.ordens.find((x) => x.id === id);
  const c = db.clientes.find((x) => x.id === o?.cliente_id);
  const g = db.geradores.find((x) => x.id === o?.gerador_id);
  const visitas = db.visitas.filter((v) => v.ordem_id === id);
  const ultimaLeitura = Math.max(o?.horimetro_saida ?? 0, ...visitas.map((v) => v.horimetro ?? 0));
  const litrosAntes = visitas.reduce((s, v) => s + (v.litros || 0), 0);

  const [motivo, setMotivo] = useState<(typeof MOTIVOS)[number]>('abastecer');
  const [horimetro, setHorimetro] = useState('');
  const [litros, setLitros] = useState(0);
  const [cobrar, setCobrar] = useState(true);
  const [obs, setObs] = useState('');
  const [fotos, setFotos] = useState<FotoNova[]>([]);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  if (!o || !g) return <><TopoVoltar titulo="Visita na obra" voltar="/" /><div className="conteudo"><div className="aviso erro">OS não encontrada.</div></div></>;
  const hor = paraNumero(horimetro);
  const p = pior({ ...g, horimetro: hor || g.horimetro }, db.config);

  async function gravar() {
    if (hor && hor < ultimaLeitura) return setErro(`O horímetro não pode ser menor que a última leitura (${num(ultimaLeitura)} h).`);
    setErro(''); setEnviando(true);
    const vid = novoId();
    const ops: Operacao[] = [
      { tipo: 'insert', tabela: 'visitas', dados: { id: vid, ordem_id: o!.id, tipo: motivo, horimetro: hor || null, litros, cobrar_diesel: cobrar, obs: obs || null } },
    ];
    if (hor && hor > g!.horimetro) ops.push({ tipo: 'update', tabela: 'geradores', id: g!.id, dados: { horimetro: hor } });
    for (const f of fotos) {
      const path = `ordens/${o!.id}/visita-${f.tipo.toLowerCase()}-${Date.now()}.jpg`;
      ops.push({ tipo: 'upload', path, arquivo: f.blob });
      ops.push({ tipo: 'insert', tabela: 'fotos', dados: { id: novoId(), ordem_id: o!.id, visita_id: vid, gerador_id: g!.id, tipo: `visita-${f.tipo}`, path } });
    }
    try {
      const r = await salvar(`Visita · ${g!.codigo}${litros ? ` · ${litros} L` : ''}`, ops);
      toast(mensagemSalvo(r, 'Visita salva'));
      setTimeout(() => nav(`/os/${o!.id}`, { replace: true }), 900);
    } catch (e) { setErro((e as Error).message); setEnviando(false); }
  }

  return (
    <>
      <TopoVoltar titulo="Visita na obra" sub={`OS ${numeroOS(o.numero)} · ${g.codigo} · ${num(g.kva)} kVA`} />
      <div className="conteudo" style={{ gap: 24 }}>
        <div className="cartao pilha">
          <b>{c?.fantasia || c?.nome}</b>
          <span className="pequeno suave">{o.endereco_obra || c?.cidade} · saiu em {data(o.saida)} com {num(o.horimetro_saida)} h</span>
          <div className="grade-2">
            <div style={{ background: 'var(--campo)', borderRadius: 10, padding: '10px 12px' }}><span className="pequeno suave">Última leitura</span><br /><b>{num(ultimaLeitura)} h</b></div>
            <div style={{ background: 'var(--campo)', borderRadius: 10, padding: '10px 12px' }}><span className="pequeno suave">Diesel já colocado</span><br /><b>{num(litrosAntes)} L</b></div>
          </div>
        </div>

        <div className="pilha" style={{ gap: 8 }}>
          <span className="rotulo-secao">Motivo da visita</span>
          <Escolha rotulo="Motivo da visita" opcoes={MOTIVOS} valor={motivo} onChange={setMotivo} colunas={3} rotulos={ROTULOS} />
        </div>

        <div className="pilha-12">
          <span className="rotulo-secao">Leituras</span>
          <Campo rotulo="Horímetro agora">
            <span className="com-sufixo"><input inputMode="decimal" value={horimetro} onChange={(e) => setHorimetro(e.target.value)} placeholder={num(ultimaLeitura)} /><span>horas</span></span>
          </Campo>
          {hor > 0 && <span className="pequeno suave">+{num(hor - ultimaLeitura)} h desde a última leitura · {p.falta < 0 ? 'manutenção vencida' : `revisão em ${num(p.falta)} h`}</span>}
          <Campo rotulo="Diesel colocado agora">
            <span className="com-sufixo"><input inputMode="decimal" value={litros || ''} onChange={(e) => setLitros(paraNumero(e.target.value))} placeholder="0" /><span>litros</span></span>
          </Campo>
          <div className="grade-3">
            <button type="button" className="botao contorno pequeno" onClick={() => setLitros(litros + 50)}>+50 L</button>
            <button type="button" className="botao contorno pequeno" onClick={() => setLitros(litros + 100)}>+100 L</button>
            <button type="button" className="botao contorno pequeno" onClick={() => setLitros(0)}>Zerar</button>
          </div>
          <label className="check cartao" style={{ padding: '0 14px' }}>
            Cobrar o diesel do cliente
            <input type="checkbox" checked={cobrar} onChange={(e) => setCobrar(e.target.checked)} />
          </label>
        </div>

        <div className="pilha" style={{ gap: 8 }}>
          <span className="rotulo-secao">Fotos e observação</span>
          <SeletorFotos tipos={['Painel', 'Tanque']} fotos={fotos} onChange={setFotos} />
          <Campo rotulo="Observação"><textarea rows={3} value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Ex.: cliente pediu para voltar amanhã" /></Campo>
        </div>

        {erro && <div className="aviso erro">{erro}</div>}
        <button className="botao grande" disabled={enviando} onClick={gravar}>{Icone.ok} {enviando ? 'Salvando…' : 'Salvar visita'}</button>
      </div>
      {toastEl}
    </>
  );
}
