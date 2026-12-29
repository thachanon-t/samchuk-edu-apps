# Changelog (`samchuk-edu-apps`)

บันทึกการเปลี่ยนแปลงเชิงวิศวกรรมฉบับเต็มสำหรับทีมพัฒนาและ Git Audit Trail (อ้างอิงมาตรฐาน Keep a Changelog + Semantic Versioning) — ส่วนหน้าเว็บ Production แสดงเฉพาะสรุปสั้นสำหรับผู้ใช้จาก `public/version.json`

## [v1.3.1] - 2026-12-29
### Improved (Projector Typography Floor — AVIXA DISCAS & 6-Row Sightline)
- **`public/bingo/display.html`:** ขยายขนาดฟอนต์ทุกจุดให้ผ่านเกณฑ์ระยะชม 6–12 เมตร (คำหลัก `56–118px`, คำก่อนหน้า/หัวข้อ/ลำดับคำ `26px`, กติกาชนะ `22px`, รหัสห้อง `36px`, ป้ายรอง `18–20px`, คอลัมน์ขวา `460px`)
- **`.agents/rules/art-visual-vfx.md`:** บรรจุเกณฑ์ **Projector & Classroom Typography Floor (`AVIXA DISCAS`)** เป็นมาตรฐานกลางสำหรับทุกจอโปรเจกเตอร์ในอนาคต

## [v1.3.0] - 2026-12-29
### Art Direction & Safe VFX (Retro Bingo Hall)
- **`public/bingo/display.html` & `public/bingo/player.css`:** ออกแบบธีม **Retro Bingo Hall** อิงงานวิจัย (`Piepenbrock 2013/2014` Positive Polarity กระดาษครีม `#FBF6EA` + หมึก `#1C1917` คอนทราสต์ >14:1, แดงทับทิม `#B91C1C`, ทองเหลือง `#D97706`, ขอบตั๋วบอร์ดเกม `3px` + เงาแข็ง `6px 6px 0`)
- **Safe Compositor-Only VFX (`vfx.md` / WCAG 2.2.2 / 2.3.1 / 2.3.3):** เพิ่ม Word-Pop (`280ms`), Gold Ticket Sheen (`550ms`), และ Retro Dauber Stamp (`220ms`) โดยขยับเฉพาะ `transform`/`opacity` เท่านั้น ไม่มีลูปวนซ้ำ ไม่มีแสงวาบ และรองรับ `prefers-reduced-motion` 100%

## [v1.2.1] - 2026-12-29
### Improved (Projector UI/UX — Positive Polarity & Visual Hierarchy)
- **`public/bingo/display.html`:** ออกแบบใหม่ตามหลัก `ui-visual.md` (Piepenbrock 2013/2014 Positive Polarity ตัวเข้มบนพื้นสว่าง + คอนทราสต์ระดับ AAA), ขยายคอลัมน์กติกาชนะเป็น `420px` ให้มินิกริด 3 แนวใหญ่ชัดจากหลังห้อง (Schubbe 2020), และย้ายสถานะซิงก์ขึ้น Topbar พร้อมกันพื้นที่ `padding-right: 140px` ที่ footer ไม่ให้ซ้อนกับชิปเวอร์ชันมุมขวาล่าง

## [v1.2.0] - 2026-12-29
### Added & Improved (Offline-First Zero-Quota Projector Sync)
- **`public/bingo/index.html`:** ย้ายปุ่ม `📺 เปิดจอโปรเจกเตอร์ (จอที่ 2)` มาไว้ที่แถบควบคุมพิธีกรหลัก (`.caller-stage`) เปิดใช้ได้ตลอดเวลาทั้งโหมดกระดาษล้วน (Offline) และโหมดออนไลน์
- **`public/bingo/app.js` & `display.html`:** ใช้ W3C `BroadcastChannel` + `localStorage` ซิงก์จอที่ 1 → จอที่ 2 แบบ **0ms Latency และ 0 Cloudflare Quota** (ซ่อนกล่อง QR อัตโนมัติเมื่อเล่นกระดาษล้วน และยังคง Remote D1 fallback กรณีเปิดจอที่ 2 บนคอมพิวเตอร์อีกเครื่อง)

