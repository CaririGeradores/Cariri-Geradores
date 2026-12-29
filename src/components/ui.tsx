import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { useDados } from '../lib/dados';
import { comprimirFoto, urlArquivo } from '../lib/servicos';

/* ---------- Ícones (traço simples) ---------- */
const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
export const Icone = {
  voltar: <svg width="20" height="20" viewBox="0 0 24 24" {...P} strokeWidth={2.2} aria-hidden="true"><path d="M15 18 9 12l6-6" /></svg>,
  casa: <svg width="22" height="22" viewBox="0 0 24 24" {...P} aria-hidden="true"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /></svg>,
  raio: <svg width="22" height="22" viewBox="0 0 24 24" {...P} aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7z" /></svg>,
  ordens: <svg width="22" height="22" viewBox="0 0 24 24" {...P} aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h4" /></svg>,
  chave: <svg width="22" height="22" viewBox="0 0 24 24" {...P} aria-hidden="true"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" /></svg>,
  grafico: <svg width="22" height="22" viewBox="0 0 24 24" {...P} aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></svg>,
  agenda: <svg width="22" height="22" viewBox="0 0 24 24" {...P} aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>,
  mais: <svg width="20" height="20" viewBox="0 0 24 24" {...P} strokeWidth={3} aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>,
  ok: <svg width="20" height="20" viewBox="0 0 24 24" {...P} strokeWidth={3} aria-hidden="true"><path d="M5 12.5 10 17l9-10" /></svg>,
  camera: <svg width="22" height="22" viewBox="0 0 24 24" {...P} aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>,
  lupa: <svg width="20" height="20" viewBox="0 0 24 24" {...P} strokeWidth={2.6} aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>,
  semSinal: <svg width="20" height="20" viewBox="0 0 24 24" {...P} strokeWidth={2.2} aria-hidden="true"><path d="M2 2l20 20" /><path d="M8.5 16.5a5 5 0 0 1 7 0" /><path d="M5 12.9a10 10 0 0 1 5.2-2.8" /><path d="M19 12.9a10 10 0 0 0-2.3-1.6" /><path d="M12 20h.01" /></svg>,
  engrenagem: <svg width="20" height="20" viewBox="0 0 24 24" {...P} aria-hidden="true"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></svg>,
  sair: <svg width="20" height="20" viewBox="0 0 24 24" {...P} aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5M21 12H9" /></svg>,
  local: <svg width="18" height="18" viewBox="0 0 24 24" {...P} aria-hidden="true"><path d="M12 21s-7-6.1-7-11a7 7 0 0 1 14 0c0 4.9-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" /></svg>,
  caneta: <svg width="20" height="20" viewBox="0 0 24 24" {...P} strokeWidth={2.4} aria-hidden="true"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></svg>,
};

/* ---------- Estrutura de página ---------- */
export function Topo({ direita }: { direita?: ReactNode }) {
  return (
    <header className="topo">
      <img className="logo" src="/logo.png" alt="Cariri Geradores" />
      {direita}
    </header>
  );
}

export function TopoVoltar({ titulo, sub, voltar }: { titulo: string; sub?: string; voltar?: string }) {
  const nav = useNavigate();
  return (
    <header className="topo-voltar">
      {voltar ? (
        <Link to={voltar} className="redondo" aria-label="Voltar">{Icone.voltar}</Link>
      ) : (
        <button type="button" className="redondo" aria-label="Voltar" onClick={() => nav(-1)}>{Icone.voltar}</button>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1, minWidth: 0 }}>
        <h1>{titulo}</h1>
        {sub && <span className="sub">{sub}</span>}
      </div>
    </header>
  );
}

export function FaixaOffline() {
  const { online, fila } = useDados();
  const pend = fila.length;
  if (online && !pend) return null;
  return (
    <Link to="/envio" className="faixa-offline">
      <span style={{ color: 'var(--amarelo)', flex: 'none' }}>{Icone.semSinal}</span>
      <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 1 }}>
        <b>{online ? 'Enviando registros…' : 'Sem sinal · pode continuar'}</b>
        <span className="pequeno" style={{ color: 'var(--suave2)' }}>
          {pend ? `${pend} registro${pend > 1 ? 's' : ''} no celular, ${pend > 1 ? 'enviam' : 'envia'} sozinho${pend > 1 ? 's' : ''}` : 'Tudo o que fizer fica salvo no celular'}
        </span>
      </span>
      <span aria-hidden="true" style={{ color: 'var(--amarelo)', fontWeight: 800 }}>›</span>
    </Link>
  );
}

export function NavInferior() {
  const { dono } = useAuth();
  const { pathname } = useLocation();
  const itens = [
    dono ? { to: '/painel', rotulo: 'Painel', icone: Icone.grafico } : { to: '/', rotulo: 'Início', icone: Icone.casa },
    { to: '/agenda', rotulo: 'Agenda', icone: Icone.agenda },
    { to: '/geradores', rotulo: 'Geradores', icone: Icone.raio },
    { to: '/ordens', rotulo: 'Ordens', icone: Icone.ordens },
    { to: '/manutencao', rotulo: 'Manutenção', icone: Icone.chave },
  ];
  return (
    <nav className="nav" aria-label="Navegação principal">
      {itens.map((i) => {
        const ativo = i.to === '/' ? pathname === '/' : pathname.startsWith(i.to);
        return (
          <Link key={i.to} to={i.to} className={ativo ? 'ativo' : ''} aria-current={ativo ? 'page' : undefined}>
            {i.icone}{i.rotulo}
          </Link>
        );
      })}
    </nav>
  );
}

