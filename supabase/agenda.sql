-- =========================================================
-- Cariri Geradores — AGENDA (dez/2026)
-- Cole tudo no SQL Editor do Supabase e clique em "Run".
-- Só cria o que falta. Não mexe em nada do que já existe.
-- =========================================================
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
