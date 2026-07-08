import { cache } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// Data Access Layer — every page and server action should call one of these
// rather than trusting src/proxy.ts alone. Proxy only keeps signed-out
// visitors off the app shell; these are the real, per-request authorization
// checks, run as close to the data as possible.

export const getSessionUser = cache(async () => {
  const session = await auth();
  return session?.user ?? null;
});

export async function requireUser() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireHR() {
  const user = await requireUser();
  if (user.role !== "HR") redirect("/dashboard");
  return user;
}

export async function requireStaff() {
  const user = await requireUser();
  if (user.role === "HR") redirect("/hr");
  return user;
}

export const getCurrentDbUser = cache(async () => {
  const sessionUser = await getSessionUser();
  if (!sessionUser) return null;
  return prisma.user.findUnique({ where: { id: sessionUser.id } });
});
