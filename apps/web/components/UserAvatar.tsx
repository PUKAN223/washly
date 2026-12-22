import type { User } from "@/lib/store";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

export default function UserAvatar({ user, className }: { user: User | null; className?: string }) {
  return (
    <Avatar className={cn("size-12", className)}>
      {user?.avatar && <AvatarImage src={user.avatar} alt="" className="object-cover" />}
      <AvatarFallback className="bg-secondary text-lg font-bold text-primary">{user?.name.slice(0, 1).toUpperCase()}</AvatarFallback>
    </Avatar>
  );
}

/** Centre-crops any photo to a 256px JPEG, small enough to store with the account. */
export async function shrinkPhoto(file: File) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const side = Math.min(img.naturalWidth, img.naturalHeight), canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    canvas.getContext("2d")!.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 256, 256);
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally { URL.revokeObjectURL(url); }
}
