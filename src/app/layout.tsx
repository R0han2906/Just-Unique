import type { ReactNode } from "react";

// Preview wrapper only: every page comes from the Express server. See next.config.ts.
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
