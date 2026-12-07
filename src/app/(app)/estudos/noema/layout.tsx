import { IBM_Plex_Mono, Newsreader, Space_Grotesk } from "next/font/google";
import "./noema.css";

const display = Space_Grotesk({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--nf-display" });
const serif = Newsreader({ subsets: ["latin"], style: ["normal", "italic"], variable: "--nf-serif" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--nf-mono" });

/** NOEMA (Violet Cortex): identidade própria só dentro desta área de Estudos. */
export default function Layout({ children }: { children: React.ReactNode }) {
  return <div className={`${display.variable} ${serif.variable} ${mono.variable}`}>{children}</div>;
}
