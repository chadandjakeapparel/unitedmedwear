import type { Metadata } from "next";
import Link from "next/link";
import { ButtonMark } from "@/components/button-mark";
import { isAdmin } from "@/lib/admin-auth";
import { LogoutButton } from "@/components/admin/logout-button";

export const metadata: Metadata = {
  title: "Orders admin | United Medwear",
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const signedIn = await isAdmin();
  return (
    <div className="admin-shell">
      <header className="admin-header">
        <div className="container admin-header-inner">
          <Link className="admin-brand" href="/admin">
            <ButtonMark />
            <span>United Medwear</span>
            <span className="mono admin-badge">Orders admin</span>
          </Link>
          <nav className="admin-nav">
            <Link href="/" target="_blank">View site ↗</Link>
            {signedIn ? <LogoutButton /> : null}
          </nav>
        </div>
      </header>
      <main className="container admin-main" id="main-content">
        {children}
      </main>
    </div>
  );
}
