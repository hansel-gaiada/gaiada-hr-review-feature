import Link from "next/link";
import { requireUser } from "@/lib/session";
import { signOutAction } from "@/app/actions/auth-actions";
import { Badge } from "@/components/ui/Badge";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const roleTag = user.role === "HR" ? "People & Culture" : user.isManager ? "Manager" : "Employee";
  const homeHref = user.role === "HR" ? "/hr" : "/dashboard";

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <header
        style={{
          minHeight: 80, borderBottom: "0.5px solid color-mix(in srgb, var(--hairline) 18%, transparent)",
          display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap",
          gap: "10px 30px", padding: "10px max(20px, calc((100% - 1340px) / 2))",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <Link href={homeHref} style={{ cursor: "pointer", fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 26, lineHeight: "35px", color: "var(--text-primary)" }}>
            Gaiada
          </Link>
          <div style={{ width: "0.5px", height: 20, background: "var(--hairline)", opacity: 0.25 }} />
          <div style={{ fontSize: 11, lineHeight: "18px", letterSpacing: "var(--track-wide)", textTransform: "uppercase", opacity: 0.55 }}>
            People &amp; Performance
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 20, flexWrap: "wrap" }}>
          <Link href={homeHref} style={{ fontSize: 11, lineHeight: "18px", letterSpacing: "var(--track-wide)", textTransform: "uppercase", opacity: 0.6, color: "var(--text-primary)" }}>
            Dashboard
          </Link>
          <Badge variant="outline">{roleTag}</Badge>
          <span style={{ fontSize: 14, lineHeight: "25px" }}>{user.name}</span>
          <form action={signOutAction}>
            <button type="submit" style={{ background: "none", border: "none", padding: 0, font: "inherit", fontSize: 11, lineHeight: "18px", letterSpacing: "var(--track-wide)", textTransform: "uppercase", opacity: 0.6, color: "var(--text-primary)", cursor: "pointer" }}>
              Sign out
            </button>
          </form>
        </div>
      </header>
      <main style={{ flex: 1, width: "100%", maxWidth: 1140, margin: "0 auto", padding: "50px 20px 100px" }}>
        {children}
      </main>
      <footer style={{ borderTop: "0.5px solid color-mix(in srgb, var(--hairline) 18%, transparent)", padding: "30px 20px", textAlign: "center" }}>
        <span style={{ fontSize: 12, lineHeight: "18px", opacity: 0.55 }}>© MMXXVI Gaia Digital Agency · People &amp; Performance Pilot</span>
      </footer>
    </div>
  );
}
