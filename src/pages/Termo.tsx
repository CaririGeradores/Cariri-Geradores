import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useDados } from '../lib/dados';
import { data, mascaraCpf, num, numeroOS } from '../lib/format';
import { compartilharPdf, gerarTermoPdf } from '../lib/pdf';
import { Assinatura, Campo, Icone, ImagemArquivo, TopoVoltar } from '../components/ui';

export default function Termo() {
  const { id } = useParams();
  const { db, salvar } = useDados();
  const o = db.ordens.find((x) => x.id === id);
  const c = db.clientes.find((x) => x.id === o?.cliente_id);
  const g = db.geradores.find((x) => x.id === o?.gerador_id);
  const cfg = db.config;
  const emp = cfg?.empresa;
  const fotos = db.fotos.filter((f) => f.ordem_id === id && f.tipo?.startsWith('saida'));

  const [nome, setNome] = useState(c?.tipo === 'pf' ? c.nome : '');
  const [cpf, setCpf] = useState(c?.tipo === 'pf' ? c.documento ?? '' : '');
  const [assinatura, setAssinatura] = useState<Blob | null>(null);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [gerando, setGerando] = useState(false);

  if (!o) return <><TopoVoltar titulo="Termo de entrega" voltar="/" /><div className="conteudo"><div className="aviso erro">OS não encontrada.</div></div></>;
  const assinado = Boolean(o.termo_assinado_em);

  async function assinar() {
    if (!nome.trim()) return setErro('Coloque o nome de quem recebeu.');
    if (!assinatura) return setErro('Falta a assinatura.');
    setErro(''); setEnviando(true);
    const path = `ordens/${o!.id}/assinatura-${Date.now()}.png`;
    try {
      await salvar(`Termo assinado · ${g?.codigo ?? ''}`, [
        { tipo: 'upload', path, arquivo: assinatura },
        { tipo: 'update', tabela: 'ordens', id: o!.id, dados: { termo_nome: nome.trim(), termo_cpf: cpf || null, termo_assinatura_path: path, termo_assinado_em: new Date().toISOString() } },
      ]);
    } catch (e) { setErro((e as Error).message); }
    setEnviando(false);
  }

  async function pdf() {
    setGerando(true);
    const blob = await gerarTermoPdf(db.ordens.find((x) => x.id === id)!, c, g, cfg, assinatura);
    setGerando(false);
    await compartilharPdf(blob, `Termo OS ${numeroOS(o!.numero).replace('#', '')} - ${g?.codigo ?? ''}.pdf`, `Termo de entrega do gerador ${g?.codigo ?? ''} - ${emp?.nome ?? ''}`);
  }

  return (
    <>
      <TopoVoltar titulo="Termo de entrega" sub={`OS ${numeroOS(o.numero)} · o cliente assina aqui`} voltar={`/os/${o.id}`} />
      <div className="conteudo" style={{ gap: 22 }}>
        <section style={{ background: 'var(--texto)', color: 'var(--fundo)', borderRadius: 18, padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="pilha" style={{ gap: 3, paddingBottom: 12, borderBottom: '1px solid #D4D4D8', fontSize: 12, fontWeight: 600, color: '#3F3F46' }}>
            <b style={{ fontSize: 14, color: 'var(--fundo)' }}>{emp?.nome}{emp?.razao ? ` · ${emp.razao}` : ''}</b>
            {emp?.cnpj && <span>CNPJ {emp.cnpj}</span>}
            {(emp?.endereco || emp?.cidade) && <span>{[emp?.endereco, emp?.cidade].filter(Boolean).join(', ')}</span>}
            <span>{[emp?.whatsapp && `WhatsApp ${emp.whatsapp}`, emp?.instagram].filter(Boolean).join(' · ')}</span>
          </div>
          <div className="pilha" style={{ gap: 3, paddingBottom: 12, borderBottom: '1px solid #D4D4D8', fontSize: 12, fontWeight: 600, color: '#3F3F46' }}>
            <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: 1, color: '#52525B' }}>CONTRATANTE</span>
            <b style={{ fontSize: 14, color: 'var(--fundo)' }}>{c?.nome ?? '—'}</b>
            <span>{[c?.documento && `${c.tipo === 'pj' ? 'CNPJ' : 'CPF'} ${c.documento}`, c?.whatsapp].filter(Boolean).join(' · ')}</span>
            <span>Local de uso: {o.endereco_obra || [c?.endereco, c?.cidade].filter(Boolean).join(', ') || '—'}</span>
          </div>
          <div className="grade-2" style={{ fontSize: 13, gap: '10px 12px' }}>
            {[
              ['Gerador', `${g?.codigo ?? '—'} · ${num(g?.kva)} kVA`], ['Saída', data(o.saida, true)],
              ['Horímetro', `${num(o.horimetro_saida)} h`], ['Tanque', o.tanque_saida ?? '—'],
              ['Previsão de volta', data(o.previsao_volta)], ['Nº da OS', numeroOS(o.numero)],
            ].map(([r, v]) => (
              <span key={r} className="pilha" style={{ gap: 2 }}><span style={{ fontSize: 11, fontWeight: 700, color: '#52525B' }}>{r}</span><b>{v}</b></span>
            ))}
          </div>
          {fotos.length > 0 && (
            <div className="grade-3" style={{ gap: 6 }}>
              {fotos.slice(0, 3).map((f) => <ImagemArquivo key={f.id} path={f.path} alt={f.tipo ?? 'foto'} style={{ height: 70, width: '100%', objectFit: 'cover', borderRadius: 10 }} />)}
            </div>
          )}
        </section>

        <section className="pilha">
          <span className="rotulo-secao">O cliente declara que</span>
          <ol style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13, lineHeight: 1.45, color: '#E4E4E7' }}>
            {(cfg?.clausulas ?? []).map((cl, i) => <li key={i}>{cl}</li>)}
          </ol>
        </section>

        {assinado ? (
          <div className="cartao verde pilha-12">
            <b style={{ fontSize: 16, color: 'var(--verde)' }}>✓ Termo assinado</b>
            <span style={{ fontSize: 13, color: 'var(--suave2)', lineHeight: 1.5 }}>
              Por {o.termo_nome}{o.termo_cpf ? ` (CPF ${o.termo_cpf})` : ''} em {data(o.termo_assinado_em, true)}. Mande o PDF para o cliente pelo WhatsApp.
            </span>
            <div className="grade-2">
              <button className="botao contorno" onClick={pdf} disabled={gerando}>{gerando ? 'Gerando…' : 'Enviar PDF'}</button>
              <Link to="/" className="botao">Concluir</Link>
            </div>
          </div>
        ) : (
          <section className="pilha-12">
            <span className="rotulo-secao">Quem recebeu</span>
            <div className="grade-2">
              <Campo rotulo="Nome"><input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome completo" /></Campo>
              <Campo rotulo="CPF"><input inputMode="numeric" value={cpf} onChange={(e) => setCpf(mascaraCpf(e.target.value))} placeholder="000.000.000-00" /></Campo>
            </div>
            <Assinatura onChange={setAssinatura} />
            {erro && <div className="aviso erro">{erro}</div>}
            <button className="botao grande" disabled={!assinatura || enviando} onClick={assinar}>{Icone.ok} {enviando ? 'Salvando…' : 'Assinar e liberar saída'}</button>
            <span className="pequeno suave" style={{ textAlign: 'center', lineHeight: 1.5 }}>Funciona sem internet: o termo fica no celular e é enviado quando o sinal voltar.</span>
            <Link to="/" className="link-botao" style={{ textAlign: 'center', textDecoration: 'none' }}>Assinar depois</Link>
          </section>
        )}
      </div>
    </>
  );
}
