---
name: cf-d1-game-builder
description: >-
  Scaffold, implement, and verify research-backed educational web games, live Bingo rooms,
  or student projects on Cloudflare Pages, Workers Functions, and D1 SQLite.
---

# Cloudflare Pages + D1 Educational WebApp Workflow (`cf-d1-game-builder`)

ใช้ขั้นตอนนี้อย่างเป็นระบบเมื่อสร้างหรือต่อยอดเว็บแอปเกมวัดผล PA1, เกม Bingo สด, หรือโครงงานนักเรียนใน `samchuk-edu-apps`

## ขั้นตอนการทำงาน
1. **ตรวจสอบฐานวิจัยและสคีมา:** อ่าน `docs/research-foundations.md` และ `db/migrations/` เพื่อใช้ตารางที่มีอยู่แล้วหรือวางแผน Migration ใหม่โดยไม่ซ้ำซ้อน
2. **ออกแบบกลไกเกม (Intrinsic Integration):**
   - หลีกเลี่ยงรูปแบบข้อสอบ ก ข ค ง ล้วน (Chocolate-Covered Broccoli) ให้ผูกกลไกการเล่นเข้ากับทักษะจริง (เช่น ปัดการ์ด PDPA, คลิกจับผิดเซลล์ตารางข้อมูล, เกม Bingo ห้องเรียน)
   - ใส่ Immediate Elaborated Feedback (เฉลยเหตุผลทันที), Streak/Combo และโหมด Self-Paced
3. **ออกแบบฐานข้อมูลและ API (Secure-by-Design):**
   - เพิ่มไฟล์ Migration `db/migrations/000X_<feature>.sql` หากมีตาราง/คอลัมน์ใหม่
   - เขียน Cloudflare Pages Function ใน `functions/api/<endpoint>.js` โดยใช้ `env.DB.prepare(...).bind(...)` ทุกจุด, Validate input ฝั่ง Server, และไม่เก็บ PII ของนักเรียน
4. **สร้างหน้าเว็บ (`public/`):**
   - ใช้ HTML/CSS/Vanilla JS โทนสะอาด Low Cognitive Load ฟอนต์ Sarabun รองรับทั้งมือถือและห้องคอม 411
   - ปิดท้ายหน้าครู/คู่มือด้วยกล่อง "จุดที่ครูควรตรวจก่อนใช้"
5. **การตรวจรับก่อนจบงาน (Verification):**
   - ตรวจว่าไม่มีการต่อสตริง SQL ใน `functions/api/` และไม่มี secret/PII ในซอร์สโค้ด
   - ทดสอบ migration และหน้าเว็บในเครื่องด้วย `npx wrangler d1 migrations apply ... --local` และ `npx wrangler pages dev`
   - รัน `./.agents/scripts/validate-agents.sh` ให้ผ่าน `0 WARN / 0 FAIL`
