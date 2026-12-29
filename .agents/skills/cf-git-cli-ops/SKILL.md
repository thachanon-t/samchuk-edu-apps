---
name: cf-git-cli-ops
description: >-
  Run token-efficient CLI-first GitHub (gh/git), Cloudflare Pages, and D1 SQLite (wrangler)
  operations, migrations, and endpoint verification without browser DOM overhead.
---

# GitHub + Cloudflare Pages + D1 CLI-First Operations (`cf-git-cli-ops`)

ใช้ขั้นตอนนี้อย่างเป็นระบบสำหรับงาน Git, GitHub, Cloudflare Pages และ D1 เพื่อประหยัด Token (>95% เทียบกับการเปิดเบราว์เซอร์อ่าน DOM) และลดข้อผิดพลาดเชิงปฏิบัติการ `[E][G]`

## 1. ลำดับชั้นเครื่องมือ (CLI-First Hierarchy)
1. **Git + SSH (`git`):** แตก branch `feat/<name>`, commit แบบ atomic, `git push origin main` เพื่อทริกเกอร์ Cloudflare Pages Auto-Deploy (~20 tokens)
2. **GitHub CLI (`gh`):** จัดการ repo, visibility (`gh repo edit --visibility private`), PR, และ Issue ผ่าน JSON สั้น ๆ แทนเปิดหน้าเว็บ
3. **Cloudflare Wrangler (`npx wrangler`):**
   - ทดสอบในเครื่อง: `npx wrangler pages dev public --d1=DB=samchuk-edu-db --local`
   - รัน Migration ในเครื่องก่อนเสมอ: `npx wrangler d1 migrations apply samchuk-edu-db --local`
   - รัน Migration บน Production (เฉพาะไฟล์ใน `db/migrations/` ห้ามสั่ง `DROP TABLE` สด): `npx wrangler d1 migrations apply samchuk-edu-db --remote`
   - ตรวจข้อมูล D1 แบบ read-only: `npx wrangler d1 execute samchuk-edu-db --remote --command "SELECT week, room, COUNT(*) FROM pa_game_scores GROUP BY week, room"`
4. **Endpoint Verification (`curl`):** ตรวจหลัง Deploy ด้วย `curl -fsS https://samchuk-edu-apps.pages.dev/api/health` เสมอ

## 2. กฎความปลอดภัย & Config Sync
- ทุกครั้งที่เพิ่ม key ใหม่ใน `wrangler.toml` หรือ `.dev.vars` ต้องเพิ่ม placeholder ลงใน `wrangler.toml.example` ใน commit เดียวกัน
- ห้าม commit `.env`, `.dev.vars`, `wrangler.toml` (ที่มี ID จริง), หรือ secrets ใด ๆ เข้า Git
- ไม่เปิด MCP Server แบบ Eager สำหรับงานที่ CLI ทำได้เร็วกว่าและกิน 0 token ตอนไม่ได้ใช้ (`RAG-MCP`, Gan & Sun 2025 `[E]`)

## 3. การตรวจรับก่อนจบงาน (Verification)
- รัน `git status -s` ยืนยันไม่มีไฟล์ขยะหรือ secrets ค้าง
- รัน `./.agents/scripts/validate-agents.sh` ให้ได้ `0 FAIL, 0 WARN`
- ยืนยัน `curl -fsS https://samchuk-edu-apps.pages.dev/api/health` คืน `"d1":"connected"` หลัง Deploy
