import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";

export default async function RootPage() {
  const user = await getSessionUser();
  redirect(user ? (user.role === "HR" ? "/hr" : "/dashboard") : "/login");
}
