import Image from "next/image";
import Link from "next/link";
import { cn } from "cn";

const SIZE_MAP = {
  sm: { box: 28, text: "text-sm" },
  md: { box: 34, text: "text-base" },
  lg: { box: 44, text: "text-xl" },
};

/**
 * Reusable StateSync logo mark + optional wordmark.
 */
export function BrandLogo({
  href = "/",
  size = "sm",
  showText = true,
  className,
}) {
  const { box, text } = SIZE_MAP[size] || SIZE_MAP.sm;

  const content = (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <Image
        src="/logo.jpeg"
        alt="StateSync logo"
        width={box}
        height={box}
        className="rounded-full border border-border bg-white object-cover"
        priority
      />
      {showText ? (
        <span className={cn("font-semibold tracking-tight text-foreground", text)}>
          StateSync
        </span>
      ) : null}
    </span>
  );

  if (!href) return content;

  return (
    <Link href={href} className="inline-flex items-center hover:opacity-90">
      {content}
    </Link>
  );
}
