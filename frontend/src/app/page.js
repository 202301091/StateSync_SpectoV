import Image from "next/image";
import Link from "next/link";
import { BrandLogo } from "@/components/BrandLogo";
import { buttonVariants } from "@/components/ui/button";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-background/95">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <BrandLogo href="/" size="md" />
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              Sign In
            </Link>
            <Link
              href="/signup"
              className={buttonVariants({ variant: "default", size: "sm" })}
            >
              Get Started
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-12 sm:py-16">
        <div className="mx-auto max-w-2xl space-y-5 text-center">
          <Image
            src="/banner.png"
            alt="StateSync offline-first workspace preview across desktop and mobile"
            width={1600}
            height={800}
            className="h-auto w-full object-cover rounded-lg"
            priority
          />

          <div className="inline-flex items-center rounded-full border border-border bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
            Offline-First Workspace &amp; Context Recovery
          </div>
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
            Never Lose Your Flow
          </h1>
          <p className="text-base text-muted-foreground sm:text-lg">
            Preserve your active workspace, tasks, drafts, and UI context across
            interruptions, refreshes, and devices.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Link
              href="/signup"
              className={buttonVariants({ variant: "default", size: "lg" })}
            >
              Get Started
            </Link>
            <Link
              href="/login"
              className={buttonVariants({ variant: "outline", size: "lg" })}
            >
              Sign In
            </Link>
          </div>
        </div>

        <div className="mt-10 overflow-hidden rounded-xl border border-border bg-card shadow-md">
        </div>
      </main>
    </div>
  );
}
