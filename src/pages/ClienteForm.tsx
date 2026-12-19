import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { novoId, useDados } from '../lib/dados';
import { mascaraCelular, mascaraCep, mascaraCnpj, mascaraCpf } from '../lib/format';
import { buscarCep, buscarCnpj } from '../lib/servicos';
import { Campo, Escolha, Icone, TopoVoltar, mensagemSalvo, useToast } from '../components/ui';

export default function ClienteForm() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const { pode } = useAuth();
  const { db, salvar } = useDados();
  const nav = useNavigate();
  const { toast, toastEl } = useToast();
  const c = db.clientes.find((x) => x.id === id);

  const [tipo, setTipo] = useState<'pj' | 'pf'>(c?.tipo ?? 'pj');
  const [documento, setDocumento] = useState(c?.documento ?? '');
  const [nome, setNome] = useState(c?.nome ?? '');
  const [fantasia, setFantasia] = useState(c?.fantasia ?? '');
  const [whatsapp, setWhatsapp] = useState(c?.whatsapp ?? '');
  const [cep, setCep] = useState(c?.cep ?? '');
  const [endereco, setEndereco] = useState(c?.endereco ?? '');
  const [cidade, setCidade] = useState(c?.cidade ?? '');
  const [obs, setObs] = useState(c?.obs ?? '');
  const [situacao, setSituacao] = useState('');
  const [aviso, setAviso] = useState('');
  const [erro, setErro] = useState('');
  const [buscando, setBuscando] = useState(false);
  const [enviando, setEnviando] = useState(false);

  async function lupaCnpj() {
    setAviso(''); setErro(''); setBuscando(true);
    try {
      const d = await buscarCnpj(documento);
      setNome(d.nome); setFantasia(d.fantasia);
      if (d.telefone) setWhatsapp(mascaraCelular(d.telefone));
      if (d.cep) setCep(mascaraCep(d.cep));
      setEndereco(d.endereco); setCidade(d.cidade); setSituacao(d.situacao);
    } catch (e) { setErro((e as Error).message); }
    setBuscando(false);
  }

  async function lupaCep() {
    setErro(''); setBuscando(true);
    try { const d = await buscarCep(cep); setEndereco(d.endereco); setCidade(d.cidade); setAviso('Endereço preenchido. Complete com o número.'); }
    catch (e) { setErro((e as Error).message); }
    setBuscando(false);
  }

  async function gravar() {
    if (!nome.trim()) return setErro(tipo === 'pj' ? 'Coloque a razão social.' : 'Coloque o nome.');
    setErro(''); setEnviando(true);
    const dados = { tipo, documento: documento || null, nome: nome.trim(), fantasia: fantasia || null, whatsapp: whatsapp || null, cep: cep || null, endereco: endereco || null, cidade: cidade || null, obs: obs || null };
    const cid = c?.id ?? novoId();
    try {
      const r = await salvar(`Cliente ${fantasia || nome}`, [c ? { tipo: 'update', tabela: 'clientes', id: cid, dados } : { tipo: 'insert', tabela: 'clientes', dados: { id: cid, ...dados } }]);
      toast(mensagemSalvo(r, 'Cliente salvo'));
      setTimeout(() => nav(params.get('voltar') || '/clientes', { replace: true }), 700);
    } catch (e) { setErro((e as Error).message); setEnviando(false); }
  }

  const os = c ? db.ordens.filter((o) => o.cliente_id === c.id) : [];
  const pode_ = pode('cad_clientes');

  return (
    <>
      <TopoVoltar titulo={c ? c.fantasia || c.nome : 'Novo cliente'} sub={c ? `${os.length} locações` : 'Cadastro'} />
      <div className="conteudo">
        <section className="cartao form">
          <Escolha rotulo="Tipo de cliente" opcoes={['pj', 'pf'] as const} valor={tipo} onChange={(t) => { setTipo(t); setDocumento(''); setSituacao(''); }} colunas={2}
            rotulos={{ pj: 'Empresa (CNPJ)', pf: 'Pessoa (CPF)' }} />
          <div className="pilha" style={{ gap: 6 }}>
            <label htmlFor="doc" style={{ fontSize: 13, fontWeight: 700 }}>{tipo === 'pj' ? 'CNPJ' : 'CPF'}</label>
            <div className="com-botao">
              <input id="doc" className="entrada" inputMode="numeric" value={documento}
                onChange={(e) => setDocumento(tipo === 'pj' ? mascaraCnpj(e.target.value) : mascaraCpf(e.target.value))}
                placeholder={tipo === 'pj' ? '00.000.000/0000-00' : '000.000.000-00'} />
              {tipo === 'pj' && <button type="button" className="botao lupa" aria-label="Buscar dados do CNPJ" onClick={lupaCnpj} disabled={buscando}>{Icone.lupa}</button>}
            </div>
            <span className="pequeno suave">{tipo === 'pj' ? 'Digite o CNPJ e toque na lupa para puxar os dados da Receita.' : 'CPF não tem busca pública: use o CEP para puxar o endereço.'}</span>
          </div>
          {situacao && (
            <div className={`aviso ${situacao.toUpperCase() === 'ATIVA' ? 'ok' : 'erro'}`}>
              Situação na Receita: <b>{situacao}</b>. Dados preenchidos automaticamente, confira antes de salvar.
            </div>
          )}
          <Campo rotulo={tipo === 'pj' ? 'Razão social' : 'Nome completo'}><input value={nome} onChange={(e) => setNome(e.target.value)} /></Campo>
          {tipo === 'pj' && <Campo rotulo="Nome fantasia"><input value={fantasia} onChange={(e) => setFantasia(e.target.value)} placeholder="Como o cliente é conhecido" /></Campo>}
          <Campo rotulo="WhatsApp"><input type="tel" value={whatsapp} onChange={(e) => setWhatsapp(mascaraCelular(e.target.value))} placeholder="(88) 9 0000-0000" /></Campo>
          <div className="pilha" style={{ gap: 6 }}>
            <label htmlFor="cep" style={{ fontSize: 13, fontWeight: 700 }}>CEP</label>
            <div className="com-botao">
              <input id="cep" className="entrada" inputMode="numeric" value={cep} onChange={(e) => setCep(mascaraCep(e.target.value))} placeholder="00000-000" />
              <button type="button" className="botao contorno amarelo lupa" aria-label="Buscar endereço pelo CEP" onClick={lupaCep} disabled={buscando}>{Icone.lupa}</button>
            </div>
          </div>
          <Campo rotulo="Endereço"><input value={endereco} onChange={(e) => setEndereco(e.target.value)} placeholder="Rua, número, bairro" /></Campo>
          <Campo rotulo="Cidade"><input value={cidade} onChange={(e) => setCidade(e.target.value)} placeholder="Ex.: Juazeiro do Norte - CE" /></Campo>
          <Campo rotulo="Observações"><textarea rows={2} value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Ex.: pagamento só no fim da obra" /></Campo>
          {aviso && <div className="aviso ok">{aviso}</div>}
          {erro && <div className="aviso erro">{erro}</div>}
          {pode_ ? <button className="botao" disabled={enviando} onClick={gravar}>{Icone.ok} {enviando ? 'Salvando…' : 'Salvar cliente'}</button>
            : <div className="aviso info">Você não tem permissão para editar clientes.</div>}
        </section>
      </div>
      {toastEl}
    </>
  );
}
