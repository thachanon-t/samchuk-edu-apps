# samchuk-edu-apps — Cloudflare Pages + Workers + D1 WebApp Hub

พื้นที่พัฒนาเว็บแอปทางการศึกษาของครูธัชนนท์ (รร.สามชุกรัตนโภคาราม) บนสแตกมาตรฐานเดียว: **Cloudflare Pages + Pages Functions (Workers) + D1 (SQLite) + Git** รองรับ (1) เกมวัดและประเมินผล PA1 ว30287, (2) เกมกิจกรรมห้องเรียน/Open House (Bingo), และ (3) โครงงานคอมพิวเตอร์นักเรียน

## แผนที่โฟลเดอร์
- `public/` — หน้าเว็บ Static (HTML/CSS/JS) โฮสต์บน Cloudflare Pages
- `functions/api/` — Cloudflare Pages Functions (Backend API คุยกับ D1 ผ่าน Prepared Statements)
- `db/migrations/` — ไฟล์ SQL Migration สำหรับ Cloudflare D1 (`0001_init.sql`, ...)
- `docs/research-foundations.md` — คลังงานวิจัยและเหตุผลทางสถาปัตยกรรมครบทุกหัวข้อ
- `wrangler.toml.example` — เทมเพลตตั้งค่า Cloudflare (คัดลอกเป็น `wrangler.toml` และไม่เก็บ secret จริงใน Git)
- `.agents/` — กฎการทำงาน, สกิล, และเกราะความปลอดภัย 2 ชั้นตามมาตรฐาน Antigravity

## คำสั่งหลัก
```zsh
# รันทดสอบในเครื่อง (Pages + D1 local จำลอง ไม่ต้องลง XAMPP)
npx wrangler pages dev public --d1=DB=samchuk-edu-db --local

# รัน SQL Migration ในเครื่อง / ขึ้น Production
npx wrangler d1 migrations apply samchuk-edu-db --local
npx wrangler d1 migrations apply samchuk-edu-db --remote

# ตรวจสุขภาพระบบ .agents/ (ต้องได้ 0 WARN / 0 FAIL)
./.agents/scripts/validate-agents.sh
```
