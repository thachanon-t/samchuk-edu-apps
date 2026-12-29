-- Migration 0002: Hybrid Paper + Online Bingo (Prefix-Invariant Seed #745481 + Atomic Card Allocation)
DROP TABLE IF EXISTS bingo_claims;
DROP TABLE IF EXISTS bingo_rooms;

CREATE TABLE bingo_rooms (
  room_code TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  seed INTEGER NOT NULL,                       -- เช่น 745481 (Prefix-Invariant กับใบกระดาษ)
  paper_count INTEGER NOT NULL DEFAULT 32,     -- ใบกระดาษที่พรินต์แล้ว #1..#paper_count
  total_cards INTEGER NOT NULL DEFAULT 100,    -- จำนวนใบรวมในสำรับ (กระดาษ + ออนไลน์)
  next_online_card INTEGER NOT NULL DEFAULT 33,-- แจกออนไลน์เริ่มที่ paper_count + 1
  words_json TEXT NOT NULL,                    -- JSON array คลังคำชุดเดียวกับใบกระดาษ
  config_json TEXT NOT NULL,                   -- JSON { size, hasFreeCenter, useBalancedFrequency, useStratification, maxLineOverlap, maxCardOverlapPct }
  drawn_items TEXT NOT NULL DEFAULT '[]',      -- JSON array ของ wordId ที่ขานแล้ว
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE bingo_claims (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  room_code TEXT NOT NULL,
  card_number INTEGER NOT NULL,
  nickname TEXT NOT NULL,
  claimed_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (room_code) REFERENCES bingo_rooms(room_code) ON DELETE CASCADE
);

CREATE INDEX idx_bingo_claims_room ON bingo_claims (room_code, id DESC);
