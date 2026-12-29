-- =========================================================
-- Cariri Geradores — banco de dados (Supabase / PostgreSQL)
-- Cole tudo no SQL Editor do Supabase e clique em "Run".
-- Pode rodar de novo sem problema: só cria o que falta.
-- =========================================================

create extension if not exists pgcrypto;

-- ---------- Perfis (proprietário e operadores) ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null default '',
  celular text,
  papel text not null default 'operador' check (papel in ('proprietario','operador')),
  permissoes jsonb not null default '{
    "abrir_os": true, "visita": true, "devolucao": true, "manutencao": true,
    "cad_clientes": true, "cad_geradores": false, "config_manutencao": false, "cancelar_os": false
  }'::jsonb,
  ativo boolean not null default true,
  trocar_senha boolean not null default false,
  ultimo_acesso timestamptz,
  created_at timestamptz not null default now()
);

-- O primeiro usuário criado vira proprietário. Os outros entram como operador.
create or replace function public.novo_usuario()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, nome, celular, papel)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'nome', ''),
    new.raw_user_meta_data->>'celular',
    case when exists (select 1 from public.profiles where papel = 'proprietario') then 'operador' else 'proprietario' end
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.novo_usuario();

create or replace function public.is_owner()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and papel = 'proprietario' and ativo);
$$;

create or replace function public.is_ativo()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and ativo);
$$;

create or replace function public.tem_perm(chave text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and ativo
      and (papel = 'proprietario' or coalesce((permissoes->>chave)::boolean, false))
  );
$$;

-- Usado na tela de login para saber se ainda falta criar o proprietário.
create or replace function public.existe_proprietario()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where papel = 'proprietario');
$$;
grant execute on function public.existe_proprietario() to anon, authenticated;

create or replace function public.senha_trocada()
returns void language sql security definer set search_path = public as $$
  update public.profiles set trocar_senha = false where id = auth.uid();
$$;

create or replace function public.registrar_acesso()
returns void language sql security definer set search_path = public as $$
  update public.profiles set ultimo_acesso = now() where id = auth.uid();
$$;

-- ---------- Configuração ----------
create table if not exists public.config (
  id int primary key default 1 check (id = 1),
  intervalos jsonb not null default '{"oleo":250,"filtro_oleo":250,"filtro_diesel":500,"filtro_ar":500,"correia":1000}'::jsonb,
  aviso_horas int not null default 50,
  bloquear_vencida boolean not null default true,
  empresa jsonb not null default '{"nome":"Cariri Geradores","razao":"","cnpj":"","endereco":"","cidade":"","whatsapp":"(88) 9.8847-9345","instagram":"@cariri_geradores"}'::jsonb,
  clausulas text[] not null default array[
    'Recebeu o gerador funcionando, com o horímetro, o combustível e o estado mostrados nas fotos.',
    'Fica responsável pelo equipamento até a devolução, inclusive contra furto e mau uso.',
    'Não vai abrir, mover para outro endereço ou ligar outros aparelhos além do combinado sem avisar.',
    'O diesel colocado durante a locação será cobrado conforme o registrado nas visitas.',
    'Os valores e o prazo seguem o que foi combinado com a empresa.'
  ]
);
insert into public.config (id) values (1) on conflict do nothing;

create table if not exists public.config_financeiro (
  id int primary key default 1 check (id = 1),
  preco_diesel numeric not null default 0
);
insert into public.config_financeiro (id) values (1) on conflict do nothing;

-- ---------- Cadastros ----------
create table if not exists public.clientes (
  id uuid primary key default gen_random_uuid(),
  tipo text not null default 'pj' check (tipo in ('pj','pf')),
  nome text not null,
  fantasia text,
  documento text,
  whatsapp text,
  cep text,
  endereco text,
  cidade text,
  obs text,
  created_at timestamptz not null default now()
);

