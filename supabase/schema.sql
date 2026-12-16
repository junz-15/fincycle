-- FinCycle: skema Supabase lengkap.
-- Jalankan SEKALI di SQL Editor pada project Supabase yang masih kosong.
-- Semua nominal disimpan sebagai rupiah bulat (bigint), tanpa desimal.

create type tx_type as enum ('pemasukan', 'pengeluaran', 'cicilan');

-- ===================== TABEL =====================

create table profiles (
  id         uuid primary key references auth.users on delete cascade,
  name       text not null default '',
  is_admin   boolean not null default false,
  is_active  boolean not null default true,
  created_at timestamptz not null default now()
);

create table categories (
  id      bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references profiles on delete cascade,
  name    text not null check (btrim(name) <> ''),
  type    tx_type not null check (type <> 'cicilan'),
  unique (user_id, type, name),
  unique (id, user_id, type)
);

create table installments (
  id             bigint generated always as identity primary key,
  user_id        uuid not null default auth.uid() references profiles on delete cascade,
  item_name      text not null check (btrim(item_name) <> ''),
  price          bigint not null check (price > 0),
  tenor          int not null check (tenor between 1 and 120),
  first_due_date date not null,
  created_at     timestamptz not null default now(),
  check (price >= tenor),
  unique (id, user_id)
);

create table transactions (
  id               bigint generated always as identity primary key,
  user_id          uuid not null default auth.uid() references profiles on delete cascade,
  title            text not null check (btrim(title) <> ''),
  description      text,
  type             tx_type not null,
  amount           bigint not null check (amount > 0),
  transaction_date date not null,
  category_id      bigint,
  installment_id   bigint,
  created_at       timestamptz not null default now(),
  check (installment_id is null or type = 'cicilan'),
  -- kategori dan cicilan harus milik user yang sama
  foreign key (category_id, user_id, type)
    references categories (id, user_id, type) on delete set null (category_id),
  foreign key (installment_id, user_id)
    references installments (id, user_id) on delete set null (installment_id)
);
create index on transactions (user_id, transaction_date desc);
create index on transactions (installment_id);

create table budgets (
  id            bigint generated always as identity primary key,
  user_id       uuid not null default auth.uid() references profiles on delete cascade,
  category_id   bigint not null,
  category_type tx_type not null default 'pengeluaran' check (category_type = 'pengeluaran'),
  month         date not null check (extract(day from month) = 1),
  limit_amount  bigint not null check (limit_amount > 0),
  unique (user_id, category_id, month),
  foreign key (category_id, user_id, category_type)
    references categories (id, user_id, type) on delete cascade
);

create table savings_goals (
  id                bigint generated always as identity primary key,
  user_id           uuid not null default auth.uid() references profiles on delete cascade,
  name              text not null check (btrim(name) <> ''),
  target            bigint not null check (target > 0),
  frequency         text not null check (frequency in ('harian', 'mingguan', 'bulanan')),
  amount_per_period bigint not null check (amount_per_period > 0),
  start_date        date not null,
  image_path        text,
  created_at        timestamptz not null default now(),
  unique (id, user_id)
);

create table saving_entries (
  id         bigint generated always as identity primary key,
  goal_id    bigint not null,
  user_id    uuid not null default auth.uid(),
  type       text not null check (type in ('tambah', 'kurang')),
  amount     bigint not null check (amount > 0),
  note       text,
  created_at timestamptz not null default now(),
  foreign key (goal_id, user_id) references savings_goals (id, user_id) on delete cascade
);
create index on saving_entries (goal_id);

-- ===================== FUNGSI BANTU =====================

create function is_active_user() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and is_active)
$$;

create function is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and is_admin and is_active)
$$;

-- Profil dan kategori awal dibuat otomatis saat daftar
create function handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'name', ''));

  insert into public.categories (user_id, name, type)
  select new.id, c.name, c.type::public.tx_type
  from (values
    ('Gaji', 'pemasukan'), ('Lain-lain', 'pemasukan'),
    ('Makanan', 'pengeluaran'), ('Transportasi', 'pengeluaran'),
    ('Tagihan', 'pengeluaran'), ('Belanja', 'pengeluaran'),
    ('Hiburan', 'pengeluaran'), ('Lain-lain', 'pengeluaran')
  ) as c(name, type);
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- Tabungan tidak boleh minus atau melewati target
create function check_saving_entry() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_target bigint;
  v_saved  bigint;
