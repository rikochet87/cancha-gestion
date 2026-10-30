-- Habilita Supabase Realtime en las tablas operativas para que el dueño vea
-- en vivo lo que carga el empleado (turnos, ventas, stock).
do $$
declare
  t text;
begin
  foreach t in array array['turnos', 'ventas', 'productos', 'movimientos_stock', 'canchas', 'configuracion'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
