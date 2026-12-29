/**
 * Camada de dados com modo sem internet.
 * - Carrega as tabelas e guarda uma cópia no celular (IndexedDB).
 * - Toda gravação entra numa fila. Se tiver internet, vai na hora;
 *   se não tiver, fica no celular e é enviada sozinha quando o sinal voltar.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { get, set } from 'idb-keyval';
import { supabase, BUCKET } from './supabase';
import type { Agendamento, Cliente, Config, Financeiro, Gerador, Manutencao, Ordem, Visita } from './types';

export type Tabela =
  | 'config' | 'clientes' | 'geradores' | 'ordens' | 'visitas' | 'manutencoes' | 'fotos' | 'agendamentos'
  | 'ordens_financeiro' | 'precos_geradores' | 'custos_manutencao' | 'config_financeiro';

const CHAVE_PK: Partial<Record<Tabela, string>> = {
  ordens_financeiro: 'ordem_id',
  precos_geradores: 'gerador_id',
  custos_manutencao: 'manutencao_id',
};
const pk = (t: Tabela) => CHAVE_PK[t] ?? 'id';

const TABELAS_GERAIS: Tabela[] = ['config', 'clientes', 'geradores', 'ordens', 'visitas', 'manutencoes', 'fotos', 'agendamentos'];
const TABELAS_DONO: Tabela[] = ['ordens_financeiro', 'precos_geradores', 'custos_manutencao', 'config_financeiro'];

type Linha = Record<string, any>;

export type Operacao =
  | { tipo: 'insert' | 'upsert'; tabela: Tabela; dados: Linha }
  | { tipo: 'update'; tabela: Tabela; dados: Linha; id: string }
  | { tipo: 'delete'; tabela: Tabela; id: string }
  | { tipo: 'upload'; path: string; arquivo: Blob };

type ItemFila = { id: string; descricao: string; criado_em: string; ops: Operacao[]; feitas: number; erro?: string };

export type Banco = {
  config: Config | null;
  clientes: Cliente[];
  geradores: Gerador[];
  ordens: Ordem[];
  visitas: Visita[];
  manutencoes: Manutencao[];
  agendamentos: Agendamento[];
  fotos: { id: string; ordem_id: string | null; visita_id: string | null; gerador_id: string | null; tipo: string | null; path: string; created_at: string }[];
  ordens_financeiro: Financeiro[];
  precos_geradores: { gerador_id: string; diaria: number }[];
  custos_manutencao: { manutencao_id: string; custo: number }[];
  config_financeiro: { id: number; preco_diesel: number } | null;
};

const VAZIO: Banco = {
  config: null, clientes: [], geradores: [], ordens: [], visitas: [], manutencoes: [], fotos: [], agendamentos: [],
  ordens_financeiro: [], precos_geradores: [], custos_manutencao: [], config_financeiro: null,
};

type Ctx = {
  db: Banco;
  carregando: boolean;
  online: boolean;
  fila: ItemFila[];
  ultimaSinc: string | null;
  recarregar: () => Promise<void>;
  salvar: (descricao: string, ops: Operacao[]) => Promise<'enviado' | 'no-celular'>;
  sincronizar: () => Promise<void>;
};

const DadosCtx = createContext<Ctx | null>(null);

function erroDeRede(e: any) {
  const m = String(e?.message || e || '').toLowerCase();
  return !navigator.onLine || m.includes('failed to fetch') || m.includes('network') || m.includes('load failed') || m.includes('fetch');
}

async function executar(op: Operacao) {
  if (op.tipo === 'upload') {
    const { error } = await supabase.storage.from(BUCKET).upload(op.path, op.arquivo, { upsert: true, contentType: op.arquivo.type || 'image/jpeg' });
    if (error && !String(error.message).toLowerCase().includes('exists')) throw error;
    return;
  }
  if (op.tipo === 'insert') {
    const { error } = await supabase.from(op.tabela).insert(op.dados);
    if (error && error.code !== '23505') throw error; // 23505 = já existe (reenvio)
    return;
  }
  if (op.tipo === 'upsert') {
    const { error } = await supabase.from(op.tabela).upsert(op.dados, { onConflict: pk(op.tabela) });
    if (error) throw error;
    return;
  }
  if (op.tipo === 'delete') {
    const { error } = await supabase.from(op.tabela).delete().eq(pk(op.tabela), op.id);
    if (error) throw error;
    return;
  }
  if (op.tipo === 'update') {
    const { error } = await supabase.from(op.tabela).update(op.dados).eq(pk(op.tabela), op.id);
    if (error) throw error;
  }
}

/** Aplica a operação na cópia local, para a tela já mostrar o que foi feito. */
function aplicar(db: Banco, op: Operacao): Banco {
  if (op.tipo === 'upload') return db;
  const t = op.tabela as keyof Banco;
  const atual = db[t] as any;
  if (op.tipo === 'delete') {
    return { ...db, [t]: (Array.isArray(atual) ? atual : []).filter((l: Linha) => l[pk(op.tabela)] !== op.id) };
  }
  if (t === 'config' || t === 'config_financeiro') {
    return { ...db, [t]: { ...(atual || {}), ...op.dados } };
  }
  const lista: Linha[] = Array.isArray(atual) ? atual : [];
  const chave = pk(op.tabela);
  const id = op.tipo === 'update' ? op.id : op.dados[chave];
  const i = lista.findIndex((l) => l[chave] === id);
  let nova: Linha[];
  if (i >= 0) {
    nova = lista.slice();
    nova[i] = { ...lista[i], ...op.dados };
  } else if (op.tipo === 'update') {
    nova = lista;
  } else {
    nova = [...lista, { created_at: new Date().toISOString(), ...op.dados }];
  }
  return { ...db, [t]: nova };
}

