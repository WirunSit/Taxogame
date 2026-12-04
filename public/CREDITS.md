# เครดิต — PhylumQuest

## งานภาพ เสียง และโมเดล
ทั้งหมดสร้างด้วยโค้ดภายในโปรเจ็กต์นี้ ไม่มีไฟล์จากภายนอก:
- โมเดลสัตว์ ต้นไม้ และฉาก: three.js geometry แบบ procedural (`src/creatures/procedural/`, `src/world/`)
- ภาพประกอบกุญแจ ภาพตัดขวาง และภาพตัวอ่อน: SVG เขียนด้วยโค้ด (`src/lab/svgArt.ts`)
- ภาพในกล้องจุลทรรศน์: วาดด้วย Canvas 2D (`src/systems/Microscope.ts`)
- เสียงประกอบ: สังเคราะห์ด้วย Web Audio API (`src/core/audio.ts`)
- เสียงพากย์: Web Speech API ของเบราว์เซอร์ (เสียงภาษาไทยของเครื่องผู้เล่น)

## ไลบรารีและฟอนต์ (โอเพนซอร์ส)
| ชื่อ | สัญญาอนุญาต |
|---|---|
| three.js | MIT |
| Kanit (Cadson Demak) ผ่าน @fontsource/kanit | SIL Open Font License 1.1 |
| Sarabun (Cadson Demak) ผ่าน @fontsource/sarabun | SIL Open Font License 1.1 |
| Vite, TypeScript, Vitest (ใช้ตอนพัฒนา) | MIT / Apache-2.0 |

ไอคอนใช้อีโมจิของระบบปฏิบัติการผู้เล่น
