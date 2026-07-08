"use client";

import { useActionState, useState } from "react";
import { saveAISettings, type SaveAISettingsState } from "@/app/actions/ai-actions";
import { Button } from "@/components/ui/Button";

const initialState: SaveAISettingsState = { error: null, saved: false };

export function SettingsForm({ currentProvider }: { currentProvider: string | null }) {
  const [state, formAction, pending] = useActionState(saveAISettings, initialState);
  const [provider, setProvider] = useState(currentProvider ?? "ANTHROPIC");

  return (
    <form action={formAction} style={{ maxWidth: 480, marginTop: 30 }}>
      <label style={{ display: "block", fontSize: 11, letterSpacing: "0.08em", textTransform: "uppercase", opacity: 0.65, marginBottom: 8 }}>Provider</label>
      <select
        name="provider"
        value={provider}
        onChange={(e) => setProvider(e.target.value)}
        style={{ width: "100%", padding: "10px 0", background: "transparent", border: "none", borderBottom: "0.5px solid var(--accent)", fontSize: 16, color: "var(--text-primary)", marginBottom: 20 }}
      >
        <option value="ANTHROPIC">Anthropic (Claude)</option>
        <option value="OPENAI">OpenAI</option>
        <option value="CUSTOM">Custom (OpenAI-compatible endpoint)</option>
      </select>

      <div className="luxury-field">
        <input className="luxury-field__input" id="apiKey" name="apiKey" type="password" placeholder="API key" />
        <label className="luxury-field__label" htmlFor="apiKey">API key {currentProvider ? "(leave blank to keep current)" : ""}</label>
      </div>

      <div className="luxury-field">
        <input className="luxury-field__input" id="model" name="model" type="text" placeholder="Model" />
        <label className="luxury-field__label" htmlFor="model">Model (optional — defaults to claude-sonnet-5 / gpt-5)</label>
      </div>

      {provider === "CUSTOM" && (
        <div className="luxury-field">
          <input className="luxury-field__input" id="baseUrl" name="baseUrl" type="text" placeholder="Base URL" />
          <label className="luxury-field__label" htmlFor="baseUrl">Base URL</label>
        </div>
      )}

      {state.error && <div style={{ fontSize: 12, color: "var(--accent)", opacity: 0.8, marginTop: 10 }}>{state.error}</div>}
      {state.saved && <div style={{ fontSize: 12, opacity: 0.7, marginTop: 10 }}>Saved.</div>}

      <Button type="submit" variant="solid" size="md" style={{ marginTop: 20 }} disabled={pending}>
        {pending ? "Saving…" : "Save"}
      </Button>
    </form>
  );
}
