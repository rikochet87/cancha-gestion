-- =====================================================================
--  Gestión de Cancha — Turnos + Stock de buffet
--  Se aplica automáticamente vía integración GitHub de Supabase (o pegar en SQL Editor)
-- =====================================================================

create extension if not exists btree_gist;

-- ---------------------------------------------------------------------
--  Configuración general (una sola fila)
-- ---------------------------------------------------------------------
create table if not exists configuracion (
  id            int primary key default 1 check (id = 1),
  nombre_negocio text not null default 'Peniel Fútbol 5',
  hora_apertura  int  not null default 9  check (hora_apertura between 0 and 23),
  hora_cierre    int  not null default 24 check (hora_cierre between 1 and 24),
  duracion_turno int  not null default 60
);
insert into configuracion (id) values (1) on conflict do nothing;

-- ---------------------------------------------------------------------
--  Canchas
-- ---------------------------------------------------------------------
create table if not exists canchas (
  id          uuid primary key default gen_random_uuid(),
  nombre      text not null,
  tipo        text not null default 'Fútbol 5',
  precio_hora numeric(12,2) not null default 0,
  activa      boolean not null default true,
  orden       int not null default 0,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
--  Turnos
-- ---------------------------------------------------------------------
create table if not exists turnos (
  id               uuid primary key default gen_random_uuid(),
  cancha_id        uuid not null references canchas(id) on delete cascade,
  fecha            date not null,
  hora_inicio      time not null,
  duracion_min     int  not null default 60 check (duracion_min > 0),
  cliente_nombre   text not null,
  cliente_telefono text,
  precio           numeric(12,2) not null default 0,
  sena             numeric(12,2) not null default 0,
  estado           text not null default 'reservado'
                   check (estado in ('reservado','senado','pagado','cancelado','ausente')),
  medio_pago       text,
  notas            text,
  grupo_fijo       uuid,              -- agrupa turnos fijos semanales
  created_at       timestamptz not null default now(),
  created_by       uuid default auth.uid(),
  -- Impide superponer turnos activos en la misma cancha
  constraint turnos_sin_superposicion exclude using gist (
    cancha_id with =,
    tsrange(fecha + hora_inicio, fecha + hora_inicio + (duracion_min * interval '1 minute')) with &&
  ) where (estado not in ('cancelado'))
);
create index if not exists turnos_fecha_idx on turnos (fecha);

-- ---------------------------------------------------------------------
--  Productos del buffet
-- ---------------------------------------------------------------------
create table if not exists productos (
  id            uuid primary key default gen_random_uuid(),
  codigo_barras text unique,
  nombre        text not null,
  categoria     text not null default 'General',
  precio_venta  numeric(12,2) not null default 0,
  costo         numeric(12,2) not null default 0,
  stock         int not null default 0,
  stock_minimo  int not null default 0,
  activo        boolean not null default true,
  created_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------
--  Ventas
-- ---------------------------------------------------------------------
create table if not exists ventas (
  id         uuid primary key default gen_random_uuid(),
  fecha      timestamptz not null default now(),
  total      numeric(12,2) not null default 0,
  medio_pago text not null default 'efectivo',
  turno_id   uuid references turnos(id) on delete set null,
  anulada    boolean not null default false,
  usuario    uuid default auth.uid()
);
create index if not exists ventas_fecha_idx on ventas (fecha);

create table if not exists venta_items (
  id              uuid primary key default gen_random_uuid(),
  venta_id        uuid not null references ventas(id) on delete cascade,
  producto_id     uuid not null references productos(id),
  nombre          text not null,
  cantidad        int  not null check (cantidad > 0),
  precio_unitario numeric(12,2) not null
);

-- ---------------------------------------------------------------------
--  Movimientos de stock (historial)
-- ---------------------------------------------------------------------
create table if not exists movimientos_stock (
  id             uuid primary key default gen_random_uuid(),
  producto_id    uuid not null references productos(id) on delete cascade,
  tipo           text not null check (tipo in ('ingreso','venta','ajuste','anulacion')),
  cantidad       int  not null,             -- con signo (+ entra / - sale)
  costo_unitario numeric(12,2),
  motivo         text,
  venta_id       uuid references ventas(id) on delete set null,
  fecha          timestamptz not null default now(),
  usuario        uuid default auth.uid()
);
create index if not exists mov_producto_idx on movimientos_stock (producto_id, fecha desc);

-- =====================================================================
--  Funciones (operaciones atómicas)
-- =====================================================================

-- Registrar venta: valida stock, descuenta y deja historial
create or replace function registrar_venta(p_items jsonb, p_medio_pago text, p_turno_id uuid default null)
returns uuid language plpgsql set search_path = public as $$
declare
  v_venta uuid;
  v_item  jsonb;
  v_prod  productos%rowtype;
  v_cant  int;
  v_total numeric(12,2) := 0;
begin
  if jsonb_array_length(p_items) = 0 then
    raise exception 'La venta no tiene productos';
  end if;

  insert into ventas (medio_pago, turno_id) values (p_medio_pago, p_turno_id)
  returning id into v_venta;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_cant := (v_item->>'cantidad')::int;
    select * into v_prod from productos where id = (v_item->>'producto_id')::uuid for update;
    if not found then raise exception 'Producto inexistente'; end if;
    if v_prod.stock < v_cant then
      raise exception 'Stock insuficiente de "%" (quedan %)', v_prod.nombre, v_prod.stock;
    end if;

    insert into venta_items (venta_id, producto_id, nombre, cantidad, precio_unitario)
    values (v_venta, v_prod.id, v_prod.nombre, v_cant, v_prod.precio_venta);

    update productos set stock = stock - v_cant where id = v_prod.id;

    insert into movimientos_stock (producto_id, tipo, cantidad, venta_id, motivo)
    values (v_prod.id, 'venta', -v_cant, v_venta, 'Venta buffet');

    v_total := v_total + v_cant * v_prod.precio_venta;
  end loop;

  update ventas set total = v_total where id = v_venta;
  return v_venta;
end $$;

-- Anular venta: devuelve el stock
create or replace function anular_venta(p_venta_id uuid)
returns void language plpgsql set search_path = public as $$
declare r record;
begin
  if exists (select 1 from ventas where id = p_venta_id and anulada) then
    raise exception 'La venta ya estaba anulada';
  end if;
  for r in select producto_id, cantidad from venta_items where venta_id = p_venta_id loop
    update productos set stock = stock + r.cantidad where id = r.producto_id;
    insert into movimientos_stock (producto_id, tipo, cantidad, venta_id, motivo)
    values (r.producto_id, 'anulacion', r.cantidad, p_venta_id, 'Anulación de venta');
  end loop;
  update ventas set anulada = true where id = p_venta_id;
end $$;

-- Ingreso de mercadería
create or replace function ingreso_stock(p_producto_id uuid, p_cantidad int, p_costo numeric default null, p_motivo text default null)
returns void language plpgsql set search_path = public as $$
begin
  if p_cantidad <= 0 then raise exception 'La cantidad debe ser mayor a 0'; end if;
  update productos
     set stock = stock + p_cantidad,
         costo = coalesce(p_costo, costo)
   where id = p_producto_id;
  insert into movimientos_stock (producto_id, tipo, cantidad, costo_unitario, motivo)
  values (p_producto_id, 'ingreso', p_cantidad, p_costo, coalesce(p_motivo, 'Ingreso de mercadería'));
end $$;

-- Ajuste de inventario (conteo físico)
create or replace function ajustar_stock(p_producto_id uuid, p_nuevo_stock int, p_motivo text default null)
returns void language plpgsql set search_path = public as $$
declare v_actual int;
begin
  select stock into v_actual from productos where id = p_producto_id for update;
  if v_actual is null then raise exception 'Producto inexistente'; end if;
  if v_actual = p_nuevo_stock then return; end if;
  update productos set stock = p_nuevo_stock where id = p_producto_id;
  insert into movimientos_stock (producto_id, tipo, cantidad, motivo)
  values (p_producto_id, 'ajuste', p_nuevo_stock - v_actual, coalesce(p_motivo, 'Ajuste de inventario'));
end $$;

-- =====================================================================
--  Seguridad: solo usuarios logueados (dueño / empleados)
-- =====================================================================
do $$
declare t text;
begin
  foreach t in array array['configuracion','canchas','turnos','productos','ventas','venta_items','movimientos_stock'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "auth_all" on %I', t);
    execute format('create policy "auth_all" on %I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;

-- Datos iniciales opcionales
insert into canchas (nombre, precio_hora, orden)
select * from (values ('Cancha 1', 30000, 1), ('Cancha 2', 30000, 2)) v(n,p,o)
where not exists (select 1 from canchas);
