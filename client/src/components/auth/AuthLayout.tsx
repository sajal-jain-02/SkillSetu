import type { CSSProperties, ReactNode } from "react";

interface AuthLayoutProps {
  children: ReactNode;
}

const AUTH_MONOCHROME_VARS = {
  "--background": "0 0% 4%",
  "--foreground": "0 0% 98%",
  "--card": "0 0% 7%",
  "--card-foreground": "0 0% 98%",
  "--primary": "0 0% 98%",
  "--primary-foreground": "0 0% 6%",
  "--secondary": "0 0% 14%",
  "--secondary-foreground": "0 0% 96%",
  "--muted": "0 0% 14%",
  "--muted-foreground": "0 0% 64%",
  "--border": "0 0% 20%",
  "--input": "0 0% 20%",
  "--ring": "0 0% 85%",
} as CSSProperties;

/**
 * Full-screen dark auth layout with `/images/sunlight-leafs.jpg` as the full background
 * and a centered high-contrast dark card.
 */
export function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <main
      style={AUTH_MONOCHROME_VARS}
      className="dark relative min-h-screen w-full overflow-hidden flex items-center justify-center p-6 bg-black text-foreground"
    >
      <img
        src="/images/sunlight-leafs.jpg"
        alt="Sunlight filtering through green leaves"
        decoding="async"
        className="pointer-events-none fixed inset-0 h-full w-full object-cover object-center select-none"
      />

      {/* Subtle dark wash so the centered card stands out cleanly */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-black/45"
      />

      <div className="relative z-10 w-full max-w-md">{children}</div>
    </main>
  );
}
