import assert from "node:assert/strict";
import { createRequire } from "node:module";
import Module from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import typescript from "typescript";

const routingPath = fileURLToPath(new URL("../src/lib/auth-routing.ts", import.meta.url));
const routingRequire = createRequire(routingPath);
const source = await import("node:fs/promises").then((fs) => fs.readFile(routingPath, "utf8"));
const compiled = typescript.transpileModule(source, {
  compilerOptions: {
    module: typescript.ModuleKind.CommonJS,
    target: typescript.ScriptTarget.ES2020,
    esModuleInterop: true,
  },
}).outputText;
const routingModule = new Module(routingPath);
routingModule.filename = routingPath;
routingModule.paths = Module._nodeModulePaths(path.dirname(routingPath));
routingModule.require = (specifier) =>
  specifier === "@/types/auth" ? {} : routingRequire(specifier);
routingModule._compile(compiled, routingPath);
const { getDashboardPath, getPostLoginPath } = routingModule.exports;

test("dashboard navigation uses only the backend-resolved account role", () => {
  assert.equal(getDashboardPath({ resolved_role: "student" }), "/dashboard");
  assert.equal(getDashboardPath({ resolved_role: "college" }), "/college/dashboard");
  assert.equal(getDashboardPath({ resolved_role: "company" }), "/company/dashboard");
  assert.equal(getDashboardPath({ resolved_role: "admin" }), "/admin");
});

test("missing and invalid resolved roles never default to student access", () => {
  assert.equal(getDashboardPath({ role: "student" }), null);
  assert.equal(getDashboardPath({ role: "company_admin", account_type: "COMPANY" }), null);
  assert.equal(getPostLoginPath({ role: "student" }), null);
});

test("post-login routing preserves organization setup and student onboarding", () => {
  assert.equal(
    getPostLoginPath({ resolved_role: "company", status: "PENDING_VERIFICATION" }),
    "/organization-setup",
  );
  assert.equal(
    getPostLoginPath({ resolved_role: "student", onboarding_completed: false }),
    "/onboarding",
  );
  assert.equal(
    getPostLoginPath({ resolved_role: "admin", onboarding_completed: false }),
    "/admin",
  );
});

test("public informational routes are excluded from authentication middleware", async () => {
  const proxyPath = fileURLToPath(new URL("../src/proxy.ts", import.meta.url));
  const proxySource = await import("node:fs/promises").then((fs) => fs.readFile(proxyPath, "utf8"));
  for (const route of ["/about", "/support", "/faq", "/privacy", "/terms", "/robots.txt", "/sitemap.xml", "/llms.txt", "/opengraph-image"]) {
    assert.match(proxySource, new RegExp(`"${route.replace(".", "\\.")}"`));
  }
});


test("email verification is optional for students and remains required for other roles", () => {
  for (const [role, next] of [
    ["student", "/onboarding"],
    ["college", "/organization-setup"],
    ["company", "/organization-setup"],
    ["admin", "/admin"],
  ]) {
    const user = { resolved_role: role, onboarding_completed: false, status: "PENDING_VERIFICATION" };
    assert.equal(
      getPostLoginPath({ ...user, is_verified: false }),
      role === "student" ? next : "/verify-email",
    );
    assert.equal(getPostLoginPath({ ...user, is_verified: true }), next);
  }
  assert.equal(getPostLoginPath({ role: "student", is_verified: false }), null);
  assert.equal(
    getPostLoginPath({ resolved_role: "student", is_verified: false, onboarding_completed: true }),
    "/dashboard",
  );
});
