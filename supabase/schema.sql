-- Ejecutar en Supabase > SQL Editor.
-- Requiere activar Clerk como proveedor en Supabase > Authentication > Sign In / Up > Third-party auth.
-- El id de usuario de Clerk llega en auth.jwt()->>'sub' (texto, no uuid).

create table boards (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  owner_id text not null default (auth.jwt()->>'sub'),
  layout jsonb not null default '{}'::jsonb,   -- snapshot del canvas: conectores, dibujos, zonas
  created_at timestamptz not null default now()
);

create table board_members (
  board_id uuid references boards(id) on delete cascade,
  user_id text not null,
  role text not null default 'editor' check (role in ('owner','editor','viewer')),
  primary key (board_id, user_id)
);

create table cards (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references boards(id) on delete cascade,
  title text not null default '',
  description text not null default '',
  status text not null default 'todo',          -- lo cambia la zona donde se suelta la tarjeta
  tags text[] not null default '{}',
  assignee_ids text[] not null default '{}',    -- ids de usuario de Clerk
  starts_at timestamptz,
  due_at timestamptz,
  archived boolean not null default false,
  created_by text not null default (auth.jwt()->>'sub'),
  created_at timestamptz not null default now()
);

create table card_images (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references cards(id) on delete cascade,
  path text not null,                            -- ruta en el bucket 'card-images'
  created_at timestamptz not null default now()
);

create or replace function is_board_member(b uuid, editor_only boolean default false)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from boards where id = b and owner_id = auth.jwt()->>'sub')
      or exists (select 1 from board_members
                 where board_id = b and user_id = auth.jwt()->>'sub'
                   and (not editor_only or role in ('owner','editor')));
$$;

alter table boards enable row level security;
alter table board_members enable row level security;
alter table cards enable row level security;
alter table card_images enable row level security;

create policy "boards: ver" on boards for select
  using (owner_id = auth.jwt()->>'sub' or is_board_member(id));
create policy "boards: crear" on boards for insert with check (owner_id = auth.jwt()->>'sub');
create policy "boards: editar" on boards for update using (is_board_member(id, true));
create policy "boards: borrar" on boards for delete using (owner_id = auth.jwt()->>'sub');

create policy "miembros: ver" on board_members for select using (is_board_member(board_id));
create policy "miembros: gestionar" on board_members for all
  using (exists (select 1 from boards where id = board_id and owner_id = auth.jwt()->>'sub'))
  with check (exists (select 1 from boards where id = board_id and owner_id = auth.jwt()->>'sub'));

create policy "cards: ver" on cards for select using (is_board_member(board_id));
create policy "cards: escribir" on cards for all
  using (is_board_member(board_id, true)) with check (is_board_member(board_id, true));

create policy "imagenes: ver" on card_images for select
  using (exists (select 1 from cards c where c.id = card_id and is_board_member(c.board_id)));
create policy "imagenes: escribir" on card_images for all
  using (exists (select 1 from cards c where c.id = card_id and is_board_member(c.board_id, true)))
  with check (exists (select 1 from cards c where c.id = card_id and is_board_member(c.board_id, true)));

-- Storage: crear el bucket privado 'card-images' desde el panel y agregar politicas
-- por board en la fase de imagenes.

-- Permisos del Data API (el acceso automatico a tablas nuevas esta desactivado).
-- La seguridad real la imponen las politicas RLS de arriba.
grant usage on schema public to authenticated;
grant select, insert, update, delete on boards, board_members, cards, card_images to authenticated;
grant execute on function is_board_member(uuid, boolean) to authenticated;
