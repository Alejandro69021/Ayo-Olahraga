import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
  display: "swap",
});

const barlowCondensed = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  style: ["normal", "italic"],
  variable: "--font-barlow",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["500", "700"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Ayo-Olahraga | Industrial Fitness Engine",
  description: "Next-gen offline-first fitness tracker, biomechanical heatmap, and smart progressive overload",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/icons/icon-192.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#080808",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

const serviceWorkerScript =
  process.env.NODE_ENV === "production"
    ? `
      if ('serviceWorker' in navigator) {
        window.addEventListener('load', function() {
          navigator.serviceWorker.register('/sw.js').catch(function(err) {
            console.error('ServiceWorker registration failed: ', err);
          });
        });
      }
    `
    : `
      window.addEventListener('load', function() {
        if ('serviceWorker' in navigator) {
          try {
            navigator.serviceWorker.getRegistrations()
              .then(function(registrations) {
                return Promise.all(
                  registrations.map(function(reg) {
                    return reg.unregister();
                  })
                );
              })
              .catch(function(err) {
                console.warn('ServiceWorker cleanup failed: ', err);
              });
          } catch (err) {
            console.warn('ServiceWorker cleanup failed: ', err);
          }
        }
        if ('caches' in window) {
          try {
            caches.keys()
              .then(function(keys) {
                return Promise.all(
                  keys
                    .filter(function(key) {
                      return key.startsWith('ayo-olahraga');
                    })
                    .map(function(key) {
                      return caches.delete(key);
                    })
                );
              })
              .catch(function(err) {
                console.warn('Cache cleanup failed: ', err);
              });
          } catch (err) {
            console.warn('Cache cleanup failed: ', err);
          }
        }
      });
    `;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="id"
      className={`dark ${plusJakarta.variable} ${barlowCondensed.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <link rel="manifest" href="/manifest.webmanifest" />
      </head>
      <body
        suppressHydrationWarning
        className="min-h-screen bg-[#080808] text-gray-100 flex flex-col antialiased selection:bg-[#DFFF00] selection:text-black"
      >
        {children}
        <script
          dangerouslySetInnerHTML={{
            __html: serviceWorkerScript,
          }}
        />
      </body>
    </html>
  );
}

