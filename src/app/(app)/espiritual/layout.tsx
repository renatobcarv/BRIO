import { Cormorant_Garamond } from "next/font/google";
import { Scene } from "@/components/spirit/scene";
import "./recanto.css";

const serif = Cormorant_Garamond({ subsets: ["latin"], weight: ["500", "600", "700"], style: ["normal", "italic"], variable: "--rc-serif" });

/** O Espiritual inteiro acontece dentro do Recanto: a paisagem fica atrás, fixa, e o conteúdo flutua em vidro. */
export default function Layout({ children }: { children: React.ReactNode }) {
  return <div className={`${serif.variable} sanct`}><Scene />{children}</div>;
}
