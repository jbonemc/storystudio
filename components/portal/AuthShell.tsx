import Image from "next/image";
import type { ReactNode } from "react";

/** The frame for the sign-in screens: navy page, the logo, one white card. */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-navy flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8">
          <h1>
            {/* Official logo, white text version for the navy background */}
            <Image
              src="/brand/story-studio-logo-white.png"
              alt="Story Studio"
              width={1189}
              height={128}
              priority
              className="w-full max-w-[300px] h-auto"
            />
          </h1>
          <p className="text-on-navy text-base mt-3">Participant portal</p>
        </div>
        <div className="rounded-lg bg-white p-6 sm:p-8 text-navy">{children}</div>
        <p className="text-on-navy text-sm mt-6">Story Studio by Whipsmart Media</p>
      </div>
    </div>
  );
}

export const AUTH_TITLE = "text-xl text-navy";
export const AUTH_TEXT = "text-base text-navy leading-relaxed mt-1";
export const AUTH_ERROR = "text-sm text-red-800";
export const AUTH_LINK = "inline-flex items-center gap-1.5 min-h-10 text-sm font-medium text-navy underline underline-offset-4";
