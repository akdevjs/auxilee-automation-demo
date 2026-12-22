import Link from "next/link";
import type { ReactNode } from "react";
export function Logo({ inverse = false }: { inverse?: boolean }) {
  return (
    <Link href="/" aria-label="Auxilee demo home" className="inline-flex shrink-0">
      <img
        src={inverse ? "/assets/auxilee-logo-white.png" : "/assets/auxilee-logo-blue.png"}
        alt="Auxilee"
        className="h-auto w-[7.5rem] object-contain md:w-[8.5rem]"
      />
    </Link>
  );
}
export function Label({ children, dark = false }: { children: ReactNode; dark?: boolean }) {
  return <p className={`section-label ${dark ? "section-label-dark" : ""}`}>{children}</p>;
}
export function Footer() {
  return (
    <footer className="bg-primary px-5 py-12 text-white md:px-10">
      <div className="mx-auto flex max-w-[1280px] flex-col justify-between gap-7 sm:flex-row sm:items-center">
        <Logo inverse />
        <p className="max-w-md text-sm leading-7 text-white/65">
          Auxilee demonstration · Sample event summaries and newsletter registration. Connected only
          to the demo CRM.
        </p>
        <Link href="/news-events" className="text-sm text-action">
          Explore News & Events →
        </Link>
      </div>
    </footer>
  );
}
