import Link from "next/link";
import { requireHR } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { SettingsForm } from "./SettingsForm";

export default async function HRSettingsPage() {
  await requireHR();
  const setting = await prisma.systemSetting.findUnique({ where: { id: "singleton" } });
  const envConfigured = !!(
    process.env.ANTHROPIC_API_KEY ||
    process.env.OPENAI_API_KEY ||
    process.env.DEEPSEEK_API_KEY ||
    (process.env.AI_PROVIDER?.toLowerCase() === "local" && process.env.AI_BASE_URL)
  );

  return (
    <div style={{ animation: "fadeUp 520ms var(--ease-luxury) both" }}>
      <Link href="/hr" style={{ fontSize: 11, letterSpacing: "var(--track-wide)", textTransform: "uppercase", opacity: 0.55 }}>← The review room</Link>
      <h1 style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: "clamp(28px,4vw,36px)", lineHeight: 1.3, margin: "20px 0 10px" }}>AI analysis settings</h1>
      <p style={{ fontSize: 16, lineHeight: "25px", opacity: 0.65, maxWidth: 560, margin: 0 }}>
        Choose which model generates the draft narrative + recommendation on each employee report&rsquo;s AI analysis tab. This setting overrides the environment variables.
      </p>
      <div style={{ fontSize: 12, lineHeight: "18px", opacity: 0.55, marginTop: 20 }}>
        {setting?.aiProvider
          ? `Currently configured: ${setting.aiProvider} (${setting.aiModel || "default model"}).`
          : envConfigured
          ? "Using environment variables (no override saved here yet)."
          : "Not configured yet — the AI analysis tab will show a 'not configured' state until a key is added."}
      </div>
      <SettingsForm
        currentProvider={setting?.aiProvider ?? null}
        currentModel={setting?.aiModel ?? null}
        currentBaseUrl={setting?.aiBaseUrl ?? null}
        hasStoredKey={!!setting?.aiApiKeyEncrypted}
      />
    </div>
  );
}
