---
trigger: glob
globs: ".agents/**, AGENTS.md"
---

# กฎควบคุมระบบ `.agents/` (`samchuk-edu-apps`)

1. คง `AGENTS.md` ≤ 3 KB และกฎ `always_on` รวม ≤ 15 KB เพื่อกัน Context Rot
2. ทุกกฎห้ามด้านความปลอดภัย (Secrets, PDPA, Destructive D1/Git) ต้องซิงก์ 1:1 ระหว่าง `rules/`, `hooks/safety-floor-guard.sh`, และ `recommended-cli-settings.json`
3. ห้ามเก็บไฟล์ผลลัพธ์ (`.pdf`, `.sqlite`, `.db`), ข้อมูลนักเรียนจริง (PDPA), หรือ secrets ไว้ใน `.agents/`
4. หลังแก้ไขไฟล์ใด ๆ ใน `.agents/` ต้องรัน `./.agents/scripts/validate-agents.sh` ให้ผ่าน `0 WARN / 0 FAIL` เสมอ
