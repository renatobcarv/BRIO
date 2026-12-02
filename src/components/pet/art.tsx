"use client";
import { useState } from "react";

/** Imagem opcional (feita no ChatGPT): se o arquivo ainda não existe, mostra o substituto. */
export function Art({ src, alt = "", className, fallback = null, style }: { src: string; alt?: string; className?: string; fallback?: React.ReactNode; style?: React.CSSProperties }) {
  const [fail, setFail] = useState(false);
  if (fail) return <>{fallback}</>;
   
  return <img src={src} alt={alt} className={className} style={style} onError={() => setFail(true)} draggable={false} />;
}
