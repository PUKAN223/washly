import Mascot from "@/components/Mascot";
import Link from "next/link";
import { Button } from "@/components/ui/button";
export default function NotFound() {
  return <main className="grid min-h-dvh place-items-center p-6 text-center"><div className="space-y-4"><Mascot pose="sad" className="mx-auto size-36" /><h1 className="text-2xl font-bold">ไม่พบหน้าที่ต้องการ</h1><Button asChild><Link href="/">กลับหน้าหลัก</Link></Button></div></main>;
}
