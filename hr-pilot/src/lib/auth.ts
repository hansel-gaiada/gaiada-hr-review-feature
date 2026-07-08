import NextAuth from "next-auth";
import type { Provider } from "next-auth/providers";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

const providers: Provider[] = [
  Credentials({
    name: "Work email",
    credentials: {
      email: { label: "Work email", type: "email" },
      password: { label: "Password", type: "password" },
    },
    async authorize(credentials) {
      const email = typeof credentials?.email === "string" ? credentials.email.toLowerCase().trim() : "";
      const password = typeof credentials?.password === "string" ? credentials.password : "";
      if (!email || !password) return null;

      const user = await prisma.user.findUnique({ where: { email } });
      if (!user?.passwordHash) return null;

      const valid = await bcrypt.compare(password, user.passwordHash);
      if (!valid) return null;

      return { id: user.id, email: user.email, name: user.name, image: user.image };
    },
  }),
];

if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  providers.push(
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      // Internal tool: an employee's company Google account is treated as the
      // same identity as their HR-provisioned email record, so linking an
      // existing (password-based or unauthenticated) User row by email is
      // intentional here — this is not a public sign-up surface.
      allowDangerousEmailAccountLinking: true,
    })
  );
}

export const { handlers, signIn, signOut, auth } = NextAuth({
  adapter: PrismaAdapter(prisma),
  session: { strategy: "jwt" },
  // Self-hosted behind our own domain / reverse proxy. Auth.js requires this
  // in production (dev implies it); AUTH_URL/NEXTAUTH_URL sets the canonical host.
  trustHost: true,
  pages: { signIn: "/login", error: "/login" },
  providers,
  callbacks: {
    async signIn({ user, account }) {
      if (account?.provider === "google") {
        // Access is provisioned by HR, not by signing in — a Google account
        // with no matching employee record is refused, regardless of whether
        // it's a legitimate Google account.
        const existing = await prisma.user.findUnique({ where: { email: user.email ?? "" } });
        if (!existing) return false;
      }
      return true;
    },
    async jwt({ token, user }) {
      if (user?.id) {
        const dbUser = await prisma.user.findUnique({
          where: { id: user.id },
          include: { _count: { select: { reports: true } } },
        });
        if (dbUser) {
          token.uid = dbUser.id;
          token.role = dbUser.systemRole;
          token.firstName = dbUser.firstName;
          token.isManager = dbUser._count.reports > 0;
        }
      }
      return token;
    },
    async session({ session, token }) {
      session.user.id = token.uid;
      session.user.role = token.role;
      session.user.firstName = token.firstName;
      session.user.isManager = token.isManager;
      return session;
    },
  },
});
