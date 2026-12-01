import "./globals.css";

export const metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
  ),
  title: "StateSync — Never Lose Your Flow",
  description:
    "Offline-first workspace application that preserves your working context across interruptions, refreshes, and devices.",
  icons: {
    icon: "/logo.jpeg",
    shortcut: "/logo.jpeg",
    apple: "/logo.jpeg",
  },
  openGraph: {
    title: "StateSync — Never Lose Your Flow",
    description:
      "A smart, offline-first workspace that preserves your context and lets you continue exactly where you left off.",
    type: "website",
    images: [
      {
        url: "/banner.png",
        alt: "StateSync — Never Lose Your Flow",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "StateSync — Never Lose Your Flow",
    description:
      "Preserve your active workspace, tasks, drafts, and UI context across interruptions, refreshes, and devices.",
    images: ["/banner.png"],
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
