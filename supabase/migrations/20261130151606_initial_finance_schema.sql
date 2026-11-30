-- Park Flow / migration initial_finance_schema
-- Applied to Supabase project mszdqufsfqaulobgsnsq on 2026-11-30.
create extension if not exists pgcrypto;
create table public.parking_sites (
 id uuid primary key default gen_random_uuid(), name text not null,
 timezone text not null default 'America/Argentina/Buenos_Aires',
 created_at timestamptz not null default now()
);
create table public.staff (
 user_id uuid primary key references auth.users(id) on delete cascade,
 site_id uuid not null references public.parking_sites(id),
 full_name text not null,
 role text not null check(role in ('owner','cashier')),
 enabled boolean not null default true,
 created_at timestamptz not null default now()
);
create table public.cash_shifts (
 id uuid primary key default gen_random_uuid(),
 site_id uuid not null references public.parking_sites(id),
 cashier_id uuid not null references auth.users(id),
 shift_name text not null check(shift_name in ('morning','afternoon','night')),
 business_date date not null,
 started_at timestamptz not null default now(),
 closed_at timestamptz,
 opening_cash numeric(14,2) not null default 0 check(opening_cash>=0),
 counted_cash numeric(14,2) check(counted_cash>=0),
 notes text,
 status text not null default 'open' check(status in ('open','closed')),
 constraint shift_close_consistency check (
  (status='open' and closed_at is null and counted_cash is null)
  or (status='closed' and closed_at is not null and counted_cash is not null)
 ), unique(site_id,business_date,shift_name)
);
create table public.cash_movements (
 id uuid primary key default gen_random_uuid(),
 shift_id uuid not null references public.cash_shifts(id),
 site_id uuid not null references public.parking_sites(id),
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 kind text not null check(kind in ('income','expense','withdrawal')),
 category text not null,
 payment_method text not null check(payment_method in ('cash','transfer','card')),
 amount numeric(14,2) not null check(amount>0),
 description text,
 constraint expense_cash_only check(kind='income' or payment_method='cash')
);
create index idx_shifts_site_date on public.cash_shifts(site_id,business_date);
create index idx_movements_shift on public.cash_movements(shift_id);
create index idx_staff_site on public.staff(site_id);
create index idx_movements_site_time on public.cash_movements(site_id,created_at);
alter table public.parking_sites enable row level security;
alter table public.staff enable row level security;
alter table public.cash_shifts enable row level security;
alter table public.cash_movements enable row level security;
create policy staff_self_select on public.staff for select to authenticated
 using(user_id=(select auth.uid()));
create policy site_member_read on public.parking_sites for select to authenticated
 using(id in(select site_id from public.staff where user_id=(select auth.uid()) and enabled));
create policy shift_member_read on public.cash_shifts for select to authenticated
 using(site_id in(select site_id from public.staff where user_id=(select auth.uid()) and enabled)
 and (cashier_id=(select auth.uid()) or exists(
 select 1 from public.staff s where s.user_id=(select auth.uid())
 and s.site_id=cash_shifts.site_id and s.role='owner' and s.enabled)));
create policy shift_cashier_insert on public.cash_shifts for insert to authenticated
 with check(status='open' and closed_at is null and counted_cash is null
 and cashier_id=(select auth.uid()) and exists(
 select 1 from public.staff s where s.user_id=(select auth.uid())
 and s.site_id=cash_shifts.site_id and s.enabled));
create policy shift_cashier_close on public.cash_shifts for update to authenticated
 using(cashier_id=(select auth.uid()) and status='open' and exists(
 select 1 from public.staff s where s.user_id=(select auth.uid())
 and s.site_id=cash_shifts.site_id and s.enabled))
 with check(cashier_id=(select auth.uid()) and status='closed'
 and closed_at is not null and counted_cash is not null and exists(
 select 1 from public.staff s where s.user_id=(select auth.uid())
 and s.site_id=cash_shifts.site_id and s.enabled));
create policy movement_member_read on public.cash_movements for select to authenticated
 using(exists(select 1 from public.cash_shifts c
 where c.id=cash_movements.shift_id and c.site_id=cash_movements.site_id
 and (c.cashier_id=(select auth.uid()) or exists(
 select 1 from public.staff s where s.user_id=(select auth.uid())
 and s.site_id=c.site_id and s.role='owner' and s.enabled))));
create policy movement_cashier_insert on public.cash_movements for insert to authenticated
 with check(created_by=(select auth.uid()) and exists(
 select 1 from public.cash_shifts c where c.id=cash_movements.shift_id
 and c.site_id=cash_movements.site_id and c.cashier_id=(select auth.uid())
 and c.status='open' and exists(
 select 1 from public.staff s where s.user_id=(select auth.uid())
 and s.site_id=c.site_id and s.enabled)));
grant select on public.parking_sites,public.staff,public.cash_shifts,public.cash_movements to authenticated;
grant insert on public.cash_shifts,public.cash_movements to authenticated;
grant update(status,closed_at,counted_cash,notes) on public.cash_shifts to authenticated;
