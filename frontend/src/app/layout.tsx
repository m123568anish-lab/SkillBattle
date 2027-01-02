import PublicAnalytics from "./PublicAnalytics";
import UpdateNotice from "@/components/common/UpdateNotice";
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Script from "next/script";
import { Toaster } from "react-hot-toast";

import { AuthProvider } from "@/context/AuthContext";
import { AuthGuard } from "@/components/auth/AuthGuard";
import PageMetadata from "@/components/common/PageMetadata";
import { PageEnhancements } from "@/components/common/ExperienceEnhancements";
import { ThemeProvider } from "@/components/common/ThemeProvider";


import "./globals.css";
import "./workspace.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  verification: { google: "qvNd6Gtz7G0iGlAcyGIWBYKKShzNEt22NqvKehwLw5s" },
  metadataBase: new URL("https://www.qubira.in"),
  title: {
    default: "Qubira — Learn. Build. Compete.",
    template: "%s | Qubira",
  },
  description: "Master technical skills, prepare for interviews, solve coding challenges, and compete with developers through Qubira, an intelligent skill development platform.",
  applicationName: "Qubira",
  keywords: ["Qubira", "coding practice", "coding battles", "interview preparation", "DSA", "AI mentorship", "system design", "competitive programming"],
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: "/brand/apple-touch-icon.png",
  },
  openGraph: {
    title: "Qubira — Learn. Build. Compete.",
    description: "Master technical skills, prepare for interviews, solve coding challenges, and compete with developers through Qubira, an intelligent skill development platform.",
    url: "https://www.qubira.in",
    type: "website",
    siteName: "Qubira",
    locale: "en_US",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Qubira — Learn. Build. Compete." }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Qubira — Learn. Build. Compete.",
    description: "Master technical skills, prepare for interviews, solve coding challenges, and compete with developers through Qubira, an intelligent skill development platform.",
    creator: "@qubira_in",
    images: ["/opengraph-image"],
  },
  alternates: {
    canonical: "https://www.qubira.in",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${geistSans.variable} ${geistMono.variable} h-full scroll-smooth`}
      suppressHydrationWarning
    >
      <body className="min-h-screen bg-[var(--app-bg)] text-[var(--app-fg)]">
        <Script
          id="qubira-theme-bootstrap"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{ __html: themeBootstrapScript }}
        />
        <a href="#main-content" className="skip-link">Skip to main content</a>
        <ThemeProvider>
          <AuthProvider>
            <div className="relative">
              <PageMetadata />
              <PublicAnalytics />
              <AuthGuard>{children}</AuthGuard>
              <PageEnhancements />
              <UpdateNotice />
            </div>
          </AuthProvider>
          <Toaster
            position="top-right"
            toastOptions={{
              style: {
                background: "var(--surface-elevated)",
                color: "var(--text-primary)",
                border: "1px solid var(--border-default)",
              },
            }}
          />
        </ThemeProvider>
      </body>
    </html>
  );
}

const themeBootstrapScript = `(() => {
  try {
    const keys = ["qubira-theme", "theme", "skillbattle-theme"];
    let preference = "dark";
    for (const key of keys) {
      const value = localStorage.getItem(key);
      if (value === "light" || value === "dark" || value === "system") {
        preference = value;
        break;
      }
    }
    const resolved = preference === "system"
      ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
      : preference;
    document.documentElement.dataset.theme = resolved;
    document.documentElement.dataset.themePreference = preference;
    document.documentElement.style.colorScheme = resolved;
  } catch {
    document.documentElement.dataset.theme = "dark";
    document.documentElement.dataset.themePreference = "dark";
  }
})();`;
