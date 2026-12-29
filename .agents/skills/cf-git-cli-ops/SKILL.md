---
name: cf-git-cli-ops
description: >-
  Run token-efficient CLI-first GitHub (gh/git), Cloudflare Pages, and D1 SQLite (wrangler)
  operations, Semantic Version releases, preview deploys, instant rollback, and D1 Time Travel.
---

# GitHub + Cloudflare Pages + D1 Release & Rollback Ops (`cf-git-cli-ops`)

ใช้ขั้นตอนนี้อย่างเป็นระบบแทนระบบ `release/patch/` ของ XAMPP เดิม โดยอิงหลัก **Immutable Atomic Deployment (`12-Factor V`)**, **DORA Elite Delivery `[E]`**, และ **CLI-First Token Economy (`RAG-MCP` `[E]`)**

## 1. ลำดับชั้นเครื่องมือ (CLI-First ประหยัด Token >95%)
1. **Git + SSH (`git`):** แตก branch, commit แบบ atomic, ติด Semantic Tag (`v1.0.0`), และ `git push` ทริกเกอร์ Auto-Deploy
2. **GitHub CLI (`gh`):** จัดการ repo, visibility, PR และ Release Notes ผ่าน CLI
3. **Cloudflare Wrangler (`npx wrangler`):** รัน local dev, apply D1 migrations, query อ่านผล, และ D1 Time Travel
4. **Verification (`curl`):** ตรวจ `/api/health` หลัง deploy ทุกครั้ง

## 2. Release & Version Control Workflow (แทน `release/patch/` เดิม)
1. **ห้ามแก้สดบน `main` สำหรับฟีเจอร์ใหญ่:** แตก branch `feat/<slug>` หรือ `fix/<slug>` แล้ว `git push -u origin <branch>` → Cloudflare Pages สร้าง **Preview URL** อัตโนมัติให้ทดสอบก่อน merge เข้า `main`
2. **Semantic Versioning Tags + Dual Changelog (`CHANGELOG.md` + `public/version.json`):**
   - บันทึกรายละเอียดเชิงเทคนิค (ไฟล์ที่เปลี่ยน, เหตุผล, migration, ผลวัดโควตา) ลงใน `CHANGELOG.md` ที่ root สำหรับทีม Dev/Git
   - อัปเดต `public/version.json` ด้วยข้อความสั้นเข้าใจง่ายสำหรับผู้ใช้หน้าเว็บ (ไม่ใส่ศัพท์เทคนิค) ให้เลขเวอร์ชันตรงกับ Git Tag ก่อน commit + tag:
   ```zsh
   git tag -a v1.x.y -m "Release v1.x.y: ..."
   git push origin main --tags
   ```
3. **Expand-and-Contract D1 Migrations (`[G]`):**
   - ไฟล์ใหม่ใน `db/migrations/000X_<name>.sql` ต้องเป็น **Additive-only** (เพิ่มตาราง/คอลัมน์ใหม่ ไม่ลบคอลัมน์ที่โค้ดเก่ายังใช้อยู่) เพื่อให้ Rollback โค้ดเก่าได้โดย DB ไม่พัง
   - ไฟล์ `db/bootstrap-all.sql` สำหรับวางรันใน Cloudflare D1 Web Console **ห้ามมีบรรทัดคอมเมนต์ `--`** (ป้องกัน Console รวบบรรทัดแล้วขึ้น `No SQL statements detected`)
   - ทดสอบ `--local` ก่อนเสมอ แล้วค่อย `--remote`

## 3. Rollback 2 ชั้น (เร็วกว่าโฟลเดอร์ `ROLLBACK/` เดิม)
- **ชั้นที่ 1 — Rollback โค้ด (ไม่ทำลายประวัติ Git):**
  - *ฉุกเฉิน (2 วินาที):* Cloudflare Pages → Deployments → **Rollback to this deployment** (สลับกลับ snapshot เดิมทันที)
  - *ถาวร (Audit Trail 100%):* `git revert <bad-sha> && git push origin main` *(ห้าม `git push --force`)*
- **ชั้นที่ 2 — Rollback ฐานข้อมูล D1 (Point-in-Time Recovery):**
  - Cloudflare D1 มี **Time Travel** สำรองย้อนหลังทุกนาที (7 วันบน Free Plan):
    ```zsh
    npx wrangler d1 time-travel info samchuk-edu-db
    npx wrangler d1 time-travel restore samchuk-edu-db --timestamp="YYYY-MM-DDTHH:MM:SSZ"
    ```

## 4. การตรวจรับก่อนจบงาน (Verification)
- `git status -s` สะอาด ไม่มี secrets หรือ `.dev.vars`
- `./.agents/scripts/validate-agents.sh` ผ่าน `0 FAIL, 0 WARN`
- `curl -fsS https://samchuk-edu-apps.pages.dev/api/health` คืน `"d1":"connected"`
