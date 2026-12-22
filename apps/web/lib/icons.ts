import { CircleCheck, Feather, Lock, PackageCheck, Play, RefreshCw, Shirt, TriangleAlert, Weight, WifiOff, Zap, type LucideIcon } from "lucide-react";

export const PROGRAM_ICON: Record<string, LucideIcon> = { quick: Zap, normal: Shirt, heavy: Weight, delicate: Feather };
export const STATE_ICON: Record<string, LucideIcon> = { IDLE: CircleCheck, RESERVED: Lock, READY: Play, WASHING: RefreshCw, COMPLETED: PackageCheck, ERROR: TriangleAlert, OFFLINE: WifiOff };
