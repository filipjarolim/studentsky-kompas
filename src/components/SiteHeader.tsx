"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Přehled", type: "nav-back" },
  { href: "/kompas", label: "Kompas", type: "nav-forward" },
  { href: "/zeptat", label: "Zeptat se", type: "nav-forward" },
] as const;

export function SiteHeader() {
  const path = usePathname();

  return (
    <header
      className="sticky top-0 z-30 border-b border-line bg-paper/85 backdrop-blur-md"
      style={{ viewTransitionName: "site-header" }}
    >
      <div className="mx-auto flex min-h-14 max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-2">
        <Link href="/" transitionTypes={["nav-back"]} className="text-[15px] font-extrabold tracking-tight">
          Studentský kompas
        </Link>
        <nav className="flex items-center gap-1 rounded-full bg-white p-1 ring-1 ring-line">
          {LINKS.map((link) => {
            const active = link.href === "/" ? path === "/" : path.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                transitionTypes={[link.type]}
                aria-current={active ? "page" : undefined}
                className={`rounded-full px-3 py-1.5 text-sm font-bold transition-colors duration-200 ${
                  active ? "bg-ink text-white" : "text-ink-soft hover:text-ink"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
