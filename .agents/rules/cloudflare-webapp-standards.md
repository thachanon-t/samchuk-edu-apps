---
trigger: always_on
---

# มาตรฐานพัฒนาเว็บแอป Cloudflare Pages + Workers + D1 (`samchuk-edu-apps`)

1. **One Stack Forever:** ใช้ **Cloudflare Pages** (`public/`) + **Pages Functions** (`functions/api/`) + **D1 SQLite** (`db/migrations/`) + **Git** เท่านั้น ห้ามเพิ่มฐานข้อมูลหรือโฮสต์ค่ายอื่นโดยไม่จำเป็น
2. **PDPA Zero-PII (บังคับคู่กับ Hook):** ห้ามเก็บชื่อ-สกุล, เลขประจำตัว, อีเมล, หรือเบอร์โทรนักเรียนใน D1 ใช้เฉพาะ `room` และ `seat_no` (1–45)
3. **SQL & API Security:**
   - ทุกคำสั่ง SQL ต้องใช้ **D1 Prepared Statements** (`env.DB.prepare(...).bind(...)`) ห้ามต่อสตริง SQL
   - Validate ค่าทุกฟิลด์ฝั่ง Server เสมอ (`score`, `room`, `seat_no`) และล็อก endpoint ครูด้วย `env.TEACHER_API_KEY` (เก็บใน `.dev.vars` / Cloudflare Dashboard ห้ามฮาร์ดโค้ด)
   - ทุกการเปลี่ยนโครงสร้างตารางต้องเขียนเป็นไฟล์ Migration ใน `db/migrations/000X_<name>.sql`
4. **Research-Backed Game UX:** ออกแบบเกมแบบ **Intrinsic Integration** (กลไกเกม = ทักษะที่วัดจริง ไม่ใช่แค่ข้อสอบ ก ข ค ง), โหมด Self-Paced ลดความกังวล, มี **Elaborated Immediate Feedback**, และ UI แบบ **Low Cognitive Load** อ่านชัดบนทั้งมือถือและห้องคอม 411
5. **Cloudflare Free-Tier Quota Economy & Local-First Multi-Screen (`[N][G]`):**
   - การซิงก์ข้ามแท็บ/จอโปรเจกเตอร์บนเครื่องเดียวกัน ต้องใช้ **W3C `BroadcastChannel` + `localStorage`** (0ms · 0 quota · ใช้งานได้แม้ไม่มีเน็ต) ก่อนเสมอ ห้ามบังคับพึ่ง D1 API โดยไม่จำเป็น
   - API แบบ Polling ข้ามเครื่องใช้รอบ ≥ `4000ms`, รวม Poller ซ้ำซ้อนเป็นตัวเดียว (Request Coalescing), หยุดเมื่อ `visibilityState === 'hidden'` หรือ `status === 'closed'`, ใช้ Exponential Backoff, และส่ง HTTP `ETag` / `304 Not Modified`
6. **CLI-First Token Economy & Dual Changelog (`[E][G]`):**
   - ใช้ CLI (`git`, `gh`, `wrangler`) และ `curl` แทนการเปิดเบราว์เซอร์อ่าน DOM
   - แยกคำอธิบาย 2 ชั้น: `public/version.json` เขียนสั้นภาษาผู้ใช้ทั่วไป (ไม่ลงศัพท์เทคนิค) ส่วนรายละเอียดเชิงวิศวกรรมให้บันทึกใน `CHANGELOG.md` และ Git Tags
7. **หลักฐานอ้างอิง:** ดูฐานวิจัยฉบับเต็มได้ที่ `docs/research-foundations.md` ก่อนออกแบบฟีเจอร์ใหม่