begin
  select target into v_target from public.savings_goals
  where id = new.goal_id and user_id = new.user_id
  for update;
  if not found then raise exception 'Tabungan tidak ditemukan'; end if;

  select coalesce(sum(case when type = 'tambah' then amount else -amount end), 0)
  into v_saved from public.saving_entries where goal_id = new.goal_id;

  v_saved := v_saved + case when new.type = 'tambah' then new.amount else -new.amount end;
  if v_saved < 0 then raise exception 'Jumlah melebihi uang terkumpul'; end if;
  if v_saved > v_target then raise exception 'Jumlah melebihi target'; end if;
  return new;
end $$;

create trigger saving_entry_guard before insert on saving_entries
  for each row execute function check_saving_entry();

-- Satu-satunya jalan membayar cicilan. Pembayaran terakhir menyerap sisa pembulatan.
create function pay_installment(p_installment_id bigint, p_date date) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  c        public.installments;
  v_paid   bigint;
  v_count  int;
  v_amount bigint;
  v_id     bigint;
begin
  if not public.is_active_user() then raise exception 'Akun tidak aktif'; end if;

  select * into c from public.installments
  where id = p_installment_id and user_id = auth.uid()
  for update;
  if not found then raise exception 'Cicilan tidak ditemukan'; end if;

  select coalesce(sum(amount), 0), count(*) into v_paid, v_count
  from public.transactions where installment_id = c.id;
  if v_paid >= c.price then raise exception 'Cicilan sudah lunas'; end if;

  v_amount := case when v_count >= c.tenor - 1 then c.price - v_paid
                   else least(c.price / c.tenor, c.price - v_paid) end;

  insert into public.transactions (user_id, title, description, type, amount, transaction_date, installment_id)
  values (c.user_id, 'Bayar Cicilan: ' || c.item_name,
          'Pembayaran cicilan ke-' || (v_count + 1), 'cicilan', v_amount, p_date, c.id)
  returning id into v_id;
  return v_id;
end $$;

