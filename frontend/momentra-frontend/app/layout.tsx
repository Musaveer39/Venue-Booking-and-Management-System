import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Momentra | Celebrate Beautifully",
  description: "Book venues effortlessly for moments that matter",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col bg-zinc-50 text-zinc-900">
        {/* ---------- HEADER ---------- */}
        <header className="sticky top-0 z-50 backdrop-blur bg-white/70 border-b border-zinc-200">
          <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
            <h1 className="text-xl font-semibold tracking-tight">
              Momentra
            </h1>
            <span className="text-sm text-zinc-500 hidden sm:block">
              Book moments, not stress
            </span>
          </div>
        </header>

        {/* ---------- MAIN ---------- */}
        <main className="flex-1 w-full px-6 py-10">
          <div className="max-w-7xl mx-auto">
            {children}
          </div>
        </main>

        {/* ---------- FOOTER ---------- */}
        <footer className="border-t border-zinc-200">
          <div className="max-w-7xl mx-auto px-6 py-6 text-sm text-zinc-500 flex flex-col sm:flex-row gap-2 justify-between">
            <span>© {new Date().getFullYear()} Momentra</span>
            <span>Made with ❤️ in India</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
