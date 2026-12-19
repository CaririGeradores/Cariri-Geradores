import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { novoId, useDados, type Operacao } from '../lib/dados';
import { data, diariasEntre, NIVEIS_TANQUE, num, numeroOS, paraNumero, pior, reais, NOMES_SERVICO } from '../lib/format';
import { Campo, Escolha, Icone, SeletorFotos, TopoVoltar, mensagemSalvo, useToast, type FotoNova } from '../components/ui';

const ITENS = [
  ['avarias', 'Sem avarias na carenagem'],
  ['cabos', 'Cabos e conectores completos'],
  ['vazamento', 'Sem vazamento de óleo ou diesel'],
  ['painel', 'Painel ligando normal'],
  ['limpo', 'Voltou limpo'],
] as const;

export default function Devolucao() {
  const { id } = useParams();
  const { dono } = useAuth();
  const { db, salvar } = useDados();
  const nav = useNavigate();
  const { toast, toastEl } = useToast();
  const o = db.ordens.find((x) => x.id === id);
  const c = db.clientes.find((x) => x.id === o?.cliente_id);
  const g = db.geradores.find((x) => x.id === o?.gerador_id);
  const fin = db.ordens_financeiro.find((f) => f.ordem_id === id);
  const visitas = db.visitas.filter((v) => v.ordem_id === id);
  const litrosCobrar = visitas.filter((v) => v.cobrar_diesel).reduce((s, v) => s + (v.litros || 0), 0);
  const precoDiesel = db.config_financeiro?.preco_diesel ?? 0;

  const [horimetro, setHorimetro] = useState('');
  const [tanque, setTanque] = useState('1/2');
  const [check, setCheck] = useState<Record<string, boolean>>({ avarias: true, cabos: true, vazamento: true, painel: true, limpo: true });
  const [fotos, setFotos] = useState<FotoNova[]>([]);
  const [destino, setDestino] = useState<'patio' | 'manutencao'>('patio');
  const [diarias, setDiarias] = useState(String(o ? diariasEntre(o.saida, null) : 1));
  const [diaria, setDiaria] = useState(String(fin?.diaria ?? db.precos_geradores.find((p) => p.gerador_id === g?.id)?.diaria ?? ''));
  const [valorDiesel, setValorDiesel] = useState(String(Math.round(litrosCobrar * precoDiesel * 100) / 100));
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  if (!o || !g) return <><TopoVoltar titulo="Devolução" voltar="/" /><div className="conteudo"><div className="aviso erro">OS não encontrada.</div></div></>;
  const hor = paraNumero(horimetro);
  const usou = hor ? hor - (o.horimetro_saida ?? 0) : 0;
  const p = pior({ ...g, horimetro: hor || g.horimetro }, db.config);
  const pendentes = ITENS.filter(([k]) => !check[k]).length;
  const total = paraNumero(diarias) * paraNumero(diaria) + paraNumero(valorDiesel);

  async function encerrar() {
    if (!hor) return setErro('Coloque o horímetro na volta.');
    if (hor < (o!.horimetro_saida ?? 0)) return setErro('O horímetro da volta não pode ser menor que o da saída.');
    setErro(''); setEnviando(true);
    const ops: Operacao[] = [
      { tipo: 'update', tabela: 'ordens', id: o!.id, dados: { volta: new Date().toISOString(), horimetro_volta: hor, tanque_volta: tanque, checklist_volta: check, destino_volta: destino, status: 'fechada' } },
      { tipo: 'update', tabela: 'geradores', id: g!.id, dados: { status: destino, horimetro: hor } },
    ];
    for (const f of fotos) {
      const path = `ordens/${o!.id}/volta-${f.tipo.toLowerCase()}-${Date.now()}.jpg`;
      ops.push({ tipo: 'upload', path, arquivo: f.blob });
      ops.push({ tipo: 'insert', tabela: 'fotos', dados: { id: novoId(), ordem_id: o!.id, gerador_id: g!.id, tipo: `volta-${f.tipo}`, path } });
    }
    if (dono) ops.push({ tipo: 'upsert', tabela: 'ordens_financeiro', dados: {
      ordem_id: o!.id, diaria: paraNumero(diaria), diarias: paraNumero(diarias), valor_diesel: paraNumero(valorDiesel), total, pago: fin?.pago ?? false, pago_em: fin?.pago_em ?? null,
    } });
    try {
      const r = await salvar(`Devolução · ${g!.codigo}`, ops);
      toast(mensagemSalvo(r, 'OS encerrada'));
      setTimeout(() => nav(`/os/${o!.id}`, { replace: true }), 900);
    } catch (e) { setErro((e as Error).message); setEnviando(false); }
  }

  return (
    <>
      <TopoVoltar titulo="Devolução" sub={`OS ${numeroOS(o.numero)} · ${g.codigo} · ${num(g.kva)} kVA`} />
      <div className="conteudo" style={{ gap: 24 }}>
        <div className="cartao pilha" style={{ gap: 6 }}>
          <b>{c?.fantasia || c?.nome}</b>
          <span className="pequeno suave">{o.endereco_obra || c?.cidade} · saiu em {data(o.saida)} com {num(o.horimetro_saida)} h</span>
          <span className="pequeno" style={{ color: 'var(--azul)', fontWeight: 700 }}>{diariasEntre(o.saida, null)} diárias até agora</span>
        </div>

        <div className="pilha-12">
          <span className="rotulo-secao">Leituras da volta</span>
          <Campo rotulo="Horímetro na volta">
            <span className="com-sufixo"><input inputMode="decimal" value={horimetro} onChange={(e) => setHorimetro(e.target.value)} placeholder={num(g.horimetro)} /><span>horas</span></span>
          </Campo>
          {hor > 0 && (
            <div className="grade-2">
              <div className="cartao"><span className="pequeno suave">Usou nesta OS</span><br /><b style={{ fontSize: 18 }}>{num(usou)} h</b></div>
              <div className={`cartao ${p.falta < 0 ? 'laranja' : 'amarelo'}`}><span className="pequeno" style={{ color: 'var(--amarelo)' }}>{NOMES_SERVICO[p.servico]}</span><br /><b style={{ fontSize: 18 }}>{p.falta < 0 ? `vencida ${num(-p.falta)} h` : `faltam ${num(p.falta)} h`}</b></div>
            </div>
          )}
          <div className="pilha" style={{ gap: 6 }}>
            <span style={{ fontSize: 13, fontWeight: 700 }}>Combustível na volta</span>
            <Escolha rotulo="Combustível na volta" opcoes={NIVEIS_TANQUE} valor={tanque} onChange={setTanque} colunas={4} />
          </div>
        </div>

        <div className="pilha" style={{ gap: 8 }}>
          <span className="rotulo-secao">Checklist de volta</span>
          <div className="lista" style={{ padding: 0 }}>
            {ITENS.map(([k, r]) => (
              <label key={k} className="check" style={{ padding: '0 14px' }}>
                {r}
                <input type="checkbox" checked={check[k]} onChange={(e) => setCheck({ ...check, [k]: e.target.checked })} />
              </label>
            ))}
          </div>
          <span className="pequeno" style={{ color: pendentes ? 'var(--laranja)' : 'var(--verde)' }}>
            {pendentes ? `${pendentes} ${pendentes > 1 ? 'itens pendentes' : 'item pendente'}: fica anotado na OS` : 'Tudo certo na volta'}
          </span>
        </div>

        <div className="pilha" style={{ gap: 8 }}>
          <span className="rotulo-secao">Fotos da volta</span>
          <SeletorFotos tipos={['Painel', 'Tanque', 'Geral']} fotos={fotos} onChange={setFotos} />
        </div>

        {dono ? (
          <div className="cartao amarelo pilha-12">
            <span className="rotulo-secao">Fechamento · só você vê</span>
            <div className="grade-2">
              <Campo rotulo="Diárias"><input inputMode="numeric" value={diarias} onChange={(e) => setDiarias(e.target.value)} /></Campo>
              <Campo rotulo="Valor da diária"><input inputMode="decimal" value={diaria} onChange={(e) => setDiaria(e.target.value)} placeholder="0,00" /></Campo>
            </div>
            <Campo rotulo={`Diesel cobrado (${num(litrosCobrar)} L${precoDiesel ? ` × ${reais(precoDiesel)}` : ''})`}>
              <input inputMode="decimal" value={valorDiesel} onChange={(e) => setValorDiesel(e.target.value)} />
            </Campo>
            <div className="entre"><b>Total a cobrar</b><b style={{ fontSize: 20, color: 'var(--amarelo)' }}>{reais(total)}</b></div>
          </div>
        ) : (
          <div className="aviso info">Diárias e diesel vão direto para o fechamento do proprietário.</div>
        )}

        <div className="pilha" style={{ gap: 8 }}>
          <span className="rotulo-secao">Para onde vai o gerador</span>
          <Escolha rotulo="Destino do gerador" opcoes={['patio', 'manutencao'] as const} valor={destino} onChange={setDestino} colunas={2}
            rotulos={{ patio: 'Pátio (disponível)', manutencao: 'Manutenção' }} />
          {p.falta <= (db.config?.aviso_horas ?? 50) && destino === 'patio' && (
            <span className="pequeno" style={{ color: 'var(--amarelo)' }}>Sugestão: mandar para manutenção ({NOMES_SERVICO[p.servico].toLowerCase()} {p.falta < 0 ? 'vencida' : 'chegando'}).</span>
          )}
        </div>

        {erro && <div className="aviso erro">{erro}</div>}
        <button className="botao grande" disabled={enviando} onClick={encerrar}>{Icone.ok} {enviando ? 'Salvando…' : 'Encerrar OS'}</button>
      </div>
      {toastEl}
    </>
  );
}
