-- NATYEX MBTS module
-- Run once in Supabase SQL Editor.

create table if not exists public.mbts_courses (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  course_name text not null,
  provider text,
  course_code text,
  start_date date,
  end_date date,
  total_fee numeric(12,2) not null default 0 check (total_fee >= 0),
  status text not null default 'In Progress' check (status in ('Upcoming','In Progress','Completed','On Hold')),
  remark text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (household_id, id)
);

create table if not exists public.mbts_payments (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  course_id uuid not null,
  payment_date date not null default current_date,
  amount numeric(12,2) not null check (amount > 0),
  account text not null,
  paid_by text not null default 'Fer' check (paid_by in ('Fer','Yi Xuan','NATYEX')),
  remark text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint mbts_payments_course_household_fk foreign key (household_id, course_id) references public.mbts_courses(household_id, id) on delete cascade
);

create table if not exists public.mbts_class_sessions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  course_id uuid not null references public.mbts_courses(id) on delete cascade,
  class_title text not null default 'Class',
  class_date date not null,
  start_time time,
  end_time time,
  location text,
  remark text,
  calendar_event_id uuid references public.calendar_events(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint mbts_sessions_course_household_fk foreign key (household_id, course_id) references public.mbts_courses(household_id, id) on delete cascade
);

create table if not exists public.mbts_assignments (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  course_id uuid not null references public.mbts_courses(id) on delete cascade,
  title text not null,
  description text,
  deadline date not null,
  deadline_time time,
  status text not null default 'Pending' check (status in ('Pending','In Progress','Completed')),
  calendar_event_id uuid references public.calendar_events(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint mbts_assignments_course_household_fk foreign key (household_id, course_id) references public.mbts_courses(household_id, id) on delete cascade
);

create index if not exists mbts_courses_household_idx on public.mbts_courses(household_id);
create index if not exists mbts_payments_household_date_idx on public.mbts_payments(household_id,payment_date desc);
create index if not exists mbts_payments_course_idx on public.mbts_payments(course_id);
create index if not exists mbts_sessions_household_date_idx on public.mbts_class_sessions(household_id,class_date);
create index if not exists mbts_assignments_household_deadline_idx on public.mbts_assignments(household_id,deadline);

alter table public.mbts_courses enable row level security;
alter table public.mbts_payments enable row level security;
alter table public.mbts_class_sessions enable row level security;
alter table public.mbts_assignments enable row level security;

drop policy if exists mbts_courses_member_access on public.mbts_courses;
create policy mbts_courses_member_access on public.mbts_courses
for all to authenticated
using (public.is_active_household_member(household_id))
with check (public.is_active_household_member(household_id));

drop policy if exists mbts_payments_member_access on public.mbts_payments;
create policy mbts_payments_member_access on public.mbts_payments
for all to authenticated
using (public.is_active_household_member(household_id))
with check (public.is_active_household_member(household_id));

drop policy if exists mbts_sessions_member_access on public.mbts_class_sessions;
create policy mbts_sessions_member_access on public.mbts_class_sessions
for all to authenticated
using (public.is_active_household_member(household_id))
with check (public.is_active_household_member(household_id));

drop policy if exists mbts_assignments_member_access on public.mbts_assignments;
create policy mbts_assignments_member_access on public.mbts_assignments
for all to authenticated
using (public.is_active_household_member(household_id))
with check (public.is_active_household_member(household_id));

grant select, insert, update, delete on public.mbts_courses to authenticated;
grant select, insert, update, delete on public.mbts_payments to authenticated;
grant select, insert, update, delete on public.mbts_class_sessions to authenticated;
grant select, insert, update, delete on public.mbts_assignments to authenticated;

create or replace function public.mbts_set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists mbts_courses_updated_at on public.mbts_courses;
create trigger mbts_courses_updated_at before update on public.mbts_courses
for each row execute function public.mbts_set_updated_at();

drop trigger if exists mbts_sessions_updated_at on public.mbts_class_sessions;
create trigger mbts_sessions_updated_at before update on public.mbts_class_sessions
for each row execute function public.mbts_set_updated_at();

drop trigger if exists mbts_assignments_updated_at on public.mbts_assignments;
create trigger mbts_assignments_updated_at before update on public.mbts_assignments
for each row execute function public.mbts_set_updated_at();
