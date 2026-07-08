import { LoginForm } from "./LoginForm";
import { DEMO_PERSONAS } from "@/lib/demo-personas";
import { demoSignIn } from "@/app/actions/auth-actions";

export default function LoginPage() {
  const googleEnabled = !!process.env.GOOGLE_CLIENT_ID;

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "60px 20px" }}>
      <div style={{ width: "100%", maxWidth: 920, display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", animation: "fadeUp 520ms var(--ease-luxury) both" }}>
        <div style={{ fontSize: 12, lineHeight: "18px", letterSpacing: "var(--track-wide)", textTransform: "uppercase", color: "var(--accent)" }}>
          Gaia Digital Agency · People &amp; Performance
        </div>
        <h1 style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: "clamp(36px,6vw,52px)", lineHeight: 1.2, margin: "20px 0 15px" }}>
          The Mid-Year Review.
        </h1>
        <p style={{ fontSize: 18, lineHeight: "30px", maxWidth: 560, margin: 0, opacity: 0.75 }}>
          Three perspectives, one honest portrait. Sign in to complete your assessments — quietly, carefully, and at your own pace.
        </p>
        <div style={{ width: 60, height: "0.5px", background: "var(--hairline)", opacity: 0.3, margin: "40px 0" }} />

        <LoginForm googleEnabled={googleEnabled} />

        <div style={{ fontSize: 12, lineHeight: "18px", letterSpacing: "var(--track-wide)", textTransform: "uppercase", opacity: 0.55, margin: "50px 0 20px" }}>
          Pilot demo access
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 20, width: "100%", maxWidth: 880 }}>
          {DEMO_PERSONAS.map((p) => (
            <form key={p.email} action={demoSignIn}>
              <input type="hidden" name="email" value={p.email} />
              <button
                type="submit"
                style={{
                  width: "100%", background: "var(--surface-card)", border: "0.5px solid color-mix(in srgb, var(--hairline) 18%, transparent)",
                  padding: 30, textAlign: "left", cursor: "pointer",
                }}
              >
                <div style={{ fontSize: 11, lineHeight: "18px", letterSpacing: "var(--track-wide)", textTransform: "uppercase", color: "var(--accent)" }}>{p.tag}</div>
                <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 24, lineHeight: "32px", marginTop: 15 }}>{p.name}</div>
                <div style={{ fontSize: 12, lineHeight: "18px", opacity: 0.6, marginTop: 4 }}>{p.role}</div>
                <div style={{ fontSize: 14, lineHeight: "22px", opacity: 0.65, marginTop: 15 }}>{p.note}</div>
              </button>
            </form>
          ))}
        </div>
        <div style={{ fontSize: 12, lineHeight: "18px", opacity: 0.5, marginTop: 60 }}>© MMXXVI Gaia Digital Agency</div>
      </div>
    </div>
  );
}
