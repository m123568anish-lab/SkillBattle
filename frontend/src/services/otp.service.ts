import { authClient } from "@/lib/auth/client";
import { api } from "@/lib/api";

export async function verifyOTP(code: string) {
  const session = await authClient.getSession();
  if (session.error) throw new Error("Please sign in again.");
  const email = session.data?.user.email;
  if (email) {
    const result = await authClient.emailOtp.verifyEmail({ email, otp: code });
    if (result.error) throw new Error(result.error.message || "Email verification failed.");
    return result.data;
  }

  const response = await api.post("/auth/verify-email", {
    code,
  });

  return response.data;
}

export async function resendOTP() {
  const session = await authClient.getSession();
  if (session.error) throw new Error("Please sign in again.");
  const email = session.data?.user.email;
  if (email) {
    const result = await authClient.emailOtp.sendVerificationOtp({ email, type: "email-verification" });
    if (result.error) throw new Error(result.error.message || "Email verification failed.");
    return result.data;
  }

  const response = await api.post("/auth/resend-otp");

  return response.data;
}