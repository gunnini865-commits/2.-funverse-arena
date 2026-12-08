# FunVerse Arena 2.0 — Neon Party

## เปิดเกมบน Windows 11
1. แตกไฟล์ ZIP ไปเป็นโฟลเดอร์ใหม่ `funverse-arena-v3`
2. เปิดโฟลเดอร์ `funverse-arena-v3`
3. คลิกช่อง Address ของ File Explorer พิมพ์ `cmd` แล้วกด Enter
4. พิมพ์ `npm install` (ครั้งแรกครั้งเดียว)
5. พิมพ์ `npm start`
6. เปิด Chrome ที่ http://localhost:3000

## สิ่งใหม่ในเวอร์ชัน 3.0 — REAL 3D
- ตัวละคร 3D สร้างจากโมเดล Mesh ใน Three.js พร้อมแสงและวัสดุ
- ลากเมาส์/นิ้วเพื่อหมุนดูตัวละครได้
- ต้องเชื่อมต่ออินเทอร์เน็ตเพื่อโหลด Three.js จาก CDN ในครั้งแรก

## สิ่งเดิมจากเวอร์ชัน 2.0
- Neon City UI และเอฟเฟกต์แสง
- Character Select พร้อมตัวละครสไตล์ 3D-inspired (ภาพ 2.5D ด้วย CSS ไม่ใช่โมเดล 3D จริง)
- เสียงประกอบสังเคราะห์ผ่าน Web Audio พร้อมปุ่มปิดเสียง
- ร้านค้าเครื่องประดับ 6 แบบ ใช้เหรียญในเกมซื้อและสวมใส่
- ระบบ XP, Level และ Coins เก็บใน localStorage ของเบราว์เซอร์
- เอฟเฟกต์ Confetti เมื่อได้รับรางวัล
- มินิเกมออนไลน์เดิม 5 เกมยังคงอยู่

## หมายเหตุ
- ระบบ Level/XP/Coins และของแต่งเก็บในเครื่องของผู้เล่นแต่ละคน ไม่ซิงก์ข้ามอุปกรณ์ และยังไม่ใช่ระบบบัญชีออนไลน์
- ตัวละครเป็นงานภาพสไตล์ 2.5D ด้วย CSS/Emoji ยังไม่ใช่โมเดล 3D ที่หมุนได้จริง
- เกมออนไลน์ยังต้องใช้ server ที่เปิดค้างไว้ และเพื่อนต่างเครือข่ายต้องใช้การ deploy
- เป็นเวอร์ชันทดลอง ควรทดสอบก่อนใช้จริงในงาน


VERSION 3.1 - PARTY MIX UPDATE
- Added Party Mix mode with four rotating quick challenges: Quick Math, Emoji Hunt, Odd Emoji, and Number Memory.
- Choose a 1, 3, 5, 7, or 10 minute session before starting.
- New challenge every 12 seconds; correct answers award 100 points.
- Existing five mini-games remain available.
- Responsive mobile controls/layout are retained.
