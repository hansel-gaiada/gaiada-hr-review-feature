import type { SystemRole } from "@/generated/prisma/enums";
import "next-auth";
import "next-auth/jwt";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: SystemRole;
      firstName: string;
      isManager: boolean;
    } & DefaultSessionUser;
  }
}

// Re-declared here (rather than imported) to avoid pulling in the whole
// next-auth default type surface just for this shape.
interface DefaultSessionUser {
  name?: string | null;
  email?: string | null;
  image?: string | null;
}

declare module "next-auth/jwt" {
  interface JWT {
    uid: string;
    role: SystemRole;
    firstName: string;
    isManager: boolean;
  }
}
