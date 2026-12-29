"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

const icon = (d: ReactNode) => (
  <svg aria-hidden viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    {d}
  </svg>
);
const ITEMS = [
  { href: "/", label: "夕飯", icon: icon(<path d="M4 11h16c0 5-3 8-8 8s-8-3-8-8ZM9 7c-1-1 1-2 0-4M14 7c-1-1 1-2 0-4" />) },
  { href: "/menu", label: "献立表", icon: icon(<path d="M5 5h14v15H5zM5 10h14M9 3v4M15 3v4M9 14h6" />) },
  { href: "/settings", label: "設定", icon: icon(<path d="M4 7h9M17 7h3M4 17h3M11 17h9M15 4.8v4.4M9 14.8v4.4" />) },
];

export function BottomNav() {
  const path = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 rounded-t-3xl bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-2px_12px_rgba(120,80,50,0.12)]">
      <ul className="mx-auto flex max-w-md">
        {ITEMS.map((i) => (
          <li key={i.href} className="flex-1">
            <Link href={i.href} aria-current={path === i.href ? "page" : undefined} className={`flex min-h-16 flex-col items-center justify-center text-xs font-bold ${path === i.href ? "text-terra-deep" : "text-sub"}`}>
              {i.icon}
              {i.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
