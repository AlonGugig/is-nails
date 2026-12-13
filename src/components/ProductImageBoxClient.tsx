"use client";

import Image from "next/image";
import { ImageIcon } from "./Icons";

export function ProductImageBoxClient({ src, alt, sizes = "(max-width: 768px) 100vw, 50vw" }: { src?: string | null; alt: string; sizes?: string }) {
  if (!src) {
    return (
      <div className="flex size-full items-center justify-center bg-sand text-muted/50" role="img" aria-label={alt}>
        <ImageIcon />
      </div>
    );
  }
  return <Image src={src} alt={alt} fill sizes={sizes} priority className="object-cover" />;
}
