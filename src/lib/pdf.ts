import { jsPDF } from 'jspdf';
import type { Cliente, Config, Gerador, Ordem } from './types';
import { data, num, numeroOS } from './format';
import { baixarArquivo, urlArquivo } from './servicos';

async function paraDataUrl(src: string | Blob): Promise<string | null> {
  try {
    const blob = typeof src === 'string' ? await (await fetch(src)).blob() : src;
    return await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.readAsDataURL(blob); });
  } catch {
    return null;
  }
}

export async function gerarTermoPdf(o: Ordem, c: Cliente | undefined, g: Gerador | undefined, cfg: Config | null, assinatura?: Blob | null) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const emp = cfg?.empresa;
  const M = 16;
  let y = 16;

  const logo = await paraDataUrl('/logo-completa.png');
  doc.setFillColor(11, 11, 13);
  doc.rect(0, 0, 210, 34, 'F');
  if (logo) doc.addImage(logo, 'PNG', M, 4, 58, 26);
  doc.setTextColor(242, 226, 5);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('TERMO DE ENTREGA DE EQUIPAMENTO', 210 - M, 16, { align: 'right' });
  doc.setTextColor(220, 220, 220);
  doc.setFontSize(10);
  doc.text(`OS ${numeroOS(o.numero)}`, 210 - M, 23, { align: 'right' });
  y = 44;

  doc.setTextColor(20, 20, 20);
  const bloco = (titulo: string, linhas: string[]) => {
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(110, 110, 110);
    doc.text(titulo.toUpperCase(), M, y); y += 5;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5); doc.setTextColor(20, 20, 20);
    for (const l of linhas.filter(Boolean)) {
      const partes = doc.splitTextToSize(l, 210 - 2 * M);
      doc.text(partes, M, y); y += partes.length * 5;
    }
    y += 4;
  };

  bloco('Locadora', [
    `${emp?.nome || 'Cariri Geradores'}${emp?.razao ? ` · ${emp.razao}` : ''}`,
    emp?.cnpj ? `CNPJ ${emp.cnpj}` : '',
    [emp?.endereco, emp?.cidade].filter(Boolean).join(', '),
    [emp?.whatsapp ? `WhatsApp ${emp.whatsapp}` : '', emp?.instagram || ''].filter(Boolean).join(' · '),
  ]);
  bloco('Contratante', [
    c?.nome || '',
    [c?.documento ? `${c.tipo === 'pj' ? 'CNPJ' : 'CPF'} ${c.documento}` : '', c?.whatsapp ? `Tel. ${c.whatsapp}` : ''].filter(Boolean).join(' · '),
    `Local de uso: ${o.endereco_obra || [c?.endereco, c?.cidade].filter(Boolean).join(', ') || '—'}`,
  ]);
  bloco('Equipamento e saída', [
    `Gerador ${g?.codigo ?? '—'}${g?.kva ? ` · ${num(g.kva)} kVA` : ''}${g?.marca ? ` · ${g.marca} ${g.modelo ?? ''}` : ''}${g?.serie ? ` · Série ${g.serie}` : ''}`,
    `Saída: ${data(o.saida, true)}   Previsão de volta: ${data(o.previsao_volta)}`,
    `Horímetro na saída: ${num(o.horimetro_saida)} h   Combustível: ${o.tanque_saida ?? '—'}`,
  ]);

  doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(110, 110, 110);
  doc.text('O CONTRATANTE DECLARA QUE', M, y); y += 5;
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(20, 20, 20);
  (cfg?.clausulas ?? []).forEach((cl, i) => {
    const partes = doc.splitTextToSize(`${i + 1}. ${cl}`, 210 - 2 * M);
    doc.text(partes, M, y); y += partes.length * 4.8 + 1.5;
  });

  y = Math.max(y + 8, 220);
  let ass = assinatura ? await paraDataUrl(assinatura) : null;
  if (!ass && o.termo_assinatura_path) ass = await paraDataUrl(await urlArquivo(o.termo_assinatura_path));
  if (ass) doc.addImage(ass, 'PNG', M, y, 70, 36);
  doc.setDrawColor(120, 120, 120);
  doc.line(M, y + 36, M + 90, y + 36);
  doc.setFontSize(10);
  doc.text(o.termo_nome || 'Recebido por', M, y + 42);
  if (o.termo_cpf) doc.text(`CPF ${o.termo_cpf}`, M, y + 47);
  doc.setFontSize(9); doc.setTextColor(110, 110, 110);
  doc.text(`Assinado em ${data(o.termo_assinado_em ?? new Date().toISOString(), true)}${o.lat ? ` · Local ${o.lat.toFixed(5)}, ${o.lng?.toFixed(5)}` : ''}`, M, y + 53);

  return doc.output('blob');
}

export async function compartilharPdf(blob: Blob, nome: string, texto: string) {
  const arquivo = new File([blob], nome, { type: 'application/pdf' });
  const nav = navigator as Navigator & { canShare?: (d: unknown) => boolean };
  if (nav.canShare?.({ files: [arquivo] })) {
    try { await navigator.share({ files: [arquivo], title: nome, text: texto }); return; } catch { /* cancelado */ }
  }
  baixarArquivo(nome, blob);
}