## [v1.1.3] - 2026-12-29
### Changed
- **`.agents/rules/cloudflare-webapp-standards.md` & `cf-git-cli-ops/SKILL.md`:** บรรจุมาตรฐานประหยัดโควตา Cloudflare (Request Coalescing, ≥4s Polling, Page Visibility Pause, Auto-Stop on Closed, Exponential Backoff, ETag 304) และมาตรฐานแยก Dual Changelog (`CHANGELOG.md` สำหรับ Dev vs `public/version.json` สำหรับหน้าเว็บ)
- **`public/version.json`:** ปรับคำอธิบายบนหน้า Production ให้สั้น กระชับ ปลอดศัพท์เทคนิค

## [v1.1.2] - 2026-12-29
### Performance (ลดการใช้โควตา Cloudflare Workers + D1 ลง ~70–80%)
- **`public/bingo/online-sync.js`:** รวม `subscribeRoom` + `subscribeClaims` เป็น Shared Poller เดียว (Request Coalescing ลด request ฝั่ง Host ลง 50%), ปรับ `BASE_POLL_MS = 4000`, หยุด Poll เมื่อ `visibilityState === 'hidden'` หรือ `status === 'closed'`, เพิ่ม Exponential Backoff สูงสุด 30 วินาที
- **`public/bingo/display.html`:** ใช้ 4s polling + visibility/closed pause + backoff + `If-None-Match`
- **`functions/api/bingo.js`:** เพิ่ม HTTP `ETag` (`W/"<updated_at>-<claims>-<next_card>"`) และคืน `304 Not Modified` เมื่อสถานะไม่เปลี่ยน

## [v1.1.1] - 2026-12-29
### Added
- **`public/shared/version-badge.js` & `public/version.json`:** เพิ่ม Changelog popover (W3C ARIA APG Disclosure Pattern) + ปรับเช็กเวอร์ชันใหม่ทุก 30 วินาทีและเมื่อ window focus

## [v1.1.0] - 2026-12-29
### Added
- **`public/bingo/display.html`:** จอโปรเจกเตอร์สำหรับผู้ชม (Extended Display) แสดงคำล่าสุดขนาดยักษ์, คำก่อนหน้า 5 คำล่าสุด, ภาพกติกาชนะ 3 แนวแบบ Dual-Coding, QR Code + รหัสห้อง, และแบนเนอร์ผู้กด BINGO สด
- **`public/bingo/index.html`:** เพิ่มปุ่ม `📺 เปิดจอโปรเจกเตอร์ (จอที่ 2)` ในแถบควบคุมห้องออนไลน์

## [v1.0.2] - 2026-12-29
### Added
- **`public/shared/version-badge.js` & `public/version.json`:** เพิ่มชิปเวอร์ชันมุมขวาล่างทุกหน้าและแจ้งเตือนอัปเดตโดยไม่รีโหลดทับงานที่เล่นค้างอยู่ (Mathur et al., SOUPS 2016)
- **`.agents/scripts/validate-agents.sh`:** เพิ่มด่านตรวจอัตโนมัติว่า `public/version.json` ถูกต้องและทุกหน้า HTML โหลด `/shared/version-badge.js`

## [v1.0.1] - 2026-12-29
### Fixed
- **`public/bingo/index.html` & `app.js`:** ปรับค่าเริ่มต้นเป็น Seed `#745481`, จำนวนใบรวม `100` ใบ, เริ่มแจกออนไลน์ใบที่ `#33` (`#33–#100`) และอัปเกรด `STORAGE_KEY` เป็น `_v5_d1` เพื่อไม่ให้ทับใบกระดาษ `#01–#32`

## [v1.0.0] - 2026-12-29
### Added
- วางสถาปัตยกรรม **Cloudflare Pages + Workers + D1 (SQLite) + Git** (`db/migrations/0001_init.sql`, `0002_hybrid_bingo.sql`, `db/bootstrap-all.sql`)
- เกมวัดผล PA1 W11 ปัดการ์ด PDPA & Tidy Data (`public/w11-pdpa.html`, `functions/api/scores.js`, `functions/api/admin/scores.js`, `public/dashboard.html`) — ปลอด PII 100%
- รวม Full Research-Backed Bingo Studio (`public/bingo/`) เข้ากับ Cloudflare D1 Adapter (`online-sync.js`) พร้อมธีม Tech สีสันสดใส และพิสูจน์ Prefix Invariance ด้วย Node (`#1–#32` ตรงใบกระดาษ 100%)
- ระบบ `.agents/` ครบชุด (Rules, Skills, 2-Layer Safety Hooks, `validate-agents.sh`) + `docs/research-foundations.md`
