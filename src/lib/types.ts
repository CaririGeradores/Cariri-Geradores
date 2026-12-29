export type Papel = 'proprietario' | 'operador';

export type Permissoes = {
  abrir_os?: boolean;
  visita?: boolean;
  devolucao?: boolean;
  manutencao?: boolean;
  cad_clientes?: boolean;
  cad_geradores?: boolean;
  config_manutencao?: boolean;
  cancelar_os?: boolean;
};

export type Perfil = {
  id: string;
  nome: string;
  celular: string | null;
  papel: Papel;
  permissoes: Permissoes;
  ativo: boolean;
  trocar_senha: boolean;
  ultimo_acesso: string | null;
};

export type Servico = 'oleo' | 'filtro_oleo' | 'filtro_diesel' | 'filtro_ar' | 'correia';

export type Config = {
  id: number;
  intervalos: Record<Servico, number>;
  aviso_horas: number;
  bloquear_vencida: boolean;
  empresa: { nome: string; razao: string; cnpj: string; endereco: string; cidade: string; whatsapp: string; instagram: string };
  clausulas: string[];
};

export type Cliente = {
  id: string;
  tipo: 'pj' | 'pf';
  nome: string;
  fantasia: string | null;
  documento: string | null;
  whatsapp: string | null;
  cep: string | null;
  endereco: string | null;
  cidade: string | null;
  obs: string | null;
  created_at?: string;
};

export type Gerador = {
  id: string;
  codigo: string;
  kva: number | null;
  marca: string | null;
  modelo: string | null;
  serie: string | null;
  tanque_l: number | null;
  horimetro: number;
  ultimas: Partial<Record<Servico, number>>;
  intervalo_oleo: number | null;
  status: 'patio' | 'campo' | 'manutencao';
  foto_path: string | null;
  ativo: boolean;
};

export type Ordem = {
  id: string;
  numero: number | null;
  cliente_id: string | null;
  gerador_id: string | null;
  endereco_obra: string | null;
  lat: number | null;
  lng: number | null;
  saida: string;
  previsao_volta: string | null;
  volta: string | null;
  horimetro_saida: number | null;
  horimetro_volta: number | null;
  tanque_saida: string | null;
  tanque_volta: string | null;
  checklist_volta: Record<string, boolean> | null;
  destino_volta: string | null;
  status: 'aberta' | 'fechada' | 'cancelada';
  termo_nome: string | null;
  termo_cpf: string | null;
  termo_assinatura_path: string | null;
  termo_assinado_em: string | null;
  created_by?: string | null;
  created_at?: string;
};

export type Financeiro = {
  ordem_id: string;
  diaria: number;
  diarias: number | null;
  valor_diesel: number;
  total: number;
  pago: boolean;
  pago_em: string | null;
};

export type Visita = {
  id: string;
  ordem_id: string;
  tipo: string;
  horimetro: number | null;
  litros: number;
  cobrar_diesel: boolean;
  obs: string | null;
  created_by?: string | null;
  created_at: string;
};

export type Agendamento = {
  id: string;
  data: string;
  hora: string | null;
  descricao: string;
  cliente_id: string | null;
  equipe: boolean;
  feito: boolean;
  feito_em: string | null;
  created_by?: string | null;
  created_at?: string;
};

export type Manutencao = {
  id: string;
  gerador_id: string;
  servicos: Servico[];
  horimetro: number | null;
  quem: string | null;
  created_at: string;
};
