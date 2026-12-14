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
          <p className="ss-label text-ep2 mt-4">Participant portal</p>
        </div>
        <div className="rounded bg-white border-t-8 border-ep2 p-6 sm:p-8 text-navy">{children}</div>
        <p className="text-on-navy text-sm mt-6">Story Studio by Whipsmart Media</p>
      </div>
    </div>
  );
}

export const AUTH_TITLE = "ss-h2 text-navy";
export const AUTH_TEXT = "text-base text-navy mt-2";
export const AUTH_ERROR = "text-sm text-red-800";
export const AUTH_LINK = "ss-link inline-flex items-center gap-1.5 text-sm";
