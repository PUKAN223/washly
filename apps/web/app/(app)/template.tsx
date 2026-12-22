"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

// left-to-right order of the screens; history sits "deeper" than the tabs
const ORDER = ["/", "/wash", "/wallet", "/profile", "/history"];
const rank = (p: string) => (p.startsWith("/wash/") ? 1.5 : ORDER.indexOf(p));
let last: string | null = null;

/** A template remounts on every navigation, so each screen animates in once. */
export default function Transition({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [cls] = useState(() => (last === null || last === path ? "" : rank(path) > rank(last) ? "page-next" : "page-prev"));
  useEffect(() => { last = path; }, [path]);
  return <div className={`flex flex-1 flex-col ${cls}`}>{children}</div>;
}
