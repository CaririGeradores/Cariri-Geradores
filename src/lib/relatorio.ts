import type { Banco } from './dados';

const DIA = 86400000;

export function calcularPeriodo(db: Banco, ini: string, fim: string) {
  const a = new Date(ini + 'T00:00:00').getTime();
  const b = new Date(fim + 'T23:59:59').getTime();
  const agora = Date.now();
  const diasPeriodo = Math.max(1, Math.round((Math.min(b, agora) - a) / DIA));
  const dentro = (iso: string) => { const t = new Date(iso).getTime(); return t >= a && t <= b; };

  const ordens = db.ordens.filter((o) => {
    if (o.status === 'cancelada') return false;
    const s = new Date(o.saida).getTime();
    const v = o.volta ? new Date(o.volta).getTime() : agora;
    return s <= b && v >= a;
  });
  const diasNoPeriodo = (o: (typeof ordens)[number]) => {
    const s = Math.max(new Date(o.saida).getTime(), a);
    const v = Math.min(o.volta ? new Date(o.volta).getTime() : agora, b);
    return Math.max(0, Math.ceil((v - s) / DIA));
  };
  const visitas = db.visitas.filter((v) => dentro(v.created_at));
  const manut = db.manutencoes.filter((m) => dentro(m.created_at));
  const fechadas = db.ordens.filter((o) => o.status === 'fechada' && o.volta && dentro(o.volta));
  const fin = (id: string) => db.ordens_financeiro.find((f) => f.ordem_id === id);

  const faturado = fechadas.reduce((s, o) => s + (fin(o.id)?.total ?? 0), 0);
  const recebido = fechadas.reduce((s, o) => s + (fin(o.id)?.pago ? fin(o.id)!.total : 0), 0);
  const custoManut = manut.reduce((s, m) => s + (db.custos_manutencao.find((c) => c.manutencao_id === m.id)?.custo ?? 0), 0);
  const litros = visitas.reduce((s, v) => s + (v.litros || 0), 0);
  const diarias = ordens.reduce((s, o) => s + diasNoPeriodo(o), 0);
  const frota = db.geradores.filter((g) => g.ativo);

  const porGerador = frota.map((g) => {
    const os = ordens.filter((o) => o.gerador_id === g.id);
    const d = os.reduce((s, o) => s + diasNoPeriodo(o), 0);
    const horas = os.reduce((s, o) => s + Math.max(0, (o.horimetro_volta ?? (o.status === 'aberta' ? g.horimetro : o.horimetro_saida ?? 0)) - (o.horimetro_saida ?? 0)), 0);
    const diesel = visitas.filter((v) => os.some((o) => o.id === v.ordem_id)).reduce((s, v) => s + (v.litros || 0), 0);
    const fat = fechadas.filter((o) => o.gerador_id === g.id).reduce((s, o) => s + (fin(o.id)?.total ?? 0), 0);
    return { g, diarias: d, horas, diesel, faturado: fat, ocupacao: Math.min(1, d / diasPeriodo), os: os.length };
  }).sort((x, y) => y.diarias - x.diarias);

  const porCliente = db.clientes.map((c) => {
    const os = ordens.filter((o) => o.cliente_id === c.id);
    const fat = fechadas.filter((o) => o.cliente_id === c.id).reduce((s, o) => s + (fin(o.id)?.total ?? 0), 0);
    const aReceber = fechadas.filter((o) => o.cliente_id === c.id && !fin(o.id)?.pago).reduce((s, o) => s + (fin(o.id)?.total ?? 0), 0);
    const diesel = visitas.filter((v) => os.some((o) => o.id === v.ordem_id)).reduce((s, v) => s + (v.litros || 0), 0);
    return { c, os: os.length, diarias: os.reduce((s, o) => s + diasNoPeriodo(o), 0), diesel, faturado: fat, aReceber };
  }).filter((x) => x.os > 0).sort((x, y) => y.faturado - x.faturado || y.diarias - x.diarias);

  const horasTot = porGerador.reduce((s, x) => s + x.horas, 0);

  return {
    diasPeriodo, ordens, fechadas, visitas, manut, faturado, recebido, aReceber: faturado - recebido, custoManut, litros, diarias,
    ocupacao: frota.length ? diarias / (diasPeriodo * frota.length) : 0, horasTot, porGerador, porCliente,
    diasNoPeriodo, fin,
  };
}
