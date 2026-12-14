-- RF AUDIO schema for Supabase (PostgreSQL)
create extension if not exists pgcrypto;
create type public.app_role as enum ('customer','admin');
create type public.booking_status as enum ('pending','confirmed','completed','cancelled');
create type public.transaction_status as enum ('successful','pending','failed');
create type public.payment_method as enum ('cash','transfer','qris');
create type public.rental_schedule_status as enum ('scheduled','ongoing','completed');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default 'Pelanggan', email text not null unique,
  role public.app_role not null default 'customer', is_active boolean not null default true,
  phone text, photo_url text, address text, notes text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.equipment (
  id uuid primary key default gen_random_uuid(), name text not null unique, category text not null default 'Sound System',
  description text, price_per_day numeric(14,2) not null check (price_per_day > 0), image_url text,
  stock integer not null default 1 check (stock > 0), is_active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.services (
  id uuid primary key default gen_random_uuid(), name text not null unique, description text,
  price_range numeric(14,2) not null default 0 check (price_range >= 0), is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.bookings (
  id uuid primary key default gen_random_uuid(), customer_id uuid not null references public.profiles(id),
  start_date date not null, end_date date not null, total_price numeric(14,2) not null default 0 check(total_price >= 0),
  status public.booking_status not null default 'pending', cancellation_reason text,
  event_address text, event_notes text, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  constraint valid_booking_dates check (end_date >= start_date)
);
create table public.booking_items (
  id uuid primary key default gen_random_uuid(), booking_id uuid not null references public.bookings(id) on delete cascade,
  equipment_id uuid not null references public.equipment(id), quantity integer not null default 1 check(quantity > 0),
  unit_price numeric(14,2) not null check(unit_price > 0), subtotal numeric(14,2) not null check(subtotal >= 0)
);
create table public.rental_schedules (
  id uuid primary key default gen_random_uuid(), equipment_id uuid not null references public.equipment(id),
  booking_id uuid not null references public.bookings(id) on delete cascade, start_date date not null, end_date date not null,
  quantity integer not null default 1 check(quantity > 0), status public.rental_schedule_status not null default 'scheduled',
  constraint valid_schedule_dates check(end_date >= start_date)
);
create table public.transactions (
  id uuid primary key default gen_random_uuid(), booking_id uuid not null references public.bookings(id),
  created_at timestamptz not null default now(), method public.payment_method not null,
  amount numeric(14,2) not null check(amount >= 0), change_amount numeric(14,2) not null default 0 check(change_amount >= 0),
  status public.transaction_status not null default 'pending', reference_note text, created_by uuid references public.profiles(id)
);
create index bookings_customer_idx on public.bookings(customer_id, created_at desc);
create index schedules_equipment_dates_idx on public.rental_schedules(equipment_id, start_date, end_date);
create index transactions_created_idx on public.transactions(created_at desc);

-- Create a profile after Google OAuth / other Supabase Auth signup. Role can never be chosen from signup metadata.
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id, name, email, photo_url)
  values(new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email,'@',1)), new.email, new.raw_user_meta_data->>'avatar_url')
  on conflict(id) do update set email=excluded.email;
  return new;
end; $$;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();

create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin' and p.is_active = true);
$$;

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
  if coalesce(trim(p_event_address),'') = '' then raise exception 'Lokasi acara wajib diisi'; end if;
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

-- Public image URLs are readable; only admins may upload or manage equipment images.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('equipment-images','equipment-images',true,5242880,array['image/jpeg','image/png','image/webp','image/gif'])
on conflict(id) do update set public=true, file_size_limit=5242880, allowed_mime_types=excluded.allowed_mime_types;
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

