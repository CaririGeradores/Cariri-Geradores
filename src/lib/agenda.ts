import type { Agendamento } from './types';
import { hoje } from './format';

export function somarDias(iso: string, n: number) {
  const d = new Date(iso + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const maiuscula = (s: string) => s[0].toUpperCase() + s.slice(1);

/** "Hoje", "Amanhã" ou "Sexta-feira, 2 de janeiro" (com o ano, quando não for o atual). */
export function nomeDoDia(iso: string) {
  const h = hoje();
  if (iso === h) return 'Hoje';
  if (iso === somarDias(h, 1)) return 'Amanhã';
  if (iso === somarDias(h, -1)) return 'Ontem';
  return maiuscula(new Date(iso + 'T12:00:00').toLocaleDateString('pt-BR', {
    weekday: 'long', day: 'numeric', month: 'long', year: iso.slice(0, 4) === h.slice(0, 4) ? undefined : 'numeric',
  }));
}

export function nomeDoMes(mes: string) {
  return maiuscula(new Date(mes + '-15T12:00:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }));
}

export const horaCurta = (h: string | null) => (h ? h.slice(0, 5) : '');

/** Por data; no mesmo dia, os sem hora vêm primeiro. */
export function porData(a: Agendamento, b: Agendamento) {
  return a.data.localeCompare(b.data) || (a.hora ?? '').localeCompare(b.hora ?? '') || (a.created_at ?? '').localeCompare(b.created_at ?? '');
}

export const atrasado = (a: Agendamento) => !a.feito && a.data < hoje();

/** Troca a mensagem técnica quando o banco ainda não tem a tabela da agenda. */
export function erroAgenda(e: unknown) {
  const m = (e as Error)?.message || String(e);
  return (/agendamentos/.test(m) && /(schema cache|does not exist|find the table)/i.test(m)) || m === 'O banco de dados recusou o registro.'
    ? 'Não consegui salvar. A agenda ainda não foi ligada no banco de dados: falta rodar o arquivo agenda.sql no Supabase.' : m;
}
