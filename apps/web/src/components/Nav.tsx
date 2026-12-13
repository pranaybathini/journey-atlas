import Link from "next/link";
import { site } from "@/lib/site";
import { Logo } from "./Logo";
import { ThemeSwitch } from "./ThemeSwitch";

const LINKS = [
  { href: "/playground", label: "Playground" },
  { href: "/examples", label: "Examples" },
  { href: "/docs", label: "Docs" },
  { href: "/blog", label: "Blog" },
];

export function Nav() {
  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b border-edge bg-bg/92 backdrop-blur-md">
      <nav
        aria-label="Main"
        className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-3 sm:gap-5 sm:px-6"
      >
        <Link
          href="/"
          aria-label="Journey Atlas home"
          className="flex items-center gap-2.5 font-display text-xl font-semibold tracking-tight"
        >
          <Logo size={30} />
          <span className="hidden whitespace-nowrap min-[470px]:inline">Journey Atlas</span>
        </Link>
        <ul className="ml-auto flex items-center gap-0 text-[13px] font-medium text-fg-muted sm:gap-1 sm:text-sm">
          {LINKS.map((l) => (
            <li key={l.href}>
              <Link
                href={l.href}
                className="rounded-[3px] px-2 py-2 transition-colors hover:bg-surface-2 hover:text-fg sm:px-3.5"
              >
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="hidden lg:block">
          <ThemeSwitch />
        </div>
        <a
          href={site.githubUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="btn hidden !min-h-10 !px-4 text-sm md:inline-flex"
        >
          GitHub
        </a>
      </nav>
    </header>
  );
}
