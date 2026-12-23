"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "react-hot-toast";
import { Eye, EyeOff, Loader2, Sparkles, ArrowRight, Lock } from "lucide-react";

import { loginSchema, type LoginFormData } from "@/lib/validation";
import { useLogin } from "@/hooks/use-login";
import { LegacyAccountPasswordRequiredError } from "@/store/authStore";
import { getPostLoginPath } from "@/lib/auth-routing";
import SocialLogin from "./SocialLogin";
import AuthField from "./AuthField";

export default function NeonLoginForm() {
  const router = useRouter();
  const { loading, signIn } = useLogin();
  const [showPassword, setShowPassword] = useState(false);
  const [needsLegacyPassword, setNeedsLegacyPassword] = useState(false);
  const [legacyPassword, setLegacyPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [authError, setAuthError] = useState("");
  const { register, handleSubmit, setValue, formState: { errors, isSubmitting } } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  });

  useEffect(() => {
    const savedEmail = localStorage.getItem("qubira_remembered_email");
    if (savedEmail) {
      setRememberMe(true);
      setValue("email", savedEmail);
    }
  }, [setValue]);

  async function onSubmit(data: LoginFormData) {
    setAuthError("");
    try {
      const result = await signIn(data, needsLegacyPassword ? legacyPassword : undefined);
      const destination = getPostLoginPath(result.user);
      if (!destination) {
        setAuthError("Your account is signed in, but its role could not be verified.");
        return;
      }
      if (rememberMe) localStorage.setItem("qubira_remembered_email", data.email);
      else localStorage.removeItem("qubira_remembered_email");
      toast.success("Welcome back to Qubira.");
      router.replace(destination);
    } catch (error) {
      if (error instanceof LegacyAccountPasswordRequiredError) {
        setNeedsLegacyPassword(true);
        return;
      }
      setAuthError(error instanceof Error ? error.message : "Sign-in failed. Please check your credentials.");
    }
  }

  const isPending = loading || isSubmitting;

  return (
    <div className="w-full">
      <div className="mb-8">
        <div className="mb-2.5 inline-flex items-center gap-1.5 rounded-full border border-[var(--accent)]/25 bg-[var(--accent)]/[0.08] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--accent-strong)]">
          <Sparkles size={11} /> Welcome back
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-4xl">Welcome back.</h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">Your next achievement starts here.</p>
      </div>

      <SocialLogin mode="login" className="mb-6" />
      <div className="relative mb-6 flex items-center justify-center">
        <div className="w-full border-t border-[var(--border-default)]" />
        <span className="relative bg-[var(--surface-canvas)] px-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">or sign in with email</span>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <AuthField id="login-email" label="Email address" type="email" autoComplete="email" disabled={isPending} {...register("email")} placeholder="engineer@qubira.com" error={errors.email?.message} />
        <AuthField
          id="login-password"
          label="Password"
          type={showPassword ? "text" : "password"}
          autoComplete="current-password"
          disabled={isPending}
          {...register("password")}
          placeholder="Enter your password"
          error={errors.password?.message}
          trailing={
            <button type="button" onClick={() => setShowPassword((prev) => !prev)} aria-label={showPassword ? "Hide password" : "Show password"} className="grid h-10 w-10 place-items-center rounded-xl text-[var(--text-muted)] transition hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]">
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          }
        />

        <div className="flex items-center justify-between pt-1">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
            <input type="checkbox" checked={rememberMe} onChange={(event) => setRememberMe(event.target.checked)} className="h-4 w-4 rounded border-[var(--border-default)] bg-[var(--surface-elevated)] accent-[var(--accent)]" />
            Remember me
          </label>
          <Link href="/forgot-password" className="text-xs font-medium text-[var(--text-secondary)] transition hover:text-[var(--accent-strong)] hover:underline">Forgot password?</Link>
        </div>

        {authError && <div role="alert" className="rounded-[14px] border border-[var(--status-danger)]/25 bg-[var(--status-danger)]/[0.07] px-4 py-3 text-xs font-medium leading-5 text-[var(--status-danger)]">{authError}</div>}

        {needsLegacyPassword && (
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4">
            <label htmlFor="legacy-password" className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300"><Lock size={13} /> Previous Qubira password</label>
            <p className="mt-1 text-xs text-amber-200/80">Enter your previous password once to reconcile your historical account data.</p>
            <input id="legacy-password" type="password" autoComplete="current-password" value={legacyPassword} onChange={(event) => setLegacyPassword(event.target.value)} placeholder="Previous account password" className="mt-3 h-12 w-full rounded-xl border border-amber-500/40 bg-black/40 px-3.5 text-sm text-white placeholder:text-amber-200/40 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/20" />
          </div>
        )}

        <div className="pt-2">
          <button type="submit" disabled={isPending} className="group relative flex h-14 w-full items-center justify-center gap-2 rounded-[14px] bg-[var(--accent)] px-6 text-sm font-bold text-[#090B10] transition-all duration-150 hover:brightness-105 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[#090B10] disabled:cursor-not-allowed disabled:opacity-50">
            {isPending ? <><Loader2 className="h-4 w-4 animate-spin" /><span>Signing in...</span></> : <><span>Sign in</span><ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" /></>}
          </button>
        </div>
      </form>

      <div className="mt-7 text-center text-sm text-[var(--text-secondary)]">
        New to Qubira? <Link href="/register" className="font-bold text-[var(--accent-strong)] transition hover:underline">Create account</Link>
      </div>
    </div>
  );
}
