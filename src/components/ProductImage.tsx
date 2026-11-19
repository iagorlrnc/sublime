import Image from "next/image";
import { ShirtIllustration } from "./icons";
import { cn } from "@/lib/utils";

interface Props {
  src?: string | null;
  alt: string;
  color?: string;
  className?: string;
  sizes?: string;
  priority?: boolean;
}

/** Imagem de produto com fallback ilustrado quando não há foto cadastrada. */
export function ProductImage({ src, alt, color, className, sizes = "(max-width: 768px) 100vw, 33vw", priority }: Props) {
  if (!src) {
    return (
      <div className={cn("relative flex items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200", className)}>
        <ShirtIllustration color={color} className="h-3/5 w-3/5 drop-shadow-xl" />
      </div>
    );
  }
  return (
    <div className={cn("relative overflow-hidden bg-slate-100", className)}>
      <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className="object-cover" />
    </div>
  );
}
