import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Strona główna nie ma własnej treści. Przekierowanie tutaj, a nie w app/page.tsx, bo stronę
  // z samym redirect() Next przy Cache Components próbuje wyrenderować z góry i zgłasza błąd.
  // Tymczasowe (307), żeby przeglądarki nie zapamiętały celu na zawsze. Niezalogowanych proxy.ts i tak odeśle na /login.
  redirects: async () => [{ source: "/", destination: "/dashboard", permanent: false }],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
