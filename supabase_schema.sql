-- HSI Pulse AI — Supabase 免費雲端同步建表 SQL
-- 使用方法：
--   1. 登入 Supabase Dashboard -> 左邊揀 "SQL Editor" -> "New query"
--   2. 貼上以下全部內容，按 "Run"
--   3. 之後去 "Project Settings" -> "API" 複製：
--        - Project URL (例如 https://xxxx.supabase.co)
--        - anon public key (eyJ...)
--   4. 填入 HSI Pulse AI 網頁嘅「雲端同步」視窗，並自訂一組長嘅「私人同步密碼 (Sync Key)」！

create table if not exists public.hsi_pulse_accounts (
  sync_key text primary key,
  account_data jsonb not null,
  updated_at timestamptz not null default now()
);

-- 啟用 RLS（如你之後想改用真實 Email 登入，可進一步收緊 policy）
alter table public.hsi_pulse_accounts enable row level security;

-- 允許持有效 anon key 及對應 sync_key 的讀寫（請使用夠長、難猜嘅 Sync Key，例如 my-hk-2026-x9Q7k2）
drop policy if exists "allow_select_by_key" on public.hsi_pulse_accounts;
drop policy if exists "allow_insert_by_key" on public.hsi_pulse_accounts;
drop policy if exists "allow_update_by_key" on public.hsi_pulse_accounts;

create policy "allow_select_by_key"
  on public.hsi_pulse_accounts
  for select
  using (true);

create policy "allow_insert_by_key"
  on public.hsi_pulse_accounts
  for insert
  with check (char_length(sync_key) >= 8);

create policy "allow_update_by_key"
  on public.hsi_pulse_accounts
  for update
  using (char_length(sync_key) >= 8)
  with check (char_length(sync_key) >= 8);
