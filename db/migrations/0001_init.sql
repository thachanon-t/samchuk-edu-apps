-- Migration 0001: Initial schema for PA1 Learning Games & Live Classroom Bingo
-- PDPA Policy: Zero PII (เก็บเฉพาะ room และ seat_no เท่านั้น ห้ามเก็บชื่อ-สกุลหรือเลขประจำตัว)

CREATE TABLE IF NOT EXISTS pa_game_scores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  week TEXT NOT NULL,                 -- เช่น 'W11', 'W12', 'W13'
  game_slug TEXT NOT NULL,            -- เช่น 'pdpa-swipe', 'data-cleaning'
  room TEXT NOT NULL,                 -- เช่น 'ม.5/5', 'ม.5/6', 'ม.5/7', 'ม.5/8'
  seat_no INTEGER NOT NULL CHECK (seat_no BETWEEN 1 AND 45),
  score INTEGER NOT NULL CHECK (score >= 0),
  max_score INTEGER NOT NULL CHECK (max_score > 0),
  max_streak INTEGER NOT NULL DEFAULT 0,
  missed_tags TEXT NOT NULL DEFAULT '[]', -- JSON array ของหัวข้อที่พลาด
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_pa_scores_week_room
  ON pa_game_scores (week, room, created_at);

CREATE TABLE IF NOT EXISTS bingo_rooms (
  room_code TEXT PRIMARY KEY,         -- เช่น 'SMK411'
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  drawn_items TEXT NOT NULL DEFAULT '[]', -- JSON array ของรายการที่สุ่มแล้ว
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