export function DadosProvider({ children, dono, usuarioId }: { children: ReactNode; dono: boolean; usuarioId: string }) {
  const [db, setDb] = useState<Banco>(VAZIO);
  const [carregando, setCarregando] = useState(true);
  const [online, setOnline] = useState(navigator.onLine);
  const [fila, setFila] = useState<ItemFila[]>([]);
  const [ultimaSinc, setUltimaSinc] = useState<string | null>(null);
  const filaRef = useRef<ItemFila[]>([]);
  const sincronizando = useRef(false);
  const chaveCache = `cache:${usuarioId}`;
  const chaveFila = `fila:${usuarioId}`;

  const gravarFila = useCallback(async (f: ItemFila[]) => {
    filaRef.current = f;
    setFila(f);
    await set(chaveFila, f);
  }, [chaveFila]);

  const recarregar = useCallback(async () => {
    if (!navigator.onLine) return;
    const tabelas = dono ? [...TABELAS_GERAIS, ...TABELAS_DONO] : TABELAS_GERAIS;
    const resultados = await Promise.all(tabelas.map((t) => supabase.from(t).select('*')));
    if (resultados.some((r) => r.error && erroDeRede(r.error))) return;
    let novo: Banco = { ...VAZIO };
    tabelas.forEach((t, i) => {
      const rows = resultados[i].data ?? [];
      (novo as any)[t] = t === 'config' || t === 'config_financeiro' ? rows[0] ?? null : rows;
    });
    // o que ainda está na fila continua aparecendo
    for (const item of filaRef.current) for (const op of item.ops.slice(item.feitas)) novo = aplicar(novo, op);
    setDb(novo);
    await set(chaveCache, novo);
  }, [dono, chaveCache]);

  const sincronizar = useCallback(async () => {
    if (sincronizando.current || !navigator.onLine) return;
    sincronizando.current = true;
    try {
      let f = filaRef.current.slice();
      while (f.length) {
        const item = { ...f[0] };
        try {
          while (item.feitas < item.ops.length) {
            await executar(item.ops[item.feitas]);
            item.feitas++;
          }
          f = f.slice(1);
          await gravarFila(f);
        } catch (e) {
          if (erroDeRede(e)) {
            f[0] = item;
            await gravarFila(f);
            break;
          }
          // erro de regra (ex.: sem permissão): guarda o motivo e segue com o resto
          // nunca vazio: sem motivo gravado, a fila tentaria de novo sem parar
          item.erro = (e as Error)?.message || 'O banco de dados recusou o registro.';
          f = [...f.slice(1), item];
          await gravarFila(f);
          if (f.every((x) => x.erro)) break;
        }
      }
      if (!filaRef.current.some((x) => !x.erro)) {
        setUltimaSinc(new Date().toISOString());
        await recarregar();
      }
    } finally {
      sincronizando.current = false;
    }
  }, [gravarFila, recarregar]);

  const salvar = useCallback(async (descricao: string, ops: Operacao[]) => {
    setDb((d) => ops.reduce(aplicar, d));
    const item: ItemFila = { id: crypto.randomUUID(), descricao, criado_em: new Date().toISOString(), ops, feitas: 0 };
    await gravarFila([...filaRef.current, item]);
    if (!navigator.onLine) return 'no-celular' as const;
    await sincronizar();
    const ficou = filaRef.current.find((x) => x.id === item.id);
    if (ficou?.erro) {
      await gravarFila(filaRef.current.filter((x) => x.id !== item.id));
      await recarregar();
      throw new Error(ficou.erro);
    }
    return ficou ? ('no-celular' as const) : ('enviado' as const);
  }, [gravarFila, sincronizar, recarregar]);

  useEffect(() => {
    let vivo = true;
    (async () => {
      const [cache, filaSalva] = await Promise.all([get(chaveCache), get(chaveFila)]);
      if (!vivo) return;
      if (filaSalva) { filaRef.current = filaSalva; setFila(filaSalva); }
      if (cache) setDb({ ...VAZIO, ...cache }); // cópia de versão antiga pode não ter as tabelas novas
      await recarregar();
      if (vivo) setCarregando(false);
      sincronizar();
    })();
    const on = () => { setOnline(true); sincronizar(); };
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    const timer = setInterval(() => { if (navigator.onLine && filaRef.current.length) sincronizar(); }, 60000);
    return () => { vivo = false; window.removeEventListener('online', on); window.removeEventListener('offline', off); clearInterval(timer); };
  }, [chaveCache, chaveFila, recarregar, sincronizar]);

  const valor = useMemo(() => ({ db, carregando, online, fila, ultimaSinc, recarregar, salvar, sincronizar }),
    [db, carregando, online, fila, ultimaSinc, recarregar, salvar, sincronizar]);
  return <DadosCtx.Provider value={valor}>{children}</DadosCtx.Provider>;
}

export function useDados() {
  const c = useContext(DadosCtx);
  if (!c) throw new Error('useDados fora do DadosProvider');
  return c;
}

export function novoId() {
  return crypto.randomUUID();
}
