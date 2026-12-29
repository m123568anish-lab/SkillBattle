import AuthLayout from "@/components/auth/AuthLayout";
import VerifyEmailCard from "@/components/auth/VerifyEmailCard";

export default function VerifyEmailPage() {
  return (
    <AuthLayout
      eyebrow="Optional account setting"
      title="Email verification."
      description="You can use Qubira without verifying your email. Verify it here whenever you choose."
    >
      <VerifyEmailCard />
    </AuthLayout>
  );
}
