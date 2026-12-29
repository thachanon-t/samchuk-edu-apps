---
trigger: model_decision
description: Apply software engineering Definition of Done, reusable modular design, cache-safe updates, and config-example sync when building or refactoring webapps.
---

# Software Engineering Definition of Done & Reuse Discipline

คัดกรองจากหลักฐานวิจัยด้านวิศวกรรมซอฟต์แวร์ (`Parnas 1972` `[G]`, `Mathur et al. SOUPS 2016` `[E]`, `CRITIC / Reflexion` `[E]`):

1. **Reuse Before Duplicate:**
   - ใช้ Design Tokens และสไตล์พื้นฐานร่วมกันจาก `public/shared/edu-theme.css` แทนการคัดลอก `:root` CSS ซ้ำทุกหน้า
   - คงอัลกอริทึมแกนกลาง (เช่น `public/bingo/bingo-engine.js`) เป็นโมดูล Read-Only ที่นำกลับมาใช้ซ้ำได้ทั้งฝั่ง Host และ Player โดยไม่แยกสำเนา
2. **Config-Example 1:1 Sync:**
   - เพิ่มคีย์ใหม่ใน `wrangler.toml` หรือตัวแปรสภาพแวดล้อม (`env.*`) → ต้องอัปเดต `wrangler.toml.example` (และ `README.md`) ด้วยค่า placeholder ใน commit เดียวกัน
3. **Cache-Safe Static Updates & Version Chip (`[E]` Mathur et al., SOUPS 2016):**
   - ทุก API response ที่คืนข้อมูลสด (`/api/bingo`, `/api/admin/scores`, `/api/health`) ต้องส่ง `cache-control: no-store`
   - ทุกหน้าใน `public/` ต้องโหลด `/shared/version-badge.js` และทุกครั้งที่ออก release tag ใหม่ ต้องอัปเดตเลขเวอร์ชันใน `public/version.json` ให้ตรงกันเสมอ
4. **Definition of Done (ครบก่อนจบงาน):**
   - โค้ดใหม่ถูกรันทดสอบจริงอย่างน้อย 1 รอบ (ไม่ใช่แค่ตรวจด้วยตา)
   - รองรับทั้ง Error State และ Empty State (เช่น ยังไม่มีคะแนน / ห้องปิดแล้ว / เน็ตหลุด)
   - ไม่มี `console.log` ดีบัก, ไม่มี secrets, ไม่มีการต่อสตริง SQL ใน `functions/api/`
   - เอกสาร (`README.md` / `AGENTS.md`) ตรงกับโค้ดล่าสุด และ `./.agents/scripts/validate-agents.sh` ผ่าน `0 FAIL, 0 WARN`
