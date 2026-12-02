"use client";
import { useEffect, useRef, useState } from "react";

/** Imagem opcional (feita no ChatGPT): se o arquivo ainda não existe, mostra o substituto. */
export function Art({ src, alt = "", className, fallback = null, style }: { src: string; alt?: string; className?: string; fallback?: React.ReactNode; style?: React.CSSProperties }) {
  const [fail, setFail] = useState(false), ref = useRef<HTMLImageElement>(null);
  // A imagem pode falhar antes do React "acordar" (o onError se perde): confere ao montar.
  useEffect(() => { setFail(false); const im = ref.current; if (im && im.complete && im.naturalWidth === 0) setFail(true); }, [src]);
  if (fail) return <>{fallback}</>;
  return <img ref={ref} src={src} alt={alt} className={className} style={style} onError={() => setFail(true)} draggable={false} />;
}
