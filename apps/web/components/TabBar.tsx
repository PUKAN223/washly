"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { House, User, Wallet, WashingMachine } from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/", label: "หน้าหลัก", Icon: House },
  { href: "/wash", label: "ซักผ้า", Icon: WashingMachine },
  { href: "/wallet", label: "กระเป๋าเงิน", Icon: Wallet },
  { href: "/profile", label: "โปรไฟล์", Icon: User },
];

export default function TabBar() {
  const path = usePathname();
  return (
    <nav aria-label="เมนูหลัก" className="fixed inset-x-0 bottom-0 z-30 mx-auto flex max-w-md border-t bg-card/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg">
      {TABS.map(({ href, label, Icon }) => {
        const on = path === href || (href === "/" && path === "/history") || (href === "/wash" && path.startsWith("/wash/"));
        return (
          <Link key={href} href={href} aria-current={on ? "page" : undefined} className={cn("flex h-16 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] text-muted-foreground", on && "font-bold text-primary")}>
            <span className={cn("grid h-8 w-14 place-items-center rounded-full transition-colors duration-300", on && "bg-secondary")}><Icon className={cn("size-5", on && "pop")} /></span>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
