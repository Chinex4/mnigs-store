import { cookies } from "next/headers";
import { SESSION_COOKIE, SESSION_DAYS, checkAccessCode, createSessionToken } from "@/lib/auth";
import { jsonError } from "@/lib/server";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { name?: unknown; code?: unknown } | null;
  const name = typeof body?.name === "string" ? body.name.trim().slice(0, 60) : "";
  const code = typeof body?.code === "string" ? body.code.trim() : "";
  if (!name) return jsonError("Please enter your name.");
  if (!code || !checkAccessCode(code)) return jsonError("Wrong access code.", 401);

  const store = await cookies();
  store.set(SESSION_COOKIE, await createSessionToken(name), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 86400,
  });
  return Response.json({ ok: true, name });
}
