import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, DM_Sans } from "next/font/google";
import "./globals.css";

const display = Bricolage_Grotesque({
  variable: "--ff-display",
  subsets: ["latin"],
  weight: ["700", "800"],
  display: "swap",
});

const body = DM_Sans({
  variable: "--ff-body",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Trust Issues · A Data-Roo Game",
    template: "%s · Trust Issues",
  },
  description: "A Data-Roo Game about lying to people you love. One TV, everyone's phones, no app to install.",
  applicationName: "Trust Issues",
  authors: [{ name: "Data-Roo" }],
  creator: "Data-Roo",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#0c0a1d",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

/**
 * Runs before first paint so a saved "reduce motion" choice applies without a
 * flash of animation. It only reads one localStorage key.
 */
const motionScript = `try{var m=localStorage.getItem("ti:motion");if(m==="reduced"||m==="full")document.documentElement.dataset.motion=m}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: motionScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