/* ---------- Campos ---------- */
export function Campo({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return <label className="campo">{rotulo}{children}</label>;
}

export function Escolha<T extends string>({ opcoes, valor, onChange, rotulo, colunas, rotulos }: {
  opcoes: readonly T[]; valor: T; onChange: (v: T) => void; rotulo: string; colunas?: number; rotulos?: Record<string, string>;
}) {
  return (
    <div role="radiogroup" aria-label={rotulo} className={colunas ? 'chips grade' : 'chips'}
      style={colunas ? { gridTemplateColumns: `repeat(${colunas}, minmax(0, 1fr))` } : undefined}>
      {opcoes.map((o) => (
        <button key={o} type="button" role="radio" aria-checked={o === valor} className="chip" onClick={() => onChange(o)}>
          {rotulos?.[o] ?? o}
        </button>
      ))}
    </div>
  );
}

export type FotoNova = { tipo: string; blob: Blob; url: string };

export function SeletorFotos({ tipos, fotos, onChange }: { tipos: string[]; fotos: FotoNova[]; onChange: (f: FotoNova[]) => void }) {
  return (
    <div className="fotos" style={{ gridTemplateColumns: `repeat(${Math.min(tipos.length, 3)}, minmax(0, 1fr))` }}>
      {tipos.map((t) => {
        const f = fotos.find((x) => x.tipo === t);
        return (
          <label key={t} className="foto-slot">
            {f ? <img src={f.url} alt={`Foto ${t}`} /> : <>{Icone.camera}{t}</>}
            {f && <span className="ok" aria-hidden="true">✓</span>}
            <input type="file" accept="image/*" capture="environment" aria-label={`Foto ${t}`}
              onChange={async (e) => {
                const arq = e.target.files?.[0];
                if (!arq) return;
                const blob = await comprimirFoto(arq);
                onChange([...fotos.filter((x) => x.tipo !== t), { tipo: t, blob, url: URL.createObjectURL(blob) }]);
              }} />
          </label>
        );
      })}
    </div>
  );
}

export function ImagemArquivo({ path, alt, style }: { path: string; alt: string; style?: React.CSSProperties }) {
  const [url, setUrl] = useState('');
  useEffect(() => { let v = true; urlArquivo(path).then((u) => v && setUrl(u)); return () => { v = false; }; }, [path]);
  if (!url) return <span style={{ ...style, background: 'var(--borda)', display: 'block' }} />;
  return <img src={url} alt={alt} style={style} />;
}

/* ---------- Assinatura com o dedo ---------- */
export function Assinatura({ onChange }: { onChange: (b: Blob | null) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [vazio, setVazio] = useState(true);
  useEffect(() => {
    const el = ref.current!;
    const ctx = el.getContext('2d')!;
    ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#0B0B0D';
    let desenhando = false;
    const ponto = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      return { x: (e.clientX - r.left) * (el.width / r.width), y: (e.clientY - r.top) * (el.height / r.height) };
    };
    const down = (e: PointerEvent) => { desenhando = true; el.setPointerCapture(e.pointerId); const p = ponto(e); ctx.beginPath(); ctx.moveTo(p.x, p.y); };
    const move = (e: PointerEvent) => { if (!desenhando) return; const p = ponto(e); ctx.lineTo(p.x, p.y); ctx.stroke(); setVazio(false); };
    const up = () => {
      if (!desenhando) return;
      desenhando = false;
      el.toBlob((b) => onChange(b), 'image/png');
    };
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    return () => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); };
  }, [onChange]);
  return (
    <div className="pilha" style={{ gap: 6 }}>
      <div className="entre">
        <span style={{ fontSize: 13, fontWeight: 700 }}>Assinatura</span>
        <button type="button" className="link-botao" onClick={() => {
          const el = ref.current!; el.getContext('2d')!.clearRect(0, 0, el.width, el.height); setVazio(true); onChange(null);
        }}>Limpar</button>
      </div>
      <div className="assinatura">
        <canvas ref={ref} width={700} height={360} aria-label="Área para assinar com o dedo" />
        {vazio && <span className="dica">Assine aqui com o dedo</span>}
        <span className="linha-ass" />
      </div>
    </div>
  );
}

/* ---------- Mensagem rápida ---------- */
export function useToast() {
  const [msg, setMsg] = useState('');
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(''), 3200); return () => clearTimeout(t); }, [msg]);
  const el = msg ? <div className="toast" role="status">{msg}</div> : null;
  return { toast: setMsg, toastEl: el };
}

export function mensagemSalvo(r: 'enviado' | 'no-celular', base: string) {
  return r === 'enviado' ? base : `${base} (salvo no celular, envia quando tiver sinal)`;
}
