import { getImageUrl } from "@/lib/image-helper";

export function BrandLogo({ full = false, className = "" }: { full?: boolean; className?: string }) {
  return <img src={getImageUrl(full ? "/brand-logo.png" : "/brand-mark.png")}
    alt={full ? "Cook Next Door" : ""} width={full ? 540 : 256} height={full ? 472 : 229}
    className={`object-contain shrink-0 ${className}`} />;
}
