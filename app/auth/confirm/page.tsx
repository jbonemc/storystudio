"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { useState, Suspense } from "react";
import { Loader2, LogIn } from "lucide-react";
import { AuthShell, AUTH_ERROR, AUTH_LINK, AUTH_TEXT, AUTH_TITLE } from "@/components/portal/AuthShell";
import { PrimaryButton } from "@/components/tool/kit";
import { createClient } from "@/lib/supabase/client";

function ConfirmInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") || "magiclink";
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const supabase = createClient();

  if (!tokenHash) {
    return (
      <div className="space-y-3">
        <h2 className={AUTH_TITLE}>This link has expired</h2>
        <p className="text-base text-navy leading-relaxed">This link is invalid or has expired. Please request a new login link.</p>
        <a href="/login" className={AUTH_LINK}>
          Back to login
        </a>
      </div>
    );
  }

  async function handleConfirm() {
    setLoading(true);
    setError("");

    try {
      const { error: verifyError } = await supabase.auth.verifyOtp({
        token_hash: tokenHash!,
        type: type as "magiclink" | "email",
      });

      if (verifyError) {
        setError(verifyError.message);
        setLoading(false);
        return;
      }

      router.push("/");
    } catch {
      setError("Something went wrong. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className={AUTH_TITLE}>Confirm sign in</h2>
        <p className={AUTH_TEXT}>Click the button below to complete your login to Story Studio.</p>
      </div>
      {error && <p className={AUTH_ERROR}>{error}</p>}
      <PrimaryButton onClick={handleConfirm} busy={loading} className="w-full">
        <LogIn className="w-4 h-4" /> Sign in to Story Studio
      </PrimaryButton>
    </div>
  );
}

export default function ConfirmPage() {
  return (
    <AuthShell>
      <Suspense
        fallback={
          <p className="inline-flex items-center gap-2 text-base text-navy">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading...
          </p>
        }
      >
        <ConfirmInner />
      </Suspense>
    </AuthShell>
  );
}
