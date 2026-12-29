-- Combined 1-paste SQL for Cloudflare D1 Console (no Node/Wrangler required)
-- PDPA Policy: Zero PII (stores only room + seat_no for PA1 games)

CREATE TABLE IF NOT EXISTS pa_game_scores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  week TEXT NOT NULL,
  game_slug TEXT NOT NULL,
  room TEXT NOT NULL,
  seat_no INTEGER NOT NULL CHECK (seat_no BETWEEN 1 AND 45),
  score INTEGER NOT NULL CHECK (score >= 0),
  max_score INTEGER NOT NULL CHECK (max_score > 0),
  max_streak INTEGER NOT NULL DEFAULT 0,
  missed_tags TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_pa_scores_week_room
  ON pa_game_scores (week, room, created_at);

CREATE TABLE IF NOT EXISTS bingo_rooms (
  room_code TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  seed INTEGER NOT NULL,
  paper_count INTEGER NOT NULL DEFAULT 32,
  total_cards INTEGER NOT NULL DEFAULT 100,
  next_online_card INTEGER NOT NULL DEFAULT 33,
  words_json TEXT NOT NULL,
  config_json TEXT NOT NULL,
  drawn_items TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS bingo_claims (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  room_code TEXT NOT NULL,
  card_number INTEGER NOT NULL,
  nickname TEXT NOT NULL,
  claimed_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (room_code) REFERENCES bingo_rooms(room_code) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_bingo_claims_room
  ON bingo_claims (room_code, id DESC);
