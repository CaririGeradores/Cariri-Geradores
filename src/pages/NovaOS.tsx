import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { novoId, useDados, type Operacao } from '../lib/dados';
import { hoje, NIVEIS_TANQUE, num, paraNumero, pior, NOMES_SERVICO } from '../lib/format';
import { localizacao } from '../lib/servicos';
import { Campo, Escolha, Icone, SeletorFotos, TopoVoltar, type FotoNova } from '../components/ui';

export default function NovaOS() {
  const { dono, pode } = useAuth();
  const { db, salvar } = useDados();
  const nav = useNavigate();
  const cfg = db.config;

  const [busca, setBusca] = useState('');
  const [clienteId, setClienteId] = useState('');
  const [endereco, setEndereco] = useState('');
  const [geo, setGeo] = useState<{ lat: number; lng: number } | null>(null);
  const [geradorId, setGeradorId] = useState('');
  const [saida, setSaida] = useState(hoje());
  const [previsao, setPrevisao] = useState('');
  const [diaria, setDiaria] = useState('');
  const [horimetro, setHorimetro] = useState('');
  const [tanque, setTanque] = useState('Cheio');
  const [fotos, setFotos] = useState<FotoNova[]>([]);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  const clientesFiltrados = useMemo(() => {
    const t = busca.trim().toLowerCase();
    const lista = db.clientes.slice().sort((a, b) => (a.fantasia || a.nome).localeCompare(b.fantasia || b.nome));
    if (!t) return lista.slice(0, 6);
    return lista.filter((c) => [c.nome, c.fantasia, c.documento, c.cidade].some((x) => x?.toLowerCase().includes(t))).slice(0, 8);
  }, [busca, db.clientes]);
  const cliente = db.clientes.find((c) => c.id === clienteId);

  const disponiveis = db.geradores.filter((g) => g.ativo && g.status === 'patio').sort((a, b) => a.codigo.localeCompare(b.codigo));
  const gerador = db.geradores.find((g) => g.id === geradorId);

  function escolherGerador(id: string) {
    setGeradorId(id);
    const g = db.geradores.find((x) => x.id === id);
    if (g) setHorimetro(String(g.horimetro ?? ''));
    const preco = db.precos_geradores.find((p) => p.gerador_id === id);
    if (preco && !diaria) setDiaria(String(preco.diaria));
  }

  async function abrir() {
    setErro('');
    if (!clienteId) return setErro('Escolha o cliente.');
    if (!geradorId || !gerador) return setErro('Escolha o gerador.');
    const id = novoId();
    const hor = paraNumero(horimetro) || gerador.horimetro;
    const ops: Operacao[] = [
      { tipo: 'insert', tabela: 'ordens', dados: {
        id, cliente_id: clienteId, gerador_id: geradorId,
        endereco_obra: endereco || cliente?.endereco || null,
        lat: geo?.lat ?? null, lng: geo?.lng ?? null,
        saida: new Date(saida + 'T' + new Date().toTimeString().slice(0, 8)).toISOString(),
        previsao_volta: previsao || null, horimetro_saida: hor, tanque_saida: tanque, status: 'aberta',
      } },
      { tipo: 'update', tabela: 'geradores', id: geradorId, dados: { status: 'campo', horimetro: hor } },
    ];
    for (const f of fotos) {
      const path = `ordens/${id}/saida-${f.tipo.toLowerCase()}-${Date.now()}.jpg`;
      ops.push({ tipo: 'upload', path, arquivo: f.blob });
      ops.push({ tipo: 'insert', tabela: 'fotos', dados: { id: novoId(), ordem_id: id, gerador_id: geradorId, tipo: `saida-${f.tipo}`, path } });
    }
    if (dono && diaria) ops.push({ tipo: 'upsert', tabela: 'ordens_financeiro', dados: { ordem_id: id, diaria: paraNumero(diaria) } });
    try {
      setEnviando(true);
      await salvar(`Saída do ${gerador.codigo}`, ops);
      nav(`/os/${id}/termo`, { replace: true });
    } catch (e) {
      setErro((e as Error).message);
      setEnviando(false);
    }
  }

  if (!pode('abrir_os')) return <><TopoVoltar titulo="Nova OS" voltar="/" /><div className="conteudo"><div className="aviso erro">Você não tem permissão para abrir OS.</div></div></>;

  return (
    <>
      <TopoVoltar titulo="Nova OS" sub="Saída de gerador" voltar="/" />
      <form className="conteudo" style={{ gap: 26 }} onSubmit={(e) => { e.preventDefault(); abrir(); }}>
        <fieldset style={{ border: 0, margin: 0, padding: 0 }} className="pilha-12">
          <legend className="rotulo-secao" style={{ marginBottom: 12 }}>1 · Cliente e local</legend>
          {cliente ? (
            <div className="cartao amarelo entre">
              <span className="pilha" style={{ gap: 2 }}>
                <b>{cliente.fantasia || cliente.nome}</b>
                <span className="pequeno suave">{cliente.documento} {cliente.cidade ? `· ${cliente.cidade}` : ''}</span>
              </span>
              <button type="button" className="link-botao" onClick={() => setClienteId('')}>Trocar</button>
            </div>
          ) : (
            <>
              <Campo rotulo="Cliente">
                <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nome, CNPJ ou cidade" />
              </Campo>
              <div className="lista">
                {clientesFiltrados.map((c) => (
                  <button key={c.id} type="button" onClick={() => { setClienteId(c.id); if (!endereco && c.endereco) setEndereco([c.endereco, c.cidade].filter(Boolean).join(', ')); }}
                    style={{ background: 'none', border: 0, color: 'inherit', textAlign: 'left', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 2, borderBottom: '1px solid #222227' }}>
                    <b style={{ fontSize: 14 }}>{c.fantasia || c.nome}</b>
                    <span className="pequeno suave">{c.cidade || c.documento || ''}</span>
                  </button>
                ))}
                {!clientesFiltrados.length && <span className="pequeno suave">Nenhum cliente encontrado.</span>}
              </div>
              {pode('cad_clientes') && <Link to="/clientes/novo?voltar=/os/nova" className="botao contorno amarelo">{Icone.mais} Cadastrar cliente novo</Link>}
            </>
          )}
          <Campo rotulo="Endereço da obra / evento">
            <input value={endereco} onChange={(e) => setEndereco(e.target.value)} placeholder="Rua, número, bairro, cidade" />
          </Campo>
          <button type="button" className="botao contorno amarelo pequeno" style={{ alignSelf: 'flex-start' }}
            onClick={async () => { const p = await localizacao(); setGeo(p); if (!p) setErro('Não consegui pegar a localização. Verifique se o GPS está ligado.'); }}>
            {Icone.local} {geo ? 'Localização salva ✓' : 'Usar minha localização'}
          </button>
        </fieldset>

        <fieldset style={{ border: 0, margin: 0, padding: 0 }} className="pilha">
          <legend className="rotulo-secao" style={{ marginBottom: 12 }}>2 · Gerador</legend>
          {!disponiveis.length && <div className="aviso info">Nenhum gerador no pátio agora.</div>}
          {disponiveis.map((g) => {
            const p = pior(g, cfg);
            const vencida = p.falta < 0;
            const bloqueado = vencida && (cfg?.bloquear_vencida ?? true);
            const perto = !vencida && p.falta <= (cfg?.aviso_horas ?? 50);
            return (
              <button key={g.id} type="button" role="radio" aria-checked={geradorId === g.id} className="opcao" disabled={bloqueado} onClick={() => escolherGerador(g.id)}>
                <span className="bolinha" />
                <span className="pilha" style={{ gap: 2, flex: 1 }}>
                  <b style={{ fontSize: 15, fontWeight: 900 }}>{g.codigo} <span className="suave" style={{ fontWeight: 700 }}>· {num(g.kva)} kVA</span></b>
                  <span className="pequeno" style={{ color: vencida ? 'var(--laranja)' : perto ? 'var(--amarelo)' : 'var(--suave)' }}>
                    {vencida ? `${bloqueado ? 'Bloqueado · ' : ''}${NOMES_SERVICO[p.servico]} vencida` : `${num(g.horimetro)} h · ${NOMES_SERVICO[p.servico].toLowerCase()} em ${num(p.falta)} h`}
                  </span>
                </span>
              </button>
            );
          })}
        </fieldset>

        <fieldset style={{ border: 0, margin: 0, padding: 0 }} className="pilha-12">
          <legend className="rotulo-secao" style={{ marginBottom: 12 }}>3 · Período{dono ? ' e valor' : ''}</legend>
          <div className="grade-2">
            <Campo rotulo="Saída"><input type="date" value={saida} onChange={(e) => setSaida(e.target.value)} /></Campo>
            <Campo rotulo="Previsão de volta"><input type="date" value={previsao} onChange={(e) => setPrevisao(e.target.value)} /></Campo>
          </div>
          {dono ? (
            <Campo rotulo="Valor da diária (R$)"><input inputMode="decimal" value={diaria} onChange={(e) => setDiaria(e.target.value)} placeholder="0,00" /></Campo>
          ) : (
            <div className="aviso info">O valor da diária fica com o proprietário.</div>
          )}
        </fieldset>

        <fieldset style={{ border: 0, margin: 0, padding: 0 }} className="pilha-12">
          <legend className="rotulo-secao" style={{ marginBottom: 12 }}>4 · Checklist de saída</legend>
          <Campo rotulo="Horímetro na saída">
            <span className="com-sufixo"><input inputMode="decimal" value={horimetro} onChange={(e) => setHorimetro(e.target.value)} /><span>horas</span></span>
          </Campo>
          <div className="pilha" style={{ gap: 6 }}>
            <span style={{ fontSize: 13, fontWeight: 700 }}>Combustível no tanque</span>
            <Escolha rotulo="Combustível no tanque" opcoes={NIVEIS_TANQUE} valor={tanque} onChange={setTanque} colunas={4} />
          </div>
          <div className="pilha" style={{ gap: 6 }}>
            <span style={{ fontSize: 13, fontWeight: 700 }}>Fotos da saída</span>
            <SeletorFotos tipos={['Painel', 'Tanque', 'Geral']} fotos={fotos} onChange={setFotos} />
          </div>
        </fieldset>

        {erro && <div className="aviso erro">{erro}</div>}
        <button className="botao grande" disabled={enviando}>{Icone.caneta} {enviando ? 'Salvando…' : 'Ir para o termo de entrega'}</button>
      </form>
    </>
  );
}
