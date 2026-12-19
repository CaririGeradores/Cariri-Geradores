import type { Config, Gerador, Servico } from './types';

export const NOMES_SERVICO: Record<Servico, string> = {
  oleo: 'Troca de óleo',
  filtro_oleo: 'Filtro de óleo',
  filtro_diesel: 'Filtro de diesel',
  filtro_ar: 'Filtro de ar',
  correia: 'Correia',
};
export const SERVICOS = Object.keys(NOMES_SERVICO) as Servico[];

export const NIVEIS_TANQUE = ['1/4', '1/2', '3/4', 'Cheio'];

export function num(n: number | null | undefined, casas = 0) {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  return n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
}

export function reais(n: number | null | undefined) {
  if (n === null || n === undefined) return 'R$ —';
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function data(iso: string | null | undefined, comHora = false) {
  if (!iso) return '—';
  const d = new Date(iso.length === 10 ? iso + 'T12:00:00' : iso);
  const base = d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  return comHora ? `${base} ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : base;
}

export function hoje() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

/** Quantas diárias: cada dia iniciado conta, mínimo 1. */
export function diariasEntre(inicio: string, fim: string | null) {
  const a = new Date(inicio).getTime();
  const b = fim ? new Date(fim).getTime() : Date.now();
  return Math.max(1, Math.ceil((b - a) / 86400000));
}

export function diasDesde(iso: string) {
  return Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86400000));
}

export type StatusServico = { servico: Servico; intervalo: number; desde: number; falta: number };

export function statusManutencao(g: Gerador, cfg: Config | null): StatusServico[] {
  const ints = cfg?.intervalos ?? { oleo: 250, filtro_oleo: 250, filtro_diesel: 500, filtro_ar: 500, correia: 1000 };
  return SERVICOS.map((s) => {
    const intervalo = s === 'oleo' && g.intervalo_oleo ? g.intervalo_oleo : ints[s];
    const ultima = g.ultimas?.[s] ?? 0;
    const desde = Math.max(0, (g.horimetro ?? 0) - ultima);
    return { servico: s, intervalo, desde, falta: intervalo - desde };
  });
}

/** O serviço mais urgente do gerador. */
export function pior(g: Gerador, cfg: Config | null) {
  return statusManutencao(g, cfg).sort((a, b) => a.falta - b.falta)[0];
}

export function corFalta(falta: number, aviso: number) {
  if (falta < 0) return 'var(--laranja)';
  if (falta <= aviso) return 'var(--amarelo)';
  return 'var(--verde)';
}

export function rotuloStatusGerador(s: Gerador['status']) {
  return s === 'campo' ? 'Em campo' : s === 'manutencao' ? 'Manutenção' : 'Pátio';
}

export function mascaraCnpj(v: string) {
  const d = v.replace(/\D/g, '').slice(0, 14);
  return d.replace(/^(\d{2})(\d)/, '$1.$2').replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1/$2').replace(/(\d{4})(\d)/, '$1-$2');
}
export function mascaraCpf(v: string) {
  const d = v.replace(/\D/g, '').slice(0, 11);
  return d.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2');
}
export function mascaraCelular(v: string) {
  const d = v.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}
export function mascaraCep(v: string) {
  const d = v.replace(/\D/g, '').slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
}

export function numeroOS(n: number | null | undefined) {
  return n ? `#${String(n).padStart(4, '0')}` : '(enviando)';
}

export function paraNumero(v: string) {
  const n = Number(String(v).replace(/\./g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
}
