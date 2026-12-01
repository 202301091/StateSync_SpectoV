import "./globals.css";

export const metadata = {
  title: "StateSync — Never Lose Your Flow",
  description:
    "Offline-first workspace application that preserves your working context across interruptions, refreshes, and devices.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
