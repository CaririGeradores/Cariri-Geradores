import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { novoId, useDados, type Operacao } from '../lib/dados';
import { num, paraNumero, statusManutencao, corFalta, NOMES_SERVICO } from '../lib/format';
import { Campo, ImagemArquivo, SeletorFotos, TopoVoltar, mensagemSalvo, useToast, type FotoNova } from '../components/ui';

export default function GeradorForm() {
  const { id } = useParams();
  const { dono, pode } = useAuth();
  const { db, salvar } = useDados();
  const nav = useNavigate();
  const { toast, toastEl } = useToast();
  const g = db.geradores.find((x) => x.id === id);
  const preco = db.precos_geradores.find((p) => p.gerador_id === id);
  const editavel = pode('cad_geradores');

  const [codigo, setCodigo] = useState(g?.codigo ?? `GG-${String(db.geradores.length + 1).padStart(2, '0')}`);
  const [kva, setKva] = useState(g?.kva ? String(g.kva) : '');
  const [marca, setMarca] = useState(g?.marca ?? '');
  const [modelo, setModelo] = useState(g?.modelo ?? '');
  const [serie, setSerie] = useState(g?.serie ?? '');
  const [tanque, setTanque] = useState(g?.tanque_l ? String(g.tanque_l) : '');
  const [horimetro, setHorimetro] = useState(g ? String(g.horimetro) : '');
  const [ultimaOleo, setUltimaOleo] = useState(g?.ultimas?.oleo !== undefined ? String(g.ultimas.oleo) : '');
  const [diaria, setDiaria] = useState(preco ? String(preco.diaria) : '');
  const [foto, setFoto] = useState<FotoNova[]>([]);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function gravar() {
    if (!codigo.trim()) return setErro('Coloque o código do gerador.');
    if (db.geradores.some((x) => x.codigo.toLowerCase() === codigo.trim().toLowerCase() && x.id !== id)) return setErro('Já existe um gerador com esse código.');
    setErro(''); setEnviando(true);
    const gid = g?.id ?? novoId();
    const hor = paraNumero(horimetro);
    const dados: Record<string, unknown> = {
      codigo: codigo.trim().toUpperCase(), kva: paraNumero(kva) || null, marca: marca || null, modelo: modelo || null,
      serie: serie || null, tanque_l: paraNumero(tanque) || null, horimetro: hor,
      ultimas: { ...(g?.ultimas ?? {}), ...(ultimaOleo !== '' ? { oleo: paraNumero(ultimaOleo), filtro_oleo: g?.ultimas?.filtro_oleo ?? paraNumero(ultimaOleo) } : {}) },
    };
    const ops: Operacao[] = [];
    if (foto[0]) {
      const path = `geradores/${gid}/foto-${Date.now()}.jpg`;
      ops.push({ tipo: 'upload', path, arquivo: foto[0].blob });
      dados.foto_path = path;
    }
    if (g) ops.unshift({ tipo: 'update', tabela: 'geradores', id: gid, dados });
    else {
      // Na primeira vez, se não souber a última troca, considera tudo feito agora
      const base = Object.fromEntries(['oleo', 'filtro_oleo', 'filtro_diesel', 'filtro_ar', 'correia'].map((s) => [s, hor]));
      ops.unshift({ tipo: 'insert', tabela: 'geradores', dados: { id: gid, status: 'patio', ...dados, ultimas: { ...base, ...(dados.ultimas as object) } } });
    }
    if (dono && diaria) ops.push({ tipo: 'upsert', tabela: 'precos_geradores', dados: { gerador_id: gid, diaria: paraNumero(diaria) } });
    try {
      const r = await salvar(`${g ? 'Edição' : 'Cadastro'} do ${codigo}`, ops);
      toast(mensagemSalvo(r, 'Gerador salvo'));
      setTimeout(() => nav('/geradores', { replace: true }), 800);
    } catch (e) { setErro((e as Error).message); setEnviando(false); }
  }

  async function mudarStatus(status: 'patio' | 'manutencao') {
    try { toast(mensagemSalvo(await salvar(`${g!.codigo} → ${status}`, [{ tipo: 'update', tabela: 'geradores', id: g!.id, dados: { status } }]), 'Status atualizado')); }
    catch (e) { toast((e as Error).message); }
  }

  const aviso = db.config?.aviso_horas ?? 50;
  const historico = g ? db.ordens.filter((o) => o.gerador_id === g.id).sort((a, b) => b.saida.localeCompare(a.saida)).slice(0, 5) : [];

  return (
    <>
      <TopoVoltar titulo={g ? g.codigo : 'Novo gerador'} sub={g ? `${num(g.kva)} kVA · ${num(g.horimetro)} h` : 'Cadastro da frota'} voltar="/geradores" />
      <div className="conteudo">
        {g?.foto_path && <ImagemArquivo path={g.foto_path} alt={`Foto do ${g.codigo}`} style={{ width: '100%', height: 180, objectFit: 'cover', borderRadius: 16 }} />}

        {g && (
          <section className="pilha">
            <h2>Manutenção</h2>
            <div className="lista">
              {statusManutencao(g, db.config).map((s) => (
                <div key={s.servico} className="entre">
                  <span className="pilha" style={{ gap: 2 }}>
                    <b style={{ fontSize: 13 }}>{NOMES_SERVICO[s.servico]}</b>
                    <span className="pequeno suave">a cada {num(s.intervalo)} h · {num(s.desde)} h desde a última</span>
                  </span>
                  <span className="pequeno" style={{ fontWeight: 800, color: corFalta(s.falta, aviso) }}>{s.falta < 0 ? `vencida ${num(-s.falta)} h` : `faltam ${num(s.falta)} h`}</span>
                </div>
              ))}
            </div>
            {g.status !== 'campo' && (
              <button className="botao contorno" onClick={() => mudarStatus(g.status === 'manutencao' ? 'patio' : 'manutencao')}>
                {g.status === 'manutencao' ? 'Voltar para o pátio (disponível)' : 'Mandar para manutenção'}
              </button>
            )}
          </section>
        )}

        {editavel ? (
          <section className="cartao form">
            <span className="rotulo-secao">{g ? 'Dados do gerador' : 'Cadastrar gerador'}</span>
            {!g?.foto_path && <SeletorFotos tipos={['Foto do gerador']} fotos={foto} onChange={setFoto} />}
            <div className="grade-2">
              <Campo rotulo="Código"><input value={codigo} onChange={(e) => setCodigo(e.target.value)} /></Campo>
              <Campo rotulo="Potência (kVA)"><input inputMode="decimal" value={kva} onChange={(e) => setKva(e.target.value)} /></Campo>
              <Campo rotulo="Marca do motor"><input value={marca} onChange={(e) => setMarca(e.target.value)} placeholder="Ex.: Cummins" /></Campo>
              <Campo rotulo="Modelo"><input value={modelo} onChange={(e) => setModelo(e.target.value)} /></Campo>
              <Campo rotulo="Nº de série"><input value={serie} onChange={(e) => setSerie(e.target.value)} /></Campo>
              <Campo rotulo="Tanque (litros)"><input inputMode="decimal" value={tanque} onChange={(e) => setTanque(e.target.value)} /></Campo>
              <Campo rotulo="Horímetro atual"><input inputMode="decimal" value={horimetro} onChange={(e) => setHorimetro(e.target.value)} /></Campo>
              <Campo rotulo="Última troca de óleo (h)"><input inputMode="decimal" value={ultimaOleo} onChange={(e) => setUltimaOleo(e.target.value)} placeholder="horímetro" /></Campo>
            </div>
            {dono && <Campo rotulo="Diária padrão (R$) · só você vê"><input inputMode="decimal" value={diaria} onChange={(e) => setDiaria(e.target.value)} placeholder="0,00" /></Campo>}
            <Link to="/configuracao" className="botao contorno pequeno" style={{ justifyContent: 'space-between' }}>
              Intervalos de manutenção <span className="suave">{g?.intervalo_oleo ? `óleo a cada ${g.intervalo_oleo} h` : 'usa o padrão'} ›</span>
            </Link>
            {erro && <div className="aviso erro">{erro}</div>}
            <button className="botao" disabled={enviando} onClick={gravar}>{enviando ? 'Salvando…' : 'Salvar gerador'}</button>
          </section>
        ) : !g && <div className="aviso erro">Você não tem permissão para cadastrar geradores.</div>}

        {historico.length > 0 && (
          <section className="pilha">
            <h2>Últimas locações</h2>
            <div className="lista">
              {historico.map((o) => {
                const c = db.clientes.find((x) => x.id === o.cliente_id);
                return <Link key={o.id} to={`/os/${o.id}`} className="entre" style={{ color: 'inherit', textDecoration: 'none' }}>
                  <b style={{ fontSize: 13 }}>{c?.fantasia || c?.nome}</b><span className="pequeno suave">{new Date(o.saida).toLocaleDateString('pt-BR')}</span>
                </Link>;
              })}
            </div>
          </section>
        )}
      </div>
      {toastEl}
    </>
  );
}
