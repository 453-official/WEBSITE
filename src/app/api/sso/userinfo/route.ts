import { NextResponse } from "next/server";

const CORS: Record<string,string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

import { verifySsoToken } from "@/lib/sso";

/** Portal SSO — profil pengguna dari access token (Bearer). */
export async function GET(req: Request) {
  const auth = req.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) return NextResponse.json({ error: "Access token wajib disertakan." }, { status: 401, headers: CORS });
  const claims = verifySsoToken<{ sub?: string; email?: string | null; name?: string | null; role?: string | null; categories?: string[]; primary?: string | null; iss?: string; aud?: string; purpose?: string }>(token);
  if (!claims || claims.purpose !== "sso-access" || !claims.sub) {
    return NextResponse.json({ error: "Access token tidak valid atau kedaluwarsa." }, { status: 401, headers: CORS });
  }
  return NextResponse.json({
    sub: claims.sub,
    id: claims.sub,
    email: claims.email ?? null,
    name: claims.name ?? null,
    role: claims.role ?? null,
    categories: claims.categories ?? [],
    primary: claims.primary ?? null,
    iss: claims.iss ?? null,
    aud: claims.aud ?? null,
  }, { headers: CORS });
}
