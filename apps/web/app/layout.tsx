import type {Metadata, Viewport} from "next";
import "./globals.css";
import {SiteShell} from "@/components/site-shell";
import {LanguageProvider} from "@/lib/i18n";
export const metadata:Metadata={title:{default:"SPILTON Snake Rescue",template:"%s · SPILTON"},description:"Find a verified snake catcher near you. A demo-mode snake rescue platform."};
// Explicit so phones never render the desktop layout zoomed out.
export const viewport:Viewport={width:"device-width",initialScale:1,themeColor:"#14532D"};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body><LanguageProvider><SiteShell>{children}</SiteShell></LanguageProvider></body></html>}
