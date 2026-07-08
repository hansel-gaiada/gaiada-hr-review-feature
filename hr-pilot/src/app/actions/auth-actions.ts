"use server";

import { signIn, signOut } from "@/lib/auth";
import { AuthError } from "next-auth";

export async function signOutAction() {
  await signOut({ redirectTo: "/login" });
}

export type SignInState = { error: string | null };

export async function signInWithCredentials(_prev: SignInState, formData: FormData): Promise<SignInState> {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  try {
    await signIn("credentials", { email, password, redirectTo: "/dashboard" });
    return { error: null };
  } catch (err) {
    if (err instanceof AuthError) {
      return { error: "That email and password combination doesn't match our records." };
    }
    // NEXT_REDIRECT is thrown by signIn on success — let it propagate.
    throw err;
  }
}

export async function signInWithGoogle() {
  await signIn("google", { redirectTo: "/dashboard" });
}

/** Pilot convenience only — signs in with the real seeded demo credentials. */
export async function demoSignIn(formData: FormData) {
  const { DEMO_PASSWORD } = await import("@/lib/demo-personas");
  const email = String(formData.get("email") ?? "");
  await signIn("credentials", { email, password: DEMO_PASSWORD, redirectTo: "/dashboard" });
}
