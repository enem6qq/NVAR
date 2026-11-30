import "server-only";
import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySession } from "./session";

export async function currentUser() {
  return verifySession((await cookies()).get(SESSION_COOKIE)?.value);
}

export async function requireUser() {
  const u = await currentUser();
  if (!u) throw new Error("Nicht angemeldet");
  return u;
}
