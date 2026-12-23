"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { WELCOMED_KEY } from "@/lib/welcome";
import QueueNotice from "@/components/QueueNotice";
import LevelUp from "@/components/LevelUp";
import TabBar from "@/components/TabBar";
import { Loading } from "@/components/app";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, ready } = useAuth();
  const router = useRouter();
  useEffect(() => { if (ready && !user) router.replace(localStorage.getItem(WELCOMED_KEY) ? "/login" : "/welcome"); }, [ready, user, router]);
  if (!ready || !user) return <div className="mx-auto max-w-md p-5"><Loading rows={4} /></div>;
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[calc(5rem+env(safe-area-inset-bottom))]">
      <QueueNotice /><LevelUp />{children}<TabBar />
    </main>
  );
}
