"use client";
import Mascot from "@/components/Mascot";
import { Button } from "@/components/ui/button";
export default function Error({ reset }: { error: Error; reset: () => void }) {
  return <main className="grid min-h-dvh place-items-center p-6 text-center"><div className="space-y-4"><Mascot pose="sad" className="mx-auto size-36" /><h1 className="text-2xl font-bold">เกิดข้อผิดพลาด</h1><p className="text-muted-foreground">ลองใหม่อีกครั้ง หากยังพบปัญหากรุณาติดต่อเจ้าหน้าที่</p><Button onClick={reset}>ลองใหม่</Button></div></main>;
}
