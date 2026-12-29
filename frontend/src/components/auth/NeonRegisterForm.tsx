"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "react-hot-toast";
import { Eye, EyeOff, Loader2, Sparkles, ArrowRight, GraduationCap, Building2, BriefcaseBusiness } from "lucide-react";

import PasswordStrength from "./PasswordStrength";
import SocialLogin from "./SocialLogin";
import AuthField from "./AuthField";
import { registerSchema, type RegisterFormData } from "@/lib/validation";
import { useRegister } from "@/hooks/use-register";
import type { RegistrationAccountType } from "@/services/auth.service";

export default function NeonRegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedAccountType = searchParams.get("account_type");
  const normalizedAccountType = requestedAccountType?.toUpperCase();
  const accountType: RegistrationAccountType | null = normalizedAccountType === "STUDENT"
    ? "STUDENT"
    : normalizedAccountType === "COLLEGE"
      ? "COLLEGE"
      : normalizedAccountType === "COMPANY"
        ? "COMPANY"
        : requestedAccountType === null
          ? "STUDENT"
          : null;
  const { loading, signUp } = useRegister();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
  });

  const password = useWatch({ control, name: "password" }) ?? "";
  const confirmPassword = useWatch({ control, name: "confirmPassword" }) ?? "";
  const [registrationError, setRegistrationError] = useState("");
  const isPending = loading || isSubmitting;

  async function onSubmit(data: RegisterFormData) {
    if (!accountType) return;
    setRegistrationError("");
    try {
      await signUp(data, accountType);
      toast.success("Account created successfully. Welcome to Qubira!");
      router.replace(accountType === "STUDENT" ? "/dashboard" : "/login");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create your account.";
      setRegistrationError(message);
      toast.error(message);
    }
  }

  return (
    <div className="w-full">
      {/* Intro Header */}
      <div className="mb-7">
        <div className="mb-2.5 inline-flex items-center gap-1.5 rounded-full border border-[var(--accent,#8B7CFF)]/25 bg-[var(--accent,#8B7CFF)]/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--accent-strong,#8B7CFF)]">
          <Sparkles size={11} />
          Create Identity
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight text-[var(--text-primary,#F5F5F5)] sm:text-4xl">
          Create your account.
        </h1>
        <p className="mt-2 text-sm text-[var(--text-secondary,#999999)]">
          Join the technical learning and real-time battle platform.
        </p>
      </div>

      {/* Social Registration */}
      <SocialLogin mode="register" accountType={accountType} className="mb-6" />
      {accountType ? (
        <div className="mb-5">
          <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--text-muted)]">
            Account type: <span className="text-[var(--text-primary)]">{accountType}</span>
          </p>
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Account type">
            {([
              ["STUDENT", "Student", GraduationCap],
              ["COLLEGE", "College", Building2],
              ["COMPANY", "Company", BriefcaseBusiness],
            ] as const).map(([type, label, Icon]) => (
              <button
                key={type}
                type="button"
                role="radio"
                aria-checked={accountType === type}
                onClick={() => router.replace(type === "STUDENT" ? "/register" : `/register?account_type=${type}`)}
                className={`flex min-h-14 items-center justify-center gap-2 rounded-[12px] border px-2 text-xs font-bold transition ${
                  accountType === type
                    ? "border-[var(--accent)]/55 bg-[var(--accent)]/[0.10] text-[var(--text-primary)]"
                    : "border-[var(--border-default)] bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:border-[var(--accent)]/35"
                }`}
              >
                <Icon size={15} />
                {label}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <p role="alert" className="mb-5 text-sm text-rose-400">
          This account type is not supported. Choose Student, College, or Company to continue.
        </p>
      )}

      {/* Divider */}
      <div className="relative mb-6 flex items-center justify-center">
        <div className="w-full border-t border-[var(--border-default,#202022)]" />
        <span className="relative bg-[var(--surface-canvas,#050505)] px-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted,#777777)]">
          or register with email
        </span>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {/* Full Name */}
        <AuthField
          id="register-name"
          label="Full name"
          autoComplete="name"
          disabled={isPending || !accountType}
          {...register("name")}
          placeholder="Ada Lovelace"
          error={errors.name?.message}
        />

        {/* Email Address */}
        <AuthField
          id="register-email"
          label="Email address"
          type="email"
          autoComplete="email"
          disabled={isPending || !accountType}
          {...register("email")}
          placeholder="engineer@qubira.com"
          error={errors.email?.message}
        />

        {/* Password */}
        <div>
          <AuthField
            id="register-password"
            label="Password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            disabled={isPending || !accountType}
            {...register("password")}
            placeholder="Minimum 8 characters"
            error={errors.password?.message}
            trailing={
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="grid h-10 w-10 place-items-center rounded-xl text-[var(--text-muted)] transition hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            }
          />
          <PasswordStrength password={password} />
        </div>

        {/* Confirm Password */}
        <AuthField
          id="register-confirm-password"
          label="Confirm password"
          type={showConfirmPassword ? "text" : "password"}
          autoComplete="new-password"
          disabled={isPending || !accountType}
          {...register("confirmPassword")}
          placeholder="Re-enter your password"
          error={errors.confirmPassword?.message || (
            confirmPassword && password !== confirmPassword ? "Passwords do not match." : undefined
          )}
          trailing={
            <button
              type="button"
              onClick={() => setShowConfirmPassword((prev) => !prev)}
              aria-label={showConfirmPassword ? "Hide password" : "Show password"}
              className="grid h-10 w-10 place-items-center rounded-xl text-[var(--text-muted)] transition hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          }
        />

        {/* Terms and Conditions Checkbox */}
        <div className="pt-1">
          <label className="flex items-start gap-3 text-xs text-[var(--text-secondary,#999999)]">
            <input
              type="checkbox"
              disabled={isPending || !accountType}
              {...register("acceptTerms")}
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-[var(--border-default,#292929)] bg-[var(--surface-input,#141414)] accent-[var(--accent,#8B7CFF)] focus:ring-[var(--accent,#8B7CFF)]"
            />
            <span>
              I agree to the{" "}
              <Link href="/terms" className="text-[var(--accent-strong,#8B7CFF)] transition hover:underline">
                Terms &amp; Conditions
              </Link>{" "}
              and{" "}
              <Link href="/privacy" className="text-[var(--accent-strong,#8B7CFF)] transition hover:underline">
                Privacy Policy
              </Link>
              .
            </span>
          </label>
          {errors.acceptTerms && (
            <p role="alert" className="mt-1.5 text-xs font-medium text-rose-400">
              {errors.acceptTerms.message}
            </p>
          )}
        </div>

        {registrationError && (
          <div role="alert" className="rounded-[14px] border border-[var(--status-danger)]/25 bg-[var(--status-danger)]/[0.07] px-4 py-3 text-xs font-medium leading-5 text-[var(--status-danger)]">
            {registrationError}
          </div>
        )}

        {/* Submit Button */}
        <div className="pt-2">
          <button
            type="submit"
            disabled={isPending || !accountType}
            className="group relative flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--accent,#8B7CFF)] px-6 text-sm font-bold text-black transition-all duration-150 hover:brightness-105 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent,#8B7CFF)] focus-visible:ring-offset-2 focus-visible:ring-offset-black disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin text-black" />
                <span>Creating account...</span>
              </>
            ) : (
              <>
                <span>Create Qubira account</span>
                <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
              </>
            )}
          </button>
        </div>
      </form>

      {/* Switch to Sign In */}
      <div className="mt-7 text-center text-sm text-[var(--text-secondary,#999999)]">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-bold text-[var(--accent-strong,#8B7CFF)] transition hover:underline"
        >
          Sign in
        </Link>
      </div>
    </div>
  );
}
