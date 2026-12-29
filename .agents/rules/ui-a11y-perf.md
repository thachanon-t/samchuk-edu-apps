---
trigger: glob
globs: "public/**"
---

# UI Accessibility & Mobile Performance (Research-Backed Floor)

กฎนี้มีศักดิ์สูงกว่าความสวยงาม (คัดกรองจากมาตรฐาน WCAG 2.2 + WebAIM Million 2026 + Core Web Vitals):

1. **ปิด 6 บั๊กที่พบบ่อยที่สุด 96% บนเว็บ (`[E]` WebAIM Million 2026):** คอนทราสต์ต่ำ, ลืม `alt`, input ไม่มี `<label for>`, ลิงก์/ปุ่มว่าง, ลืม `<html lang="th">`
2. **Semantic HTML ก่อน ARIA (`[E]`):** ใช้ `<button>`, `<label>`, `<th scope>` แท้เสมอ (หน้าเว็บที่ยัด ARIA เกินจำเป็นมี error สูงกว่า native HTML)
3. **WCAG 2.2 AA/AAA Floor & Explicit Contrast Pairing (`[N]` SC 1.4.3 / `[E]` Piepenbrock 2013/2014):**
   - คอนทราสต์ข้อความ ≥ `4.5:1` (จอโปรเจกเตอร์ ≥ `7:1`), ปุ่ม/UI ≥ `3:1`, ห้ามสื่อสถานะด้วยสีอย่างเดียว
   - **Positive Polarity Default:** หน้าจอห้องเรียนและจอโปรเจกเตอร์ใช้ **ตัวเข้มบนพื้นสว่าง** เสมอ (อ่านชัดกว่าในห้องเปิดไฟ)
   - **Explicit Pairing:** เมื่อกำหนด `background` ให้ `<button>` หรือการ์ดใด ๆ ต้องกำหนด `color` คู่กันเสมอ (กัน Global `button { color: #fff }` ทำให้เกิดตัวขาวบนพื้นขาว)
4. **ขนาดปุ่ม โซนนิ้วโป้ง และ Safe Zone มุมขวาล่าง (`[N]` Apple HIG / SC 2.4.11 / `[E]` Hoober UXmatters):**
   - ปุ่มทั่วไป ≥ `24×24px`, ปุ่มหลัก/ปุ่มยืนยัน ≥ `44×44px` และห้ามวางปุ่มลบในโซนนิ้วโป้งกดพลาดง่าย
   - **สงวนมุมขวาล่าง (`bottom: 10px; right: 12px`):** ห้ามวางปุ่มหรือข้อความ footer ทับมุมขวาล่าง (เว้น `padding-right: 140px` ที่ footer) เพราะสงวนไว้ให้ `/shared/version-badge.js`
5. **ไม่บล็อกการซูม & ไม่ล้นจอ 320px (`[N]` SC 1.4.4 / 1.4.10):** ห้ามใส่ `user-scalable=no`, ตารางข้อมูลเลื่อนแนวนอนได้เฉพาะตัวตาราง, รองรับ `prefers-reduced-motion`
6. **Performance Budget (`[N]` Core Web Vitals):** `LCP ≤ 2.5s`, `INP ≤ 200ms`, `CLS ≤ 0.1` (กำหนดขนาดรูป/QR ล่วงหน้ากันหน้าจอกระตุก)
