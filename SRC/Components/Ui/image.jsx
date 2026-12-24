import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * The one image component for content images (proof photos, avatars).
 * `fill` makes it cover its nearest positioned parent.
 */
export function Image({ src, alt = "", className, fill = false, fallback = null, ...props }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) return fallback;

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className={cn(fill && "absolute inset-0 h-full w-full object-cover", className)}
      {...props}
    />
  );
}

export default Image;
