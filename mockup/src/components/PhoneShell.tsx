import type { ReactNode } from "react";

/** Centered mobile-width container. App is intentionally portrait-first. */
export function PhoneShell({ children, dark = false }: { children: ReactNode; dark?: boolean }) {
  return (
    <div className="flex min-h-screen w-full justify-center" style={{ background: dark ? "#182045" : "#EEF1F7" }}>
      <div className="relative flex w-full max-w-[440px] flex-col" style={{ background: dark ? "#182045" : "#EFE8D8", minHeight: "100vh" }}>
        {children}
      </div>
    </div>
  );
}
