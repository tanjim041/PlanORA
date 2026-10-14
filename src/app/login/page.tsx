import { Suspense } from "react";
import { GoogleAuthModal } from "@/components/auth/google-auth-modal";

export const metadata = {
  title: "Sign In — Planora",
  description: "Sign in to Planora with Google or explore the local demo workspace.",
};

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FBFBF9] dark:bg-[#111412]" />}>
      <GoogleAuthModal />
    </Suspense>
  );
}
