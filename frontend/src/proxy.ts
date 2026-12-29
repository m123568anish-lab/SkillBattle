import type { NextRequest } from "next/server";
import { getAuth } from "@/lib/auth/server";

export default function proxy(request: NextRequest) {
  return getAuth().middleware({
    loginUrl: "/login",
    publicRoutes: [
      "/",
      "/login",
      // The admin page is a client shell. Its data and every mutation remain
      // protected by FastAPI's bearer-token RBAC, including legacy JWT admins.
      "/admin",
      "/register",
      "/sign-in",
      "/sign-up",
      "/forgot-password",
      "/verify-email",
      "/reset-password",
      "/about",
      "/placement-preparation",
      "/faq",
      "/privacy",
      "/support",
      "/terms",
      "/icon.svg",
      "/favicon.svg",
      "/brand",
      "/qubira-python/312-v1.bin",
      "/qubira-python/LICENSE.txt",
      "/qubira-python/NOTICE.txt",
      "/release.json",
      "/manifest.webmanifest",
      "/llms.txt",
      "/opengraph-image",
      "/public-metrics.html",
      "/robots.txt",
      "/sitemap.xml",
      // These routes are authorized by the FastAPI API using Neon bearer tokens.
      "/api/v1",
      "/api/battle",
      "/api/health",
    ],
  })(request);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|qubira-editor/|favicon.ico).*)"],
};
