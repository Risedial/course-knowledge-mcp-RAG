-- ============================================================
-- 002_rls_policies.sql
-- Row Level Security — permissive policies for personal use
-- ============================================================

-- Enable RLS on both tables
alter table source_files enable row level security;
alter table chunks enable row level security;

-- source_files: allow public read
create policy "Allow public read on source_files"
  on source_files for select
  using (true);

-- source_files: allow public delete (frontend delete button)
create policy "Allow public delete on source_files"
  on source_files for delete
  using (true);

-- chunks: allow public read
create policy "Allow public read on chunks"
  on chunks for select
  using (true);

-- Note: INSERT operations on both tables are done via the pipeline
-- using the service key, which bypasses RLS entirely.
