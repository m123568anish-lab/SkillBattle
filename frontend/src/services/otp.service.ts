import { authClient } from "@/lib/auth/client";

export async function verifyOTP(email: string, code: string) {
  const result = await authClient.emailOtp.verifyEmail({ email, otp: code });
  if (result.error) throw new Error(result.error.message || "Invalid or expired verification code.");
  return result.data;
}

export async function resendOTP(email: string) {
  const result = await authClient.emailOtp.sendVerificationOtp({
    email,
    type: "email-verification",
  });
  if (result.error) throw new Error(result.error.message || "Failed to resend verification code.");
  return result.data;
}