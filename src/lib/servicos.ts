import imageCompression from 'browser-image-compression';
import { supabase, BUCKET } from './supabase';

/** Reduz a foto para caber bastante no plano grátis (cerca de 150 a 250 KB cada). */
export async function comprimirFoto(arquivo: File | Blob): Promise<Blob> {
  try {
    return await imageCompression(arquivo as File, { maxSizeMB: 0.25, maxWidthOrHeight: 1400, useWebWorker: true, fileType: 'image/jpeg' });
  } catch {
    return arquivo;
  }
}

const urlCache = new Map<string, string>();
export async function urlArquivo(path: string) {
  if (urlCache.has(path)) return urlCache.get(path)!;
  const { data } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600);
  if (data?.signedUrl) urlCache.set(path, data.signedUrl);
  return data?.signedUrl ?? '';
}

export type DadosCnpj = { nome: string; fantasia: string; telefone: string; cep: string; endereco: string; cidade: string; situacao: string };

/** Consulta pública e gratuita de CNPJ (BrasilAPI, com dados da Receita Federal). */
export async function buscarCnpj(cnpj: string): Promise<DadosCnpj> {
  const d = cnpj.replace(/\D/g, '');
  if (d.length !== 14) throw new Error('O CNPJ precisa ter 14 números.');
  const r = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${d}`);
  if (r.status === 404) throw new Error('CNPJ não encontrado na Receita.');
  if (!r.ok) throw new Error('Não deu para consultar agora. Tente de novo em instantes.');
  const j = await r.json();
  const tel = String(j.ddd_telefone_1 || '').replace(/\D/g, '');
  return {
    nome: j.razao_social || '',
    fantasia: j.nome_fantasia || '',
    telefone: tel,
    cep: String(j.cep || ''),
    endereco: [j.descricao_tipo_de_logradouro, j.logradouro].filter(Boolean).join(' ') + (j.numero ? `, ${j.numero}` : '') + (j.bairro ? ` - ${j.bairro}` : ''),
    cidade: j.municipio ? `${j.municipio} - ${j.uf}` : '',
    situacao: j.descricao_situacao_cadastral || '',
  };
}

/** Consulta pública e gratuita de CEP (ViaCEP). */
export async function buscarCep(cep: string) {
  const d = cep.replace(/\D/g, '');
  if (d.length !== 8) throw new Error('O CEP precisa ter 8 números.');
  const r = await fetch(`https://viacep.com.br/ws/${d}/json/`);
  const j = await r.json();
  if (j.erro) throw new Error('CEP não encontrado.');
  return { endereco: [j.logradouro, j.bairro].filter(Boolean).join(' - '), cidade: `${j.localidade} - ${j.uf}` };
}

export async function chamarAdmin(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke('admin-usuarios', { body });
  if (error) {
    let msg = error.message;
    try { const j = await (error as any).context?.json(); if (j?.erro) msg = j.erro; } catch { /* sem detalhe */ }
    throw new Error(msg);
  }
  if (data?.erro) throw new Error(data.erro);
  return data as { ok: boolean; senha?: string };
}

export function localizacao(): Promise<{ lat: number; lng: number } | null> {
  return new Promise((ok) => {
    if (!navigator.geolocation) return ok(null);
    navigator.geolocation.getCurrentPosition(
      (p) => ok({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => ok(null),
      { timeout: 8000, maximumAge: 300000 },
    );
  });
}

export function baixarArquivo(nome: string, conteudo: Blob) {
  const url = URL.createObjectURL(conteudo);
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function paraCsv(linhas: Record<string, unknown>[]) {
  if (!linhas.length) return '';
  const cols = Object.keys(linhas[0]);
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
    return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '\ufeff' + [cols.join(';'), ...linhas.map((l) => cols.map((c) => esc(l[c])).join(';'))].join('\n');
}
