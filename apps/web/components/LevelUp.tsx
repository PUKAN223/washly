"use client";
// Celebrates when the level is higher than the last one this device saw.
import { useEffect, useState } from "react";
import Bubbles from "@/components/Bubbles";
import Mascot from "@/components/Mascot";
import { AlertDialog, AlertDialogAction, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useAuth } from "@/lib/auth";
import { useApi, type Stats } from "@/lib/hooks";
import { buzz } from "@/lib/feel";

export default function LevelUp() {
  const { user } = useAuth();
  const level = useApi<Stats>("/api/me/stats", 8000).data?.level;
  const [reached, setReached] = useState<number | null>(null);
  useEffect(() => {
    if (!user || level === undefined) return;
    const key = `washly_level_${user.id}`, seen = Number(localStorage.getItem(key));
    localStorage.setItem(key, String(level));
    if (seen && level > seen) { setReached(level); buzz([60, 60, 120]); }
  }, [user, level]);
  return (
    <AlertDialog open={reached !== null} onOpenChange={(open) => !open && setReached(null)}>
      <AlertDialogContent className="text-center">
        <Bubbles />
        <Mascot pose="cheer" className="mx-auto size-40" />
        <AlertDialogHeader className="items-center sm:items-center sm:text-center">
          <AlertDialogTitle className="text-2xl">เลเวล {reached}!</AlertDialogTitle>
          <AlertDialogDescription>ซักครบจนเลเวลขึ้นแล้ว</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter><AlertDialogAction className="h-12 w-full">เยี่ยม</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
