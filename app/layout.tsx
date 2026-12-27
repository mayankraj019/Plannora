import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/components/auth/AuthProvider";
import DynamicNoraChat from "@/components/ui/DynamicNoraChat";
import { ToastContainer } from "@/components/ui/Toast";
import { ClerkProvider } from "@clerk/nextjs";

export const metadata: Metadata = {
  title: "Plannora",
  description: "Plan your perfect trip in seconds with AI.",
  manifest: "/manifest.json",
  icons: {
    icon: "/plannora-app-icon-v2.png",
    apple: "/plannora-app-icon-v2.png",
  },
};

export const viewport = {
  themeColor: "#FF7F50",
  viewportFit: "cover" as const,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const publishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  const clerkEnabled = Boolean(publishableKey);

  const content = (
    <html lang="en" className="h-full antialiased dark">
      <head>
        {/* Preconnect & DNS prefetch to reduce font & image network latency on mobile */}
        <link rel="preconnect" href="https://api.fontshare.com" />
        <link rel="preconnect" href="https://cdn.fontshare.com" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://api.fontshare.com" />
        <link rel="dns-prefetch" href="https://cdn.fontshare.com" />
        <link rel="dns-prefetch" href="https://images.unsplash.com" />
        <link href="https://api.fontshare.com/v2/css?f[]=clash-display@200,300,400,500,600,700&f[]=satoshi@300,400,500,700,900&display=swap" rel="stylesheet" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="Plannora" />
      </head>
      <body className="antialiased min-h-screen selection:bg-amber/30 selection:text-amber">
        <AuthProvider clerkEnabled={clerkEnabled}>
          <DynamicNoraChat />
          <ToastContainer />
          {children}
        </AuthProvider>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              if ('serviceWorker' in navigator) {
                window.addEventListener('load', function() {
                  navigator.serviceWorker.register('/sw.js');
                });
              }
            `,
          }}
        />
      </body>
    </html>
  );

  if (!publishableKey) {
    return content;
  }

  return <ClerkProvider publishableKey={publishableKey}>{content}</ClerkProvider>;
}
