"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Dashboard" },
  { href: "/members", label: "Members" },
  { href: "/plans", label: "Plans" },
  { href: "/kiosk", label: "Kiosk" },
];

export function NavLinks({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  const links = isAdmin
    ? [...LINKS, { href: "/admin/users", label: "Users" }]
    : LINKS;
  return (
    <nav aria-label="Main" className="flex gap-1 self-stretch">
      {links.map(({ href, label }) => {
        const current =
          href === "/" ? pathname === "/" : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={current ? "page" : undefined}
            className="flex items-center border-b-4 border-transparent px-3 pt-1 text-white/75 hover:text-white focus-visible:outline-2 focus-visible:outline-plate-yellow aria-[current=page]:border-plate-yellow aria-[current=page]:font-medium aria-[current=page]:text-white"
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
