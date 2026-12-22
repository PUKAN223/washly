"use client";
import { useEffect, useState } from "react";
import { Check, Download, EllipsisVertical, Share, Smartphone, SquarePlus, X, type LucideIcon } from "lucide-react";
import { Drawer, DrawerContent, DrawerDescription, DrawerFooter, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";

let prompt: any = null; // Chrome/Android fire this once, often before the profile screen is open
const listeners = new Set<() => void>();
if (typeof window !== "undefined") window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); prompt = e; listeners.forEach((l) => l()); });

/** Registers the service worker. Browsers only allow it on https or localhost. */
export function ServiceWorker() {
  useEffect(() => {
    if (window.isSecureContext && "serviceWorker" in navigator && process.env.NODE_ENV === "production") navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return null;
}

const DISMISSED = "washly_install_dismissed";

/** Recommends installing while the app is still running in a browser tab. One tap where the browser
 *  offers its own dialog; otherwise the three steps for this kind of device. */
export function InstallApp({ dismissible = false }: { dismissible?: boolean }) {
  const [, redraw] = useState(0);
  const [ios, setIos] = useState(false);
  const [show, setShow] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const l = () => redraw((n) => n + 1); listeners.add(l);
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
    const installed = matchMedia("(display-mode: standalone)").matches || (navigator as any).standalone === true;
    setShow(!installed && !(dismissible && localStorage.getItem(DISMISSED)));
    const done = () => setShow(false);
    window.addEventListener("appinstalled", done);
    return () => { listeners.delete(l); window.removeEventListener("appinstalled", done); };
  }, [dismissible]);
  if (!show) return null;

  const install = async () => {
    if (!prompt) return setOpen(true);
    await prompt.prompt(); prompt = null; redraw((n) => n + 1);
  };
  const steps: [LucideIcon, string][] = ios
    ? [[Share, "กดปุ่มแชร์ของ Safari"], [SquarePlus, "เลือก “เพิ่มไปยังหน้าจอโฮม”"], [Check, "กด “เพิ่ม”"]]
    : [[EllipsisVertical, "เปิดเมนูของเบราว์เซอร์"], [SquarePlus, "เลือก “ติดตั้งแอป” หรือ “เพิ่มลงในหน้าจอหลัก”"], [Check, "กดยืนยัน"]];

  return (
    <>
      <section aria-label="ติดตั้งแอป" className="flex items-center gap-3 rounded-2xl border bg-card p-3">
        <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-secondary text-primary"><Smartphone className="size-6" /></span>
        <div className="min-w-0 flex-1"><p className="truncate font-bold">ติดตั้งแอป</p><p className="truncate text-xs text-muted-foreground">เปิดจากหน้าจอโฮม</p></div>
        <Button className="h-10 rounded-full px-4" onClick={install}><Download />ติดตั้ง</Button>
        {dismissible && <button type="button" aria-label="ไม่ต้องแสดงอีก" className="-mr-1 grid size-8 place-items-center text-muted-foreground" onClick={() => { localStorage.setItem(DISMISSED, "1"); setShow(false); }}><X className="size-4" /></button>}
      </section>
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerContent>
          <div className="mx-auto w-full max-w-md">
            <DrawerHeader><DrawerTitle>ติดตั้งใน 3 ขั้นตอน</DrawerTitle><DrawerDescription>{ios ? "iPhone / iPad" : "Android / คอมพิวเตอร์"}</DrawerDescription></DrawerHeader>
            <ol className="space-y-2 px-4">{steps.map(([Icon, text], i) => (
              <li key={text} className="flex items-center gap-3 rounded-2xl border bg-card p-3">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{i + 1}</span>
                <span className="flex-1 text-sm font-bold">{text}</span><Icon className="size-5 shrink-0 text-primary" />
              </li>))}</ol>
            <DrawerFooter><Button size="lg" className="h-12" onClick={() => setOpen(false)}>เข้าใจแล้ว</Button></DrawerFooter>
          </div>
        </DrawerContent>
      </Drawer>
    </>
  );
}
