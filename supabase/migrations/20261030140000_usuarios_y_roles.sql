-- =====================================================================
--  Usuarios y roles (administrador / empleado)
--  - Cada usuario de Supabase Auth tiene un perfil con su rol.
--  - El primer usuario que existe queda como administrador.
--  - La creación de usuarios la hace la Edge Function "admin-usuarios".
-- =====================================================================

create table if not exists perfiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  email      text not null,
  nombre     text not null default '',
  rol        text not null default 'empleado' check (rol in ('admin', 'empleado')),
  activo     boolean not null default true,
  created_at timestamptz not null default now()
);

-- ¿El usuario actual es administrador activo?
create or replace function es_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfiles where id = auth.uid() and rol = 'admin' and activo);
$$;

-- Crea el perfil automáticamente al crear un usuario en Auth
create or replace function crear_perfil_usuario()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into perfiles (id, email, nombre, rol)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'nombre', split_part(coalesce(new.email, ''), '@', 1)),
    case
      when not exists (select 1 from perfiles where rol = 'admin') then 'admin'
      when new.raw_user_meta_data->>'rol' = 'admin' then 'admin'
      else 'empleado'
    end
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists al_crear_usuario on auth.users;
create trigger al_crear_usuario
  after insert on auth.users
  for each row execute function crear_perfil_usuario();

-- Perfiles para usuarios que ya existían (el más antiguo queda admin)
insert into perfiles (id, email, nombre, rol)
select u.id, coalesce(u.email, ''), split_part(coalesce(u.email, ''), '@', 1),
       case when row_number() over (order by u.created_at) = 1
             and not exists (select 1 from perfiles where rol = 'admin') then 'admin' else 'empleado' end
from auth.users u
on conflict (id) do nothing;

-- Seguridad: todos los logueados ven los perfiles; sólo admins los modifican
alter table perfiles enable row level security;
drop policy if exists "perfiles_select" on perfiles;
create policy "perfiles_select" on perfiles for select to authenticated using (true);
drop policy if exists "perfiles_admin" on perfiles;
create policy "perfiles_admin" on perfiles for update to authenticated using (es_admin()) with check (es_admin());

-- La configuración del negocio y las canchas sólo las cambia un admin
drop policy if exists "auth_all" on configuracion;
drop policy if exists "config_select" on configuracion;
drop policy if exists "config_admin" on configuracion;
create policy "config_select" on configuracion for select to authenticated using (true);
create policy "config_admin" on configuracion for update to authenticated using (es_admin()) with check (es_admin());

drop policy if exists "auth_all" on canchas;
drop policy if exists "canchas_select" on canchas;
drop policy if exists "canchas_admin" on canchas;
create policy "canchas_select" on canchas for select to authenticated using (true);
create policy "canchas_admin" on canchas for all to authenticated using (es_admin()) with check (es_admin());
