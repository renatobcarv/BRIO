"use client";
import { useEffect, useRef } from "react";

/**
 * A foto do lago ganha vida num shader WebGL:
 * - a água (abaixo do horizonte) ondula e cintila, e o reflexo treme de leve;
 * - as nuvens derivam devagar no céu;
 * - raios de sol descem do canto superior direito, respirando;
 * - o ponteiro move a cena em camadas (paralaxe: céu, floresta e água em profundidades diferentes);
 * - a hora do dia muda a cor (amanhecer dourado, dia limpo, entardecer alaranjado, noite azul com lua).
 * Sem WebGL ou com "movimento reduzido", a foto aparece parada.
 */
const VERT = `attribute vec2 p; varying vec2 v; void main(){ v = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;
const FRAG = `precision highp float;
varying vec2 v;
uniform sampler2D img; uniform vec2 res, isz, mouse; uniform float t, horizon, night; uniform vec3 tint; uniform float rays;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for(int i=0;i<5;i++){ s += a*n(p); p *= 2.03; a *= .5; } return s; }
void main(){
  // cover: preenche a tela mantendo a proporção da foto
  vec2 uv = vec2(v.x, 1. - v.y);
  float ra = res.x/res.y, ia = isz.x/isz.y;
  vec2 sc = ra > ia ? vec2(1., ia/ra) : vec2(ra/ia, 1.);
  uv = (uv - .5) * sc * .94 + .5;
  // paralaxe por profundidade: céu mexe pouco, água mais
  float depth = smoothstep(.2, 1., uv.y);
  uv += mouse * (.006 + depth * .018);
  vec2 q = uv;
  if (uv.y < horizon - .12) {
    // nuvens: deriva lenta com distorção suave
    float k = smoothstep(horizon - .12, 0., uv.y);
    q.x += t * .004 * k;
    q += (vec2(fbm(uv * 3. + t * .03), fbm(uv * 3. - t * .025)) - .5) * .012 * k;
  } else if (uv.y > horizon) {
    // água: ondas finas que aumentam perto de quem olha
    float d = (uv.y - horizon) / (1. - horizon);
    float w = sin(uv.y * 220. * (1. - d * .5) - t * 1.6 + fbm(uv * 8. + t * .2) * 6.) * .0022 * (.3 + d);
    q.x += w + (fbm(vec2(uv.x * 12., uv.y * 40. - t * .5)) - .5) * .004 * d;
    q.y += w * .6;
  }
  vec3 c = texture2D(img, clamp(q, .001, .999)).rgb;
  // cintilar da água
  if (uv.y > horizon) {
    float d = (uv.y - horizon) / (1. - horizon);
    float sp = pow(n(vec2(uv.x * 420., uv.y * 140. + t * 1.5)), 42.) * (1. - night * .6);
    c += sp * .9 * (.3 + d) * tint;
  }
  // raios de sol a partir do alto à direita
  vec2 src = vec2(.82, -.05), dir = uv - src;
  float ang = atan(dir.y, dir.x), dist = length(dir);
  float beam = pow(fbm(vec2(ang * 9., t * .08)), 3.) * smoothstep(1.1, .1, dist) * smoothstep(horizon + .15, horizon - .3, uv.y);
  c += beam * rays * tint * .55;
  // névoa baixa no horizonte
  c = mix(c, tint * .9 + .1, smoothstep(.05, 0., abs(uv.y - horizon + .02)) * .12 * (fbm(uv * 4. + t * .05) + .3));
  // cor da hora do dia
  c *= mix(vec3(1.), tint, .35);
  c = mix(c, c * vec3(.25, .32, .55), night);
  if (night > .5) { float st = step(.9975, h(floor(uv * vec2(900., 600.)))) * smoothstep(horizon - .1, 0., uv.y); c += st * (.6 + .4 * sin(t * 3. + uv.x * 50.)); }
  // vinheta suave
  vec2 vv = v - .5; c *= 1. - dot(vv, vv) * .7;
  gl_FragColor = vec4(c, 1.);
}`;

export function LakeShader({ src, period, onFail, horizon = 0.56 }: { src: string; period: "amanhecer" | "dia" | "entardecer" | "noite"; onFail: () => void; horizon?: number }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const per = useRef(period); per.current = period;
  useEffect(() => {
    const c = cv.current; if (!c) return;
    const gl = c.getContext("webgl", { antialias: false, premultipliedAlpha: false }); if (!gl) { onFail(); return; }
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const sh = (type: number, s: string) => { const o = gl.createShader(type)!; gl.shaderSource(o, s); gl.compileShader(o); return gl.getShaderParameter(o, gl.COMPILE_STATUS) ? o : null; };
    const vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, FRAG); if (!vs || !fs) { onFail(); return; }
    const pr = gl.createProgram()!; gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr); gl.useProgram(pr);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = (n: string) => gl.getUniformLocation(pr, n);
    let raf = 0, alive = true, ready = false; const mouse = [0, 0], target = [0, 0], t0 = performance.now();
    const im = new Image(); im.decoding = "async";
    im.onerror = () => onFail();
    im.onload = () => {
      if (!alive) return;
      const tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
      gl.uniform2f(U("isz"), im.naturalWidth, im.naturalHeight); ready = true; c.style.opacity = "1"; frame();
    };
    im.src = src;
    const size = () => { const d = Math.min(1.5, window.devicePixelRatio || 1); c.width = c.clientWidth * d; c.height = c.clientHeight * d; gl.viewport(0, 0, c.width, c.height); gl.uniform2f(U("res"), c.width, c.height); if (ready && reduce) frame(); };
    size(); window.addEventListener("resize", size);
    const move = (e: PointerEvent) => { target[0] = (e.clientX / innerWidth - 0.5) * -1; target[1] = (e.clientY / innerHeight - 0.5) * -1; };
    const tilt = (e: DeviceOrientationEvent) => { if (e.gamma != null && e.beta != null) { target[0] = Math.max(-1, Math.min(1, e.gamma / 30)) * -0.6; target[1] = Math.max(-1, Math.min(1, (e.beta - 45) / 30)) * -0.6; } };
    window.addEventListener("pointermove", move); window.addEventListener("deviceorientation", tilt);
    const TINT = { amanhecer: [1.08, 0.94, 0.8], dia: [1, 1, 1], entardecer: [1.12, 0.86, 0.7], noite: [0.75, 0.85, 1.1] } as const;
    function frame() {
      if (!alive || !ready) return;
      mouse[0] += (target[0] - mouse[0]) * 0.04; mouse[1] += (target[1] - mouse[1]) * 0.04;
      const p = per.current, tn = TINT[p];
      gl!.uniform1f(U("t"), reduce ? 0 : (performance.now() - t0) / 1000);
      gl!.uniform2f(U("mouse"), mouse[0], mouse[1]); gl!.uniform1f(U("horizon"), horizon);
      gl!.uniform1f(U("night"), p === "noite" ? 1 : 0); gl!.uniform3f(U("tint"), tn[0], tn[1], tn[2]); gl!.uniform1f(U("rays"), p === "noite" ? 0.15 : p === "dia" ? 0.8 : 1.1);
      gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4);
      if (!reduce && !document.hidden) raf = requestAnimationFrame(frame); else if (!reduce) raf = window.setTimeout(frame, 500) as unknown as number;
    }
    return () => { alive = false; cancelAnimationFrame(raf); clearTimeout(raf); window.removeEventListener("resize", size); window.removeEventListener("pointermove", move); window.removeEventListener("deviceorientation", tilt); };
  }, [src, horizon, onFail]);
  return <canvas ref={cv} className="absolute inset-0 h-full w-full opacity-0 transition-opacity duration-[1500ms]" />;
}