-- Admin mengaktifkan / menonaktifkan user
create function admin_set_active(p_user uuid, p_active boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Khusus admin'; end if;
  update public.profiles set is_active = p_active where id = p_user and not is_admin;
end $$;

-- ===================== VIEW (angka dihitung, tidak disimpan) =====================

create view installment_status with (security_invoker = true) as
select c.*,
       coalesce(sum(t.amount), 0)::bigint                      as paid,
       greatest(c.price - coalesce(sum(t.amount), 0), 0)::bigint as remaining,
       count(t.id)::int                                        as paid_count,
       case when coalesce(sum(t.amount), 0) >= c.price then null
            else (c.first_due_date + make_interval(months => count(t.id)::int))::date
       end                                                     as next_due_date
from installments c
left join transactions t on t.installment_id = c.id
group by c.id;

create view savings_status with (security_invoker = true) as
select g.*,
       coalesce(sum(case when e.type = 'tambah' then e.amount else -e.amount end), 0)::bigint as saved
from savings_goals g
left join saving_entries e on e.goal_id = g.id
group by g.id;

-- Saldo = pemasukan - pengeluaran - cicilan - uang yang sedang ditabung
create view my_balance with (security_invoker = true) as
select
  coalesce((select sum(case when type = 'pemasukan' then amount else -amount end)
            from transactions where user_id = auth.uid()), 0)::bigint
  - coalesce((select sum(case when type = 'tambah' then amount else -amount end)
            from saving_entries where user_id = auth.uid()), 0)::bigint as balance;

create view monthly_totals with (security_invoker = true) as
select date_trunc('month', transaction_date)::date as month, type, sum(amount)::bigint as total
from transactions
where user_id = auth.uid()
group by 1, 2;

-- ===================== ADMIN & HAPUS AKUN =====================
-- Admin hanya melihat daftar user dan total statistik, bukan isi transaksi.

create function admin_list_users()
returns table (id uuid, name text, email text, is_active boolean, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Khusus admin'; end if;
  return query
    select p.id, p.name, u.email::text, p.is_active, p.created_at
    from public.profiles p join auth.users u on u.id = p.id
    where not p.is_admin
    order by p.created_at desc;
end $$;

create function admin_stats()
returns table (total_users bigint, total_transactions bigint, total_goals bigint, goals_reached bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Khusus admin'; end if;
  return query select
    (select count(*) from public.profiles p where not p.is_admin),
    (select count(*) from public.transactions),
    (select count(*) from public.savings_goals),
    (select count(*) from public.savings_goals g
      where g.target <= (select coalesce(sum(case when e.type = 'tambah' then e.amount else -e.amount end), 0)
                         from public.saving_entries e where e.goal_id = g.id));
end $$;

-- User harus dinonaktifkan dulu sebelum bisa dihapus
create function admin_delete_user(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Khusus admin'; end if;
  delete from auth.users u
  where u.id = p_user
    and exists (select 1 from public.profiles p
                where p.id = p_user and not p.is_admin and not p.is_active);
  if not found then raise exception 'Nonaktifkan user ini dulu sebelum menghapus'; end if;
end $$;

create function delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Belum login'; end if;
  delete from auth.users where id = auth.uid();
end $$;

-- ===================== HAK AKSES =====================
-- Supabase memberi hak penuh secara default, jadi dicabut dulu lalu diberikan seperlunya.

revoke all on profiles, categories, installments, transactions, budgets,
  savings_goals, saving_entries, installment_status, savings_status, my_balance, monthly_totals
  from anon, authenticated;

grant select on profiles, installment_status, savings_status, my_balance, monthly_totals to authenticated;
grant update (name) on profiles to authenticated;          -- is_admin & is_active tidak bisa diubah sendiri
grant select, insert, update, delete on categories, transactions, budgets to authenticated;
grant select, insert, delete on installments, savings_goals to authenticated;
grant update (item_name, first_due_date) on installments to authenticated;
grant update (name, target, frequency, amount_per_period, image_path) on savings_goals to authenticated;
grant select, insert on saving_entries to authenticated;   -- riwayat tidak bisa diubah

revoke execute on function
  pay_installment(bigint, date), admin_set_active(uuid, boolean), admin_list_users(),
  admin_stats(), admin_delete_user(uuid), delete_my_account()
  from public, anon;
grant execute on function
  pay_installment(bigint, date), admin_set_active(uuid, boolean), admin_list_users(),
  admin_stats(), admin_delete_user(uuid), delete_my_account()
  to authenticated;

alter table profiles       enable row level security;
alter table categories     enable row level security;
alter table installments   enable row level security;
alter table transactions   enable row level security;
alter table budgets        enable row level security;
alter table savings_goals  enable row level security;
alter table saving_entries enable row level security;

create policy profiles_read on profiles for select to authenticated
  using (id = auth.uid() or is_admin());
create policy profiles_update on profiles for update to authenticated
  using (id = auth.uid() and is_active_user()) with check (id = auth.uid());

create policy own_rows on categories for all to authenticated
  using (user_id = auth.uid() and is_active_user())
  with check (user_id = auth.uid() and is_active_user());
create policy own_rows on installments for all to authenticated
  using (user_id = auth.uid() and is_active_user())
  with check (user_id = auth.uid() and is_active_user());
create policy own_rows on budgets for all to authenticated
  using (user_id = auth.uid() and is_active_user())
  with check (user_id = auth.uid() and is_active_user());
create policy own_rows on savings_goals for all to authenticated
  using (user_id = auth.uid() and is_active_user())
  with check (user_id = auth.uid() and is_active_user());
create policy own_rows on saving_entries for all to authenticated
  using (user_id = auth.uid() and is_active_user())
  with check (user_id = auth.uid() and is_active_user());

create policy tx_read on transactions for select to authenticated
  using (user_id = auth.uid() and is_active_user());
create policy tx_insert on transactions for insert to authenticated
  with check (user_id = auth.uid() and is_active_user() and type <> 'cicilan');
create policy tx_update on transactions for update to authenticated
  using (user_id = auth.uid() and is_active_user() and type <> 'cicilan')
  with check (user_id = auth.uid() and type <> 'cicilan');
create policy tx_delete on transactions for delete to authenticated
  using (user_id = auth.uid() and is_active_user());

-- ===================== GAMBAR TABUNGAN =====================
-- Bucket privat; path file harus diawali id user: <user_id>/nama-file.jpg

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('savings', 'savings', false, 2097152, array['image/jpeg', 'image/png', 'image/webp']);

create policy savings_images on storage.objects for all to authenticated
  using (bucket_id = 'savings' and (storage.foldername(name))[1] = auth.uid()::text
         and public.is_active_user())
  with check (bucket_id = 'savings' and (storage.foldername(name))[1] = auth.uid()::text
         and public.is_active_user());

-- Admin boleh membersihkan gambar milik user yang SUDAH dinonaktifkan (sebelum dihapus)
create policy savings_images_admin_read on storage.objects for select to authenticated
  using (bucket_id = 'savings' and public.is_admin() and exists (
    select 1 from public.profiles p
    where p.id::text = (storage.foldername(objects.name))[1] and not p.is_active));
create policy savings_images_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'savings' and public.is_admin() and exists (
    select 1 from public.profiles p
    where p.id::text = (storage.foldername(objects.name))[1] and not p.is_active));

-- ===================== ADMIN PERTAMA =====================
-- Daftar lewat aplikasi, lalu jalankan (ganti emailnya):
-- update profiles set is_admin = true
-- where id = (select id from auth.users where email = 'email-kamu@contoh.com');
