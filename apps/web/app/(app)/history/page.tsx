"use client";
import { History } from "lucide-react";
import { useApi, type BookingT } from "@/lib/hooks";
import { PageHeader, Loading, Empty } from "@/components/app";
import BookingList from "@/components/BookingList";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function HistoryPage() {
  const history = useApi<BookingT[]>("/api/bookings", 8000);
  return (
    <div className="space-y-4">
      <PageHeader title="ประวัติ" back="/" />
      {!history.data ? <Loading /> : history.data.length === 0 ? <div className="space-y-2"><Empty icon={History} text="ยังไม่มีประวัติการซัก" /><Button asChild size="lg" className="h-12 w-full rounded-2xl"><Link href="/wash">เริ่มซักครั้งแรก</Link></Button></div> : <BookingList items={history.data.slice(0, 30)} />}
    </div>
  );
}
