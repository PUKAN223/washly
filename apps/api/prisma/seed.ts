import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
await db.machine.upsert({ where: { id: "WM-001" }, update: {}, create: { id: "WM-001", name: "เครื่องซักผ้า 1", capacityKg: 10 } });
// second test machine, permanently broken until an admin puts it back in service
await db.machine.upsert({ where: { id: "WM-002" }, update: {}, create: { id: "WM-002", name: "เครื่องซักผ้า 2", capacityKg: 14, outOfOrder: true } });
const programs = [
  { key: "quick", nameTh: "ซักด่วน", duration: 1200, price: 30, description: "ซักเร็ว 20 นาที", suitableFor: "ผ้าสะอาดเล็กน้อย / เสื้อยืด" },
  { key: "normal", nameTh: "ซักปกติ", duration: 2400, price: 50, description: "ซักมาตรฐาน 40 นาที", suitableFor: "เสื้อผ้าทั่วไป" },
  { key: "heavy", nameTh: "ซักหนัก", duration: 3600, price: 70, description: "ซักหนัก 60 นาที", suitableFor: "ผ้าหนา / ผ้าเปื้อนมาก / ผ้าห่ม" },
  { key: "delicate", nameTh: "ผ้าบอบบาง", duration: 1800, price: 40, description: "ซักถนอมผ้า 30 นาที", suitableFor: "ผ้าไหม / ผ้าลูกไม้ / ชุดชั้นใน" },
];
for (const p of programs) await db.program.upsert({ where: { key: p.key }, update: p, create: p });
for (const [email, name, role, pw] of [["admin@washly.local", "Admin", "ADMIN", "admin1234"], ["user@washly.local", "Demo User", "USER", "user1234"]] as const) {
  const u = await db.user.upsert({ where: { email }, update: {}, create: { email, name, role, passwordHash: await Bun.password.hash(pw), wallet: { create: {} } } });
}
console.log("seeded");
await db.$disconnect();
