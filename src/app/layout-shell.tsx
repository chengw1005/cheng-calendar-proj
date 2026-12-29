import Link from "next/link";

export function LayoutShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="container">
      {children}

      <nav className="card bottomNav" style={{ marginTop: "1rem" }}>
        <Link href="/calendar">Calendar</Link>
        <Link href="/activities">Activities</Link>
        <Link href="/search">Search</Link>
        <Link href="/stats">Stats</Link>
      </nav>
    </div>
  );
}
