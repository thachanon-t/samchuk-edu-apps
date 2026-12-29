---
trigger: glob
globs: "public/**"
---

# Thai Typography & i18n Standards (Research-Backed)

1. **ฟอนต์และภาษา (`[N]` WCAG SC 3.1.1 / `[H]`):** ทุกหน้าต้องมี `<html lang="th">` และวาง `"Sarabun"` ไว้ตัวแรกของ `font-family` (`"Sarabun", Tahoma, sans-serif`)
2. **ห้าม `letter-spacing` กับภาษาไทย (`[H]`):** ไม่ว่าจะเป็นค่าบวกหรือลบ เพราะจะดึงสระบนและวรรณยุกต์หลุดจากพยัญชนะฐาน
3. **ห้าม `text-transform: uppercase` และห้ามใช้หน่วย `ch` กับข้อความไทย (`[H]`):** ใช้ `rem`, `%`, หรือ `px` แทน
4. **ระยะบรรทัด `line-height ≥ 1.6` (`[N]` SC 1.4.12 / `[H]`):** รองรับสระบน+วรรณยุกต์ซ้อน 2 ชั้นไม่ให้ชนบรรทัดบน
5. **ห้าม `word-break: break-all` และห้ามจัดชิดขอบ `text-align: justify` (`[N]` W3C Thai Layout Requirements §6.2, §8.1):** เพราะภาษาไทยไม่มีเว้นวรรคระหว่างคำ จะทำให้ตัดคำกลางพยางค์
6. **การส่งออก CSV ภาษาไทย:** ใส่ UTF-8 BOM (`\uFEFF`) นำหน้าเสมอเพื่อให้เปิดใน Microsoft Excel บนเครื่องโรงเรียนได้ไม่เพี้ยนเป็นภาษาต่างดาว