create table if not exists public.geradores (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  kva numeric,
  marca text,
  modelo text,
  serie text,
  tanque_l numeric,
  horimetro numeric not null default 0,
  ultimas jsonb not null default '{}'::jsonb,        -- horímetro da última troca de cada serviço
  intervalo_oleo int,                                 -- vazio = usa o padrão da empresa
  status text not null default 'patio' check (status in ('patio','campo','manutencao')),
  foto_path text,
  ativo boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.precos_geradores (
  gerador_id uuid primary key references public.geradores(id) on delete cascade,
  diaria numeric not null default 0
);

-- ---------- Ordens de serviço ----------
create sequence if not exists public.ordens_numero_seq start 1;

create table if not exists public.ordens (
  id uuid primary key default gen_random_uuid(),
  numero int not null default nextval('public.ordens_numero_seq'),
  cliente_id uuid references public.clientes(id),
  gerador_id uuid references public.geradores(id),
  endereco_obra text,
  lat double precision,
  lng double precision,
  saida timestamptz not null default now(),
  previsao_volta date,
  volta timestamptz,
  horimetro_saida numeric,
  horimetro_volta numeric,
  tanque_saida text,
  tanque_volta text,
  checklist_volta jsonb,
  destino_volta text,
  status text not null default 'aberta' check (status in ('aberta','fechada','cancelada')),
  termo_nome text,
  termo_cpf text,
  termo_assinatura_path text,
  termo_assinado_em timestamptz,
  created_by uuid references auth.users(id) default auth.uid(),
  created_at timestamptz not null default now()
);

create table if not exists public.ordens_financeiro (
  ordem_id uuid primary key references public.ordens(id) on delete cascade,
  diaria numeric not null default 0,
  diarias int,
  valor_diesel numeric not null default 0,
  total numeric not null default 0,
  pago boolean not null default false,
  pago_em timestamptz
);

create table if not exists public.visitas (
  id uuid primary key default gen_random_uuid(),
  ordem_id uuid not null references public.ordens(id) on delete cascade,
  tipo text not null default 'abastecer',
  horimetro numeric,
  litros numeric not null default 0,
  cobrar_diesel boolean not null default true,
  obs text,
  created_by uuid references auth.users(id) default auth.uid(),
  created_at timestamptz not null default now()
);

create table if not exists public.manutencoes (
  id uuid primary key default gen_random_uuid(),
  gerador_id uuid not null references public.geradores(id) on delete cascade,
  servicos text[] not null default '{}',
  horimetro numeric,
  quem text,
  created_by uuid references auth.users(id) default auth.uid(),
  created_at timestamptz not null default now()
);

create table if not exists public.custos_manutencao (
  manutencao_id uuid primary key references public.manutencoes(id) on delete cascade,
  custo numeric not null default 0
);

create table if not exists public.fotos (
  id uuid primary key default gen_random_uuid(),
  ordem_id uuid references public.ordens(id) on delete cascade,
  visita_id uuid references public.visitas(id) on delete cascade,
  gerador_id uuid references public.geradores(id) on delete cascade,
  tipo text,
  path text not null,
  created_by uuid references auth.users(id) default auth.uid(),
  created_at timestamptz not null default now()
);

create index if not exists ordens_status_idx on public.ordens(status);
create index if not exists ordens_saida_idx on public.ordens(saida);
create index if not exists visitas_ordem_idx on public.visitas(ordem_id);
create index if not exists fotos_ordem_idx on public.fotos(ordem_id);

-- ---------- Regras de acesso (RLS) ----------
alter table public.profiles enable row level security;
alter table public.config enable row level security;
alter table public.config_financeiro enable row level security;
alter table public.clientes enable row level security;
alter table public.geradores enable row level security;
alter table public.precos_geradores enable row level security;
alter table public.ordens enable row level security;
alter table public.ordens_financeiro enable row level security;
alter table public.visitas enable row level security;
alter table public.manutencoes enable row level security;
alter table public.custos_manutencao enable row level security;
alter table public.fotos enable row level security;

do $$
declare t text;
begin
  -- limpa políticas antigas para poder rodar de novo
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute (select coalesce(string_agg(format('drop policy if exists %I on public.%I;', policyname, t), ' '), '')
             from pg_policies where schemaname = 'public' and tablename = t);
  end loop;
end $$;

-- perfis
create policy perfis_ler on public.profiles for select using (id = auth.uid() or public.is_owner());
create policy perfis_editar on public.profiles for update using (public.is_owner());

-- configuração: todos leem, quem tem permissão edita
create policy config_ler on public.config for select using (public.is_ativo());
create policy config_editar on public.config for update using (public.tem_perm('config_manutencao'));

-- financeiro: só proprietário
create policy cfin_tudo on public.config_financeiro for all using (public.is_owner()) with check (public.is_owner());
create policy precos_tudo on public.precos_geradores for all using (public.is_owner()) with check (public.is_owner());
create policy ofin_tudo on public.ordens_financeiro for all using (public.is_owner()) with check (public.is_owner());
create policy custos_tudo on public.custos_manutencao for all using (public.is_owner()) with check (public.is_owner());

-- clientes
create policy clientes_ler on public.clientes for select using (public.is_ativo());
create policy clientes_criar on public.clientes for insert with check (public.tem_perm('cad_clientes'));
create policy clientes_editar on public.clientes for update using (public.tem_perm('cad_clientes'));
create policy clientes_apagar on public.clientes for delete using (public.is_owner());

-- geradores (status e horímetro mudam pela operação, então quem está ativo pode atualizar)
create policy geradores_ler on public.geradores for select using (public.is_ativo());
create policy geradores_criar on public.geradores for insert with check (public.tem_perm('cad_geradores'));
create policy geradores_editar on public.geradores for update using (public.is_ativo());
create policy geradores_apagar on public.geradores for delete using (public.is_owner());

-- ordens
create policy ordens_ler on public.ordens for select using (public.is_ativo());
create policy ordens_criar on public.ordens for insert with check (public.tem_perm('abrir_os'));
create policy ordens_editar on public.ordens for update using (public.is_ativo());
create policy ordens_apagar on public.ordens for delete using (public.is_owner());

-- visitas, manutenções e fotos
create policy visitas_ler on public.visitas for select using (public.is_ativo());
create policy visitas_criar on public.visitas for insert with check (public.tem_perm('visita'));
create policy visitas_apagar on public.visitas for delete using (public.is_owner());

create policy manut_ler on public.manutencoes for select using (public.is_ativo());
create policy manut_criar on public.manutencoes for insert with check (public.tem_perm('manutencao'));
create policy manut_apagar on public.manutencoes for delete using (public.is_owner());

create policy fotos_ler on public.fotos for select using (public.is_ativo());
create policy fotos_criar on public.fotos for insert with check (public.is_ativo());
create policy fotos_apagar on public.fotos for delete using (public.is_owner());

-- ---------- Arquivos (fotos e assinaturas) ----------
insert into storage.buckets (id, name, public) values ('arquivos', 'arquivos', false)
  on conflict (id) do nothing;

drop policy if exists arquivos_ler on storage.objects;
drop policy if exists arquivos_enviar on storage.objects;
drop policy if exists arquivos_apagar on storage.objects;
create policy arquivos_ler on storage.objects for select using (bucket_id = 'arquivos' and public.is_ativo());
create policy arquivos_enviar on storage.objects for insert with check (bucket_id = 'arquivos' and public.is_ativo());
create policy arquivos_apagar on storage.objects for delete using (bucket_id = 'arquivos' and public.is_owner());


-- ---------- Agenda (o mesmo conteúdo de agenda.sql) ----------
create table if not exists public.agendamentos (
  id uuid primary key default gen_random_uuid(),
  data date not null,
  hora time,                                                       -- vazio = o dia todo
  descricao text not null check (length(trim(descricao)) > 0),
  cliente_id uuid references public.clientes(id) on delete set null, -- vazio = agendamento livre
  equipe boolean not null default false,                           -- false = só quem criou vê
  feito boolean not null default false,
  feito_em timestamptz,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists agendamentos_data_idx on public.agendamentos(data);

alter table public.agendamentos enable row level security;
revoke all on public.agendamentos from anon;
grant select, insert, update, delete on public.agendamentos to authenticated, service_role;

-- cada um vê o que criou, mais o que foi compartilhado com a equipe
drop policy if exists agenda_ler on public.agendamentos;
drop policy if exists agenda_criar on public.agendamentos;
drop policy if exists agenda_editar on public.agendamentos;
drop policy if exists agenda_apagar on public.agendamentos;
create policy agenda_ler on public.agendamentos for select
  using (public.is_ativo() and (created_by = auth.uid() or equipe));
create policy agenda_criar on public.agendamentos for insert
  with check (public.is_ativo() and created_by = auth.uid());
create policy agenda_editar on public.agendamentos for update
  using (public.is_ativo() and (created_by = auth.uid() or equipe))
  with check (public.is_ativo() and (created_by = auth.uid() or equipe));
create policy agenda_apagar on public.agendamentos for delete
  using (public.is_ativo() and (created_by = auth.uid() or (equipe and public.is_owner())));

-- em compromisso da equipe, os colegas só marcam como feito; data e texto são de quem criou
create or replace function public.agenda_protege()
returns trigger language plpgsql set search_path = public as $$
begin
  if auth.uid() is not null and old.created_by is distinct from auth.uid() and not public.is_owner()
     and (new.data, new.hora, new.descricao, new.cliente_id, new.equipe) is distinct from
         (old.data, old.hora, old.descricao, old.cliente_id, old.equipe) then
    raise exception 'Só quem criou o agendamento pode mudar a data ou a descrição.';
  end if;
  if auth.uid() is not null then new.created_by := old.created_by; end if;
  return new;
end $$;
drop trigger if exists agenda_protege on public.agendamentos;
create trigger agenda_protege before update on public.agendamentos
  for each row execute function public.agenda_protege();

notify pgrst, 'reload schema';
