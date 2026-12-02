"use client";

import * as React from "react";
import Image, { type ImageProps } from "next/image";

type FallbackImageProps = Omit<ImageProps, "src"> & { src: string | null };

const PLACEHOLDER = "/placeholder.svg";

export function FallbackImage({ src, alt, ...props }: FallbackImageProps) {
  const [failed, setFailed] = React.useState<string | null>(null);
  const target = src ?? PLACEHOLDER;
  const current = failed === target ? PLACEHOLDER : target;

  return (
    <Image
      {...props}
      src={current}
      alt={alt}
      onError={() => setFailed(target)}
    />
  );
}