alter table public.profiles enable row level security;
alter table public.equipment enable row level security;
alter table public.services enable row level security;
alter table public.bookings enable row level security;
alter table public.booking_items enable row level security;
alter table public.rental_schedules enable row level security;
alter table public.transactions enable row level security;
create policy "profiles read self or admin" on public.profiles for select to authenticated using(id=auth.uid() or public.is_admin());
create policy "profiles update self or admin" on public.profiles for update to authenticated using(id=auth.uid() or public.is_admin()) with check(id=auth.uid() or public.is_admin());
create policy "public reads active equipment" on public.equipment for select to anon, authenticated using(is_active=true or public.is_admin());
create policy "admin manages equipment" on public.equipment for all to authenticated using(public.is_admin()) with check(public.is_admin());
create policy "public reads active services" on public.services for select to anon, authenticated using(is_active=true or public.is_admin());
create policy "admin manages services" on public.services for all to authenticated using(public.is_admin()) with check(public.is_admin());
drop policy if exists "customer creates own booking" on public.bookings;
create policy "customer reads own bookings or admin" on public.bookings for select to authenticated using(customer_id=auth.uid() or public.is_admin());
-- Customer booking writes go through create_booking_request RPC so stock locking cannot be bypassed.
create policy "admin updates booking" on public.bookings for update to authenticated using(public.is_admin()) with check(public.is_admin());
create policy "customer reads own booking items or admin" on public.booking_items for select to authenticated using(exists(select 1 from public.bookings b where b.id=booking_id and (b.customer_id=auth.uid() or public.is_admin())));
drop policy if exists "customer adds items to own pending booking" on public.booking_items;
create policy "admin manages booking items" on public.booking_items for all to authenticated using(public.is_admin()) with check(public.is_admin());
create policy "schedule visible to admin" on public.rental_schedules for select to authenticated using(public.is_admin());
create policy "admin manages schedules" on public.rental_schedules for all to authenticated using(public.is_admin()) with check(public.is_admin());
create policy "transactions customer read own or admin" on public.transactions for select to authenticated using(exists(select 1 from public.bookings b where b.id=booking_id and (b.customer_id=auth.uid() or public.is_admin())));
create policy "admin manages transactions" on public.transactions for all to authenticated using(public.is_admin()) with check(public.is_admin());
grant execute on function public.confirm_booking(uuid) to authenticated;

-- Starter catalogue. Safe to rerun because names are unique only within this seed operation.
insert into public.equipment(name, category, description, price_per_day, image_url, stock) values
('Paket Sound System 2.000 Watt','Paket Sound System','Paket ringkas untuk acara keluarga, rapat, dan gathering.',850000,'https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?auto=format&fit=crop&w=1000&q=85',3),
('Paket Sound System 5.000 Watt','Paket Sound System','Suara bertenaga untuk acara outdoor dan panggung menengah.',1750000,'https://images.unsplash.com/photo-1501386761578-eac5c94b800a?auto=format&fit=crop&w=1000&q=85',2),
('Speaker Active 15 Inch','Speaker','Speaker aktif untuk kebutuhan audio event.',250000,'https://images.unsplash.com/photo-1545454675-3531b543be5d?auto=format&fit=crop&w=1000&q=85',6),
('Wireless Microphone Set','Mikrofon','Set mikrofon nirkabel untuk MC, seminar, dan presentasi.',180000,'https://images.unsplash.com/photo-1590602847861-f357a9332bbc?auto=format&fit=crop&w=1000&q=85',8),
('Mixer Audio 12 Channel','Mixer','Mixer audio untuk pengaturan input dan output acara.',300000,'https://images.unsplash.com/photo-1593078166035-9b4d6e2f6b1b?auto=format&fit=crop&w=1000&q=85',3),
('Lighting Stage Basic','Lighting','Paket lighting sederhana untuk memperkuat suasana panggung.',450000,'https://images.unsplash.com/photo-1506157786151-b8491531f063?auto=format&fit=crop&w=1000&q=85',4)
on conflict do nothing;
insert into public.services(name, description, price_range) values
('Sound System Event','Penyewaan sound system untuk acara indoor maupun outdoor.',850000),
('Operator Audio','Operator untuk membantu pengaturan audio selama acara.',350000),
('Paket Sound + Lighting','Paket audio dan pencahayaan untuk acara spesial.',1200000)
on conflict do nothing;

-- Guard privileged profile fields: customers cannot grant themselves admin access.
create or replace function public.guard_profile_privileges() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and auth.uid() = old.id and not public.is_admin() then
    if new.role is distinct from old.role or new.is_active is distinct from old.is_active then
      raise exception 'Perubahan role dan status aktif hanya dapat dilakukan admin';
    end if;
  end if;
  return new;
end; $$;
create trigger protect_profile_privileges before update on public.profiles
for each row execute procedure public.guard_profile_privileges();

-- Recalculate booking totals from server-stored line items, never trusting client-submitted totals.
create or replace function public.recalculate_booking_total() returns trigger language plpgsql security definer set search_path = '' as $$
declare target_id uuid;
begin
  target_id := coalesce(new.booking_id, old.booking_id);
  update public.bookings b set total_price = coalesce((select sum(bi.subtotal) from public.booking_items bi where bi.booking_id=target_id),0), updated_at=now()
    where b.id=target_id;
  if tg_op = 'DELETE' then return old; else return new; end if;
end; $$;
create trigger recalculate_total_after_item_change after insert or update or delete on public.booking_items
for each row execute procedure public.recalculate_booking_total();
