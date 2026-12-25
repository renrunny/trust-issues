import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, DM_Sans } from "next/font/google";
import { BRAND } from "@/hub/brand";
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
    default: BRAND.name,
    template: `%s · ${BRAND.name}`,
  },
  description: BRAND.description,
  applicationName: BRAND.name,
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

/**
 * For a browser that can't run any of this (before iOS 15.4 or Chrome 98). It
 * would show an empty page for ever, so it is told why. The script and the
 * styles are of the oldest kind, because nothing else works there.
 */
const tooOldScript = `if(!window.structuredClone||![].findLast)document.getElementById("too-old").style.display="block"`;

function TooOld() {
  return (
    <>
      <div
        id="too-old"
        role="alert"
        style={{ display: "none", position: "fixed", top: 0, right: 0, bottom: 0, left: 0, zIndex: 9999, padding: "18% 28px 28px", overflow: "auto", background: "#0c0a1d", color: "#fff", font: "20px/1.45 -apple-system, sans-serif", textAlign: "center" }}
      >
        <strong style={{ display: "block", fontSize: "30px", lineHeight: 1.2, marginBottom: "18px" }}>This browser is too old for {BRAND.name}</strong>
        On an iPhone or iPad, look in Settings, General, Software Update. You need iOS 15.4 or newer. On anything else, update the browser. Or borrow a newer phone and join with that.
      </div>
      <script dangerouslySetInnerHTML={{ __html: tooOldScript }} />
    </>
  );
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: motionScript }} />
      </head>
      <body>
        <TooOld />
        {children}
      </body>
    </html>
  );
}
