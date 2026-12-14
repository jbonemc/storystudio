"use client";

import { useState, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Loader2 } from "lucide-react";
import { AuthShell, AUTH_ERROR, AUTH_LINK, AUTH_TEXT, AUTH_TITLE } from "@/components/portal/AuthShell";
import { PrimaryButton } from "@/components/tool/kit";

type Step = "email" | "terms" | "code" | "denied";

export default function LoginPage() {
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState(["", "", "", "", "", "", "", ""]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const supabase = createClient();
  const router = useRouter();
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  async function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/check-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.toLowerCase().trim() }),
      });
      const data = await res.json();

      if (data.error) {
        setError("We couldn't check your email just now. Please try again.");
      } else if (data.allowed) {
        if (data.needsTerms) {
          setStep("terms");
        } else {
          await sendOtp();
        }
      } else {
        setStep("denied");
      }
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function sendOtp() {
    setLoading(true);
    setError("");

    try {
      const { error: authError } = await supabase.auth.signInWithOtp({
        email: email.toLowerCase().trim(),
      });

      if (authError) {
        setError(authError.message);
      } else {
        setCode(["", "", "", "", "", "", "", ""]);
        setStep("code");
        setTimeout(() => inputRefs.current[0]?.focus(), 100);
      }
    } catch {
      setError("Failed to send code. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  // The agreement is recorded after the emailed code is accepted (see
  // verifyCode), so it is tied to a verified email address.
  const acceptedTerms = useRef(false);

  async function handleAcceptTerms() {
    acceptedTerms.current = true;
    await sendOtp();
  }

  function handleCodeInput(index: number, value: string) {
    if (!/^\d*$/.test(value)) return;

    const newCode = [...code];

    if (value.length > 1) {
      // Handle paste
      const digits = value.replace(/\D/g, "").slice(0, 8).split("");
      digits.forEach((d, i) => {
        if (i + index < 8) newCode[i + index] = d;
      });
      setCode(newCode);
      const nextIndex = Math.min(index + digits.length, 7);
      inputRefs.current[nextIndex]?.focus();

      if (newCode.every((d) => d !== "")) {
        verifyCode(newCode.join(""));
      }
      return;
    }

    newCode[index] = value;
    setCode(newCode);

    if (value && index < 7) {
      inputRefs.current[index + 1]?.focus();
    }

    if (newCode.every((d) => d !== "")) {
      verifyCode(newCode.join(""));
    }
  }

  function handleCodeKeyDown(index: number, e: React.KeyboardEvent) {
    if (e.key === "Backspace" && !code[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  }

  async function verifyCode(token: string) {
    setLoading(true);
    setError("");

    try {
      const { error: verifyError } = await supabase.auth.verifyOtp({
        email: email.toLowerCase().trim(),
        token,
        type: "email",
      });

      if (verifyError) {
        setError("Invalid or expired code. Please try again.");
        setCode(["", "", "", "", "", "", "", ""]);
        inputRefs.current[0]?.focus();
        setLoading(false);
        return;
      }

      if (acceptedTerms.current) {
        // If this fails they are simply shown the agreement again next time.
        await fetch("/api/auth/accept-terms", { method: "POST" }).catch(() => {});
      }

      router.push("/");
    } catch {
      setError("Something went wrong. Please try again.");
      setLoading(false);
    }
  }

  return (
    <AuthShell>
      {step === "email" && (
        <form onSubmit={handleEmailSubmit} className="space-y-4">
          <div>
            <h2 className={AUTH_TITLE}>Sign in</h2>
            <p className={AUTH_TEXT}>Enter the email address registered for your course.</p>
          </div>
          <div>
            <label htmlFor="login-email" className="block text-sm font-semibold text-navy">
              Email address
            </label>
            <input
              id="login-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
              autoComplete="email"
              className="mt-1.5 w-full min-h-12 rounded border-2 border-navy/30 focus:border-navy bg-white px-3 text-base text-navy placeholder:text-muted-ink/70 focus-visible:outline-2 focus-visible:outline-navy"
            />
          </div>
          {error && <p className={AUTH_ERROR}>{error}</p>}
          <PrimaryButton type="submit" busy={loading} className="w-full">
            Continue <ArrowRight className="w-4 h-4" />
          </PrimaryButton>
        </form>
      )}

      {step === "terms" && (
        <div className="space-y-4">
          <div>
            <h2 className={AUTH_TITLE}>Fair use agreement</h2>
            <p className={AUTH_TEXT}>Please review and accept before continuing.</p>
          </div>
          <div className="rounded border-2 border-navy bg-ep2-light p-4 max-h-64 overflow-y-auto text-sm text-navy leading-relaxed space-y-3">
            <p>
              <strong>Access period:</strong> Your access is valid for 12 months from the date your
              email was registered. After this period, access may be extended at the discretion of
              the course organiser.
            </p>
            <p>
              <strong>Fair use:</strong> The AI tools are provided to support your ongoing
              communication development. Usage is expected to remain within reasonable levels:
              approximately 50 tool interactions per month. Automated or bulk usage is not permitted.
            </p>
            <p>
              <strong>Data:</strong> Text you enter into the tools is processed by Anthropic&apos;s
              Claude API to generate feedback. Your inputs are not stored beyond the active session
              and are not used to train AI models. The only personal data held is your email address
              for authentication.
            </p>
            <p>
              <strong>Your content:</strong> You retain full ownership of any content you create
              using the tools.
            </p>
            <p>
              <strong>Access removal:</strong> Access may be revoked if usage significantly exceeds
              fair use levels or if the tools are used for purposes unrelated to communication
              development.
            </p>
          </div>
          {error && <p className={AUTH_ERROR}>{error}</p>}
          <PrimaryButton onClick={handleAcceptTerms} busy={loading} className="w-full">
            I agree, continue <ArrowRight className="w-4 h-4" />
          </PrimaryButton>
        </div>
      )}

      {step === "code" && (
        <div className="space-y-4">
          <div>
            <h2 className={AUTH_TITLE}>Enter your code</h2>
            <p className={AUTH_TEXT}>
              We&apos;ve sent a code to <strong>{email}</strong>
            </p>
          </div>
          <div className="flex gap-1.5 sm:gap-2">
            {code.map((digit, i) => (
              <input
                key={i}
                ref={(el) => { inputRefs.current[i] = el; }}
                type="text"
                inputMode="numeric"
                autoComplete={i === 0 ? "one-time-code" : "off"}
                aria-label={`Digit ${i + 1} of 8`}
                maxLength={i === 0 ? 8 : 1}
                value={digit}
                onChange={(e) => handleCodeInput(i, e.target.value)}
                onKeyDown={(e) => handleCodeKeyDown(i, e)}
                className="w-full min-w-0 h-12 rounded border-2 border-navy/30 focus:border-navy bg-white text-center text-xl font-head font-extrabold text-navy focus-visible:outline-2 focus-visible:outline-navy"
              />
            ))}
          </div>
          {error && <p className={AUTH_ERROR}>{error}</p>}
          {loading && (
            <p className="inline-flex items-center gap-2 text-sm text-navy">
              <Loader2 className="w-4 h-4 animate-spin" /> Checking...
            </p>
          )}
          <p className="text-sm text-muted-ink">Check your spam folder if you don&apos;t see it within a minute.</p>
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                setStep("email");
                setError("");
              }}
              className={AUTH_LINK}
            >
              <ArrowLeft className="w-4 h-4" /> Back
            </button>
            <button type="button" onClick={() => sendOtp()} disabled={loading} className={`${AUTH_LINK} disabled:opacity-50`}>
              Resend code
            </button>
          </div>
        </div>
      )}

      {step === "denied" && (
        <div className="space-y-3">
          <h2 className={AUTH_TITLE}>Access not found</h2>
          <p className="text-base text-navy leading-relaxed">
            The email <strong>{email}</strong> is not registered for Story Studio. If you believe
            this is an error, please contact your course organiser.
          </p>
          <button
            type="button"
            onClick={() => {
              setStep("email");
              setEmail("");
            }}
            className={AUTH_LINK}
          >
            Try a different email
          </button>
        </div>
      )}
    </AuthShell>
  );
}
