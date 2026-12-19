-- PO Dapur: jalankan sekali di Supabase > SQL Editor > Run.
-- Satu tabel menyimpan semua data aplikasi (pengaturan, list barang, dan setiap hari PO).

create table if not exists public.po_docs (
  user_id    uuid        not null default auth.uid() references auth.users(id) on delete cascade,
  id         text        not null,
  data       jsonb       not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- Setiap akun hanya bisa membaca dan mengubah datanya sendiri.
alter table public.po_docs enable row level security;

drop policy if exists "po_docs baca"  on public.po_docs;
drop policy if exists "po_docs tambah" on public.po_docs;
drop policy if exists "po_docs ubah"  on public.po_docs;
drop policy if exists "po_docs hapus" on public.po_docs;

create policy "po_docs baca"   on public.po_docs for select to authenticated using ((select auth.uid()) = user_id);
create policy "po_docs tambah" on public.po_docs for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "po_docs ubah"   on public.po_docs for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "po_docs hapus"  on public.po_docs for delete to authenticated using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.po_docs to authenticated;
revoke all on public.po_docs from anon;
