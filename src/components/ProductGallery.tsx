"use client";

import Image from "next/image";
import { useState } from "react";
import { ProductImageBoxClient } from "./ProductImageBoxClient";

export function ProductGallery({ images, alt }: { images: string[]; alt: string }) {
  const [active, setActive] = useState(0);
  return (
    <div>
      <div className="relative aspect-square overflow-hidden rounded-2xl bg-sand">
        <ProductImageBoxClient src={images[active]} alt={alt} />
      </div>
      {images.length > 1 && (
        <div className="mt-3 grid grid-cols-5 gap-2">
          {images.map((src, i) => (
            <button
              key={src}
              type="button"
              onClick={() => setActive(i)}
              className={`relative aspect-square overflow-hidden rounded-lg border-2 ${i === active ? "border-ink" : "border-transparent"}`}
              aria-label={`${alt} ${i + 1}`}
              aria-current={i === active}
            >
              <Image src={src} alt="" fill sizes="100px" className="object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
