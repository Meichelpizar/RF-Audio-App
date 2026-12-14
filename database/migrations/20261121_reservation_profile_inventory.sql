-- Apply to an existing RF AUDIO Supabase project after backing up the database. Safe to rerun.
alter table public.booking_items alter column quantity set default 1;
drop policy if exists "customer creates own booking" on public.bookings;
drop policy if exists "customer adds items to own pending booking" on public.booking_items;

-- Atomic confirmation: validate aggregate stock for every requested equipment and reject date overlap.
create or replace function public.confirm_booking(p_booking_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare b public.bookings%rowtype; item record; occupied integer; available_stock integer;
begin
  if not public.is_admin() then raise exception 'Akses admin diperlukan'; end if;
  select * into b from public.bookings where id=p_booking_id for update;
  if not found then raise exception 'Booking tidak ditemukan'; end if;
  if b.status <> 'pending' then raise exception 'Hanya booking menunggu yang dapat dikonfirmasi'; end if;
  for item in select bi.equipment_id, sum(bi.quantity)::integer qty from public.booking_items bi where bi.booking_id=b.id group by bi.equipment_id loop
    -- Lock the equipment row so concurrent confirmations for the same equipment serialize.
    select e.stock into available_stock from public.equipment e where e.id=item.equipment_id and e.is_active=true for update;
    if not found then raise exception 'Peralatan tidak aktif atau tidak ditemukan'; end if;
    select coalesce(sum(bi.quantity),0)::integer into occupied
      from public.booking_items bi join public.bookings ob on ob.id=bi.booking_id
      where bi.equipment_id=item.equipment_id and ob.status in ('pending','confirmed') and ob.id <> b.id
        and ob.start_date <= b.end_date and ob.end_date >= b.start_date;
    if occupied + item.qty > available_stock then
      raise exception 'Stok peralatan tidak cukup pada rentang tanggal tersebut';
    end if;
  end loop;
  update public.bookings set status='confirmed', updated_at=now() where id=b.id;
  insert into public.rental_schedules(equipment_id, booking_id, start_date, end_date, quantity)
    select bi.equipment_id, b.id, b.start_date, b.end_date, bi.quantity from public.booking_items bi where bi.booking_id=b.id;
end; $$;

-- Atomic customer reservation: a pending booking reserves one unit immediately.
create or replace function public.create_booking_request(
  p_equipment_id uuid, p_start_date date, p_end_date date,
  p_event_address text, p_event_notes text default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  customer uuid := auth.uid();
  item public.equipment%rowtype;
  occupied integer;
  booking_id uuid;
  duration integer;
begin
  if customer is null then raise exception 'Login diperlukan untuk membuat reservasi'; end if;
  if not exists(select 1 from public.profiles p where p.id=customer and p.role='customer' and p.is_active=true) then
    raise exception 'Hanya akun pelanggan aktif yang dapat membuat reservasi';
  end if;
  if p_start_date is null or p_end_date is null or p_end_date < p_start_date or p_start_date < current_date then
    raise exception 'Rentang tanggal reservasi tidak valid';
  end if;
  select * into item from public.equipment where id=p_equipment_id and is_active=true for update;
  if not found then raise exception 'Peralatan tidak aktif atau tidak ditemukan'; end if;
  select coalesce(sum(bi.quantity),0)::integer into occupied
    from public.booking_items bi join public.bookings b on b.id=bi.booking_id
    where bi.equipment_id=p_equipment_id and b.status in ('pending','confirmed')
      and b.start_date <= p_end_date and b.end_date >= p_start_date;
  if occupied >= item.stock then raise exception 'Stok peralatan sudah habis pada tanggal tersebut'; end if;
  duration := (p_end_date - p_start_date) + 1;
  insert into public.bookings(customer_id,start_date,end_date,total_price,status,event_address,event_notes)
    values(customer,p_start_date,p_end_date,item.price_per_day * duration,'pending',p_event_address,p_event_notes)
    returning id into booking_id;
  insert into public.booking_items(booking_id,equipment_id,quantity,unit_price,subtotal)
    values(booking_id,item.id,1,item.price_per_day,item.price_per_day * duration);
  return booking_id;
end; $$;
grant execute on function public.create_booking_request(uuid,date,date,text,text) to authenticated;

-- Availability includes pending requests and confirmed/ongoing rentals to prevent overlapping reservations.
create or replace function public.get_equipment_availability(p_start_date date, p_end_date date)
returns table(equipment_id uuid, total_stock integer, reserved_stock integer, available_stock integer)
language sql stable security definer set search_path = '' as $$
  select e.id, e.stock,
    coalesce((select sum(bi.quantity)::integer from public.booking_items bi
      join public.bookings b on b.id=bi.booking_id
      where bi.equipment_id=e.id and b.status in ('pending','confirmed')
        and b.start_date <= p_end_date and b.end_date >= p_start_date),0) as reserved_stock,
    greatest(e.stock - coalesce((select sum(bi.quantity)::integer from public.booking_items bi
      join public.bookings b on b.id=bi.booking_id
      where bi.equipment_id=e.id and b.status in ('pending','confirmed')
        and b.start_date <= p_end_date and b.end_date >= p_start_date),0),0) as available_stock
  from public.equipment e where e.is_active=true;
$$;
grant execute on function public.get_equipment_availability(date,date) to anon, authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('equipment-images','equipment-images',true,5242880,array['image/jpeg','image/png','image/webp','image/gif'])
on conflict(id) do update set public=true, file_size_limit=5242880, allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "equipment images public read" on storage.objects;
drop policy if exists "admin uploads equipment images" on storage.objects;
drop policy if exists "admin updates equipment images" on storage.objects;
drop policy if exists "admin deletes equipment images" on storage.objects;
create policy "equipment images public read" on storage.objects for select to public using(bucket_id='equipment-images');
create policy "admin uploads equipment images" on storage.objects for insert to authenticated with check(bucket_id='equipment-images' and public.is_admin());
create policy "admin updates equipment images" on storage.objects for update to authenticated using(bucket_id='equipment-images' and public.is_admin()) with check(bucket_id='equipment-images' and public.is_admin());
create policy "admin deletes equipment images" on storage.objects for delete to authenticated using(bucket_id='equipment-images' and public.is_admin());

-- Enable database change feeds used by the customer/admin live views when the Supabase publication exists.
do $$
declare t text;
begin
  if exists(select 1 from pg_publication where pubname='supabase_realtime') then
    foreach t in array array['bookings','booking_items','equipment','profiles'] loop
      if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;

