"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "✏️ 쓰기" },
  { href: "/list", label: "📒 목록" },
  { href: "/stats", label: "📊 통계" },
  { href: "/zones", label: "🗺️ 구역·작물" },
  { href: "/settings", label: "⚙️" },
];

export default function Nav() {
  const path = usePathname();
  if (path === "/login") return null;
  return (
    <nav className="sticky top-0 z-10 border-b bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-md">
        {TABS.map((t) => {
          const on = t.href === "/" ? path === "/" : path.startsWith(t.href);
          return (
            <Link key={t.href} href={t.href}
              className={`flex-1 whitespace-nowrap py-3 text-center text-[13px] ${on ? "border-b-2 border-green-700 font-bold text-green-800" : "text-gray-500"}`}>
              {t.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
