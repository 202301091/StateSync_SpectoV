import { Button } from "@/components/ui/button";

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-6 py-16 text-foreground">
      <div className="max-w-xl space-y-6 text-center">
        <div className="inline-flex items-center rounded-full border border-border bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
          StateSync — Offline-First Workspace
        </div>
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
          Never Lose Your Flow
        </h1>
        <p className="text-base text-muted-foreground">
          Preserve your active workspace, tasks, drafts, and UI context across
          interruptions, refreshes, and devices.
        </p>
        <div className="flex items-center justify-center gap-3">
          <Button variant="default">Get Started</Button>
          <Button variant="outline">Sign In</Button>
        </div>
      </div>
    </main>
  );
}
