"use client";

import { useActionState, useMemo, useState } from "react";
import { saveAISettings, type SaveAISettingsState } from "@/app/actions/ai-actions";
import { Button } from "@/components/ui/Button";

const initialState: SaveAISettingsState = { error: null, saved: false };

// Mirror of PROVIDER_META in src/lib/ai/config.ts, trimmed to what the form
// needs. Kept in the client bundle so field visibility/placeholders react
// instantly to the dropdown without a round trip.
const PROVIDERS: Record<
  string,
  { label: string; defaultModel: string; defaultBaseUrl?: string; showBaseUrl: boolean; keyOptional: boolean; hint: string }
> = {
  ANTHROPIC: { label: "Anthropic (Claude)", defaultModel: "claude-sonnet-5", showBaseUrl: false, keyOptional: false, hint: "Uses the Anthropic API. Needs an Anthropic API key (console.anthropic.com)." },
  OPENAI: { label: "OpenAI", defaultModel: "gpt-5", showBaseUrl: false, keyOptional: false, hint: "Uses the OpenAI API." },
  DEEPSEEK: { label: "DeepSeek", defaultModel: "deepseek-chat", defaultBaseUrl: "https://api.deepseek.com", showBaseUrl: true, keyOptional: false, hint: "Cheap hosted model via DeepSeek's OpenAI-compatible API. Base URL is prefilled; just add your key." },
  LOCAL: { label: "Local (Ollama / LM Studio / vLLM)", defaultModel: "", defaultBaseUrl: "http://localhost:11434/v1", showBaseUrl: true, keyOptional: true, hint: "Point at a local OpenAI-compatible server (e.g. Ollama at :11434/v1, LM Studio at :1234/v1) running Hermes or another open model. API key is usually not needed." },
  CUSTOM: { label: "Custom (OpenAI-compatible)", defaultModel: "", showBaseUrl: true, keyOptional: false, hint: "Any OpenAI-compatible host — Together, Groq, OpenRouter, a self-hosted gateway, etc." },
};

export function SettingsForm({
  currentProvider,
  currentModel,
  currentBaseUrl,
  hasStoredKey,
}: {
  currentProvider: string | null;
  currentModel: string | null;
  currentBaseUrl: string | null;
  hasStoredKey: boolean;
}) {
  const [state, formAction, pending] = useActionState(saveAISettings, initialState);
  const [provider, setProvider] = useState(currentProvider ?? "ANTHROPIC");
  const meta = PROVIDERS[provider];
  const sameProvider = provider === currentProvider;

  const modelPlaceholder = useMemo(
    () => (meta.defaultModel ? `Model (optional — defaults to ${meta.defaultModel})` : "Model (required for this provider)"),
    [meta]
  );

  return (
    <form action={formAction} style={{ maxWidth: 520, marginTop: 30 }}>
      <label style={{ display: "block", fontSize: 11, letterSpacing: "0.08em", textTransform: "uppercase", opacity: 0.65, marginBottom: 8 }}>Provider</label>
      <select
        name="provider"
        value={provider}
        onChange={(e) => setProvider(e.target.value)}
        style={{ width: "100%", padding: "10px 0", background: "transparent", border: "none", borderBottom: "0.5px solid var(--accent)", fontSize: 16, color: "var(--text-primary)", marginBottom: 10 }}
      >
        {Object.entries(PROVIDERS).map(([key, m]) => (
          <option key={key} value={key}>{m.label}</option>
        ))}
      </select>
      <div style={{ fontSize: 12, lineHeight: "18px", opacity: 0.55, marginBottom: 10 }}>{meta.hint}</div>

      {meta.showBaseUrl && (
        <div className="luxury-field">
          <input
            className="luxury-field__input"
            id="baseUrl"
            name="baseUrl"
            type="text"
            placeholder="Base URL"
            defaultValue={sameProvider ? currentBaseUrl ?? meta.defaultBaseUrl ?? "" : meta.defaultBaseUrl ?? ""}
          />
          <label className="luxury-field__label" htmlFor="baseUrl">Base URL{meta.defaultBaseUrl ? ` (default ${meta.defaultBaseUrl})` : ""}</label>
        </div>
      )}

      <div className="luxury-field">
        <input className="luxury-field__input" id="apiKey" name="apiKey" type="password" placeholder="API key" autoComplete="off" />
        <label className="luxury-field__label" htmlFor="apiKey">
          API key
          {meta.keyOptional ? " (optional for local servers)" : sameProvider && hasStoredKey ? " (leave blank to keep current)" : ""}
        </label>
      </div>

      <div className="luxury-field">
        <input
          className="luxury-field__input"
          id="model"
          name="model"
          type="text"
          placeholder="Model"
          defaultValue={sameProvider ? currentModel ?? "" : ""}
        />
        <label className="luxury-field__label" htmlFor="model">{modelPlaceholder}</label>
      </div>

      {state.error && <div style={{ fontSize: 12, color: "var(--accent)", opacity: 0.8, marginTop: 10 }}>{state.error}</div>}
      {state.saved && <div style={{ fontSize: 12, opacity: 0.7, marginTop: 10 }}>Saved. New analyses will use {PROVIDERS[provider].label}.</div>}

      <Button type="submit" variant="solid" size="md" style={{ marginTop: 20 }} disabled={pending}>
        {pending ? "Saving…" : "Save"}
      </Button>
    </form>
  );
}
