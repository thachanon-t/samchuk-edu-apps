# Samchuk Edu Apps (`Cloudflare Pages + Workers + D1`)

ศูนย์รวมเว็บแอปเพื่อการจัดการเรียนรู้และการวัดผล รายวิชาวิทยาการคำนวณ 5 (ว30287), โครงงานนักเรียน และกิจกรรมเปิดบ้านวิชาการ โรงเรียนสามชุกรัตนโภคาราม ออกแบบร่วมใช้ Git กับทีมพัฒนาระบบโรงเรียน (`samchuk-idplan.pages.dev`)

## สถาปัตยกรรมหลัก (One Stack Forever)
- **Frontend:** Pure HTML / CSS / Vanilla JS (`public/`) — Low Cognitive Load, 0-build, โหลดเร็วบนมือถือและห้องคอม 411
- **Backend API:** Cloudflare Pages Functions (`functions/api/`) — คุมสิทธิ์, Validate คะแนนฝั่ง Server, ใช้ Prepared Statements 100%
- **Database:** Cloudflare D1 (SQLite) (`db/migrations/`) — SQL แท้, Never Pause 24/7, ฟรี 5M reads/วัน
- **Research Base:** อ่านรายละเอียดและหลักฐานเชิงประจักษ์ทั้งหมดได้ที่ [docs/research-foundations.md](docs/research-foundations.md)

## การเริ่มต้นใช้งาน (Local Dev)
1. คัดลอก `wrangler.toml.example` เป็น `wrangler.toml` และใส่ `database_id` ของ D1
2. รัน Migration บนฐานข้อมูลจำลองในเครื่อง:
   ```zsh
   npx wrangler d1 migrations apply samchuk-edu-db --local
   ```
3. เปิดเซิร์ฟเวอร์จำลองในเครื่อง:
   ```zsh
   npx wrangler pages dev public --d1=DB=samchuk-edu-db --local
   ```
4. ทดสอบ API เบื้องต้นที่ `http://localhost:8788/api/health`

## นโยบาย PDPA & ความปลอดภัย
- เก็บเฉพาะรหัสห้องและเลขที่ (`room`, `seat_no`) **ห้ามเก็บชื่อ-สกุล เลขประจำตัว หรืออีเมลนักเรียน** ลงใน D1
- ห้าม commit `.env`, `.dev.vars`, หรือไฟล์ความลับเข้า Git เด็ดขาด
