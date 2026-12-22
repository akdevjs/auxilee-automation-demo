import Link from "next/link";
import { Logo } from "@/components/site-content";
export function Header() {
  return (
    <header className="absolute inset-x-0 top-0 z-40 px-4 pt-4 md:px-8 md:pt-6">
      <div className="mx-auto flex min-h-[72px] max-w-[1360px] items-center justify-between gap-4 rounded-2xl border border-slate-200/60 bg-white/95 px-4 shadow-lg backdrop-blur-xl md:px-7">
        <Logo />
        <nav
          aria-label="Main navigation"
          className="flex items-center gap-4 text-xs font-medium sm:gap-7 sm:text-sm"
        >
          <Link href="/">Demo home</Link>
          <Link href="/news-events">News & Events</Link>
        </nav>
        <span className="hidden rounded-full bg-primary px-3 py-2 text-[10px] uppercase tracking-widest text-white sm:block">
          Demonstration
        </span>
      </div>
    </header>
  );
}
