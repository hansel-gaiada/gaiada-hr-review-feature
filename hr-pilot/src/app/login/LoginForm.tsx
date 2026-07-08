"use client";

import { useActionState } from "react";
import { signInWithCredentials, signInWithGoogle, type SignInState } from "@/app/actions/auth-actions";
import { Button } from "@/components/ui/Button";

const initialState: SignInState = { error: null };

export function LoginForm({ googleEnabled }: { googleEnabled: boolean }) {
  const [state, formAction, pending] = useActionState(signInWithCredentials, initialState);

  return (
    <div style={{ width: "100%", maxWidth: 380, display: "flex", flexDirection: "column", alignItems: "center" }}>
      <form action={formAction} style={{ width: "100%", display: "flex", flexDirection: "column", alignItems: "center" }}>
        <div className="luxury-field" style={{ width: "100%" }}>
          <input className="luxury-field__input" id="pilot-email" name="email" type="email" placeholder="Work email" required />
          <label className="luxury-field__label" htmlFor="pilot-email">Work email</label>
        </div>
        <div className="luxury-field" style={{ width: "100%" }}>
          <input className="luxury-field__input" id="pilot-password" name="password" type="password" placeholder="Password" required />
          <label className="luxury-field__label" htmlFor="pilot-password">Password</label>
        </div>
        {state.error && (
          <div style={{ fontSize: 12, lineHeight: "18px", color: "var(--accent)", opacity: 0.8, marginTop: 10, textAlign: "center" }}>
            {state.error}
          </div>
        )}
        <Button type="submit" variant="solid" size="md" style={{ marginTop: 20, width: "100%" }} disabled={pending}>
          {pending ? "Signing in…" : "Sign in"}
        </Button>
      </form>
      {googleEnabled && (
        <form action={signInWithGoogle} style={{ width: "100%", marginTop: 15 }}>
          <Button type="submit" variant="ghost" size="md" style={{ width: "100%" }}>
            Continue with Google
          </Button>
        </form>
      )}
    </div>
  );
}
