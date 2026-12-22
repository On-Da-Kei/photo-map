import { cookies } from "next/headers";
import { readSessionToken, SESSION_COOKIE, type Session } from "./session";

/** Route Handler / Server Component 用。ログインしていなければ null */
export async function getSession(): Promise<Session | null> {
  return readSessionToken((await cookies()).get(SESSION_COOKIE)?.value);
}
