// The campfire from pyredivers.com: a WebGL flame under a 2D canvas with the
// sparks, the two figures on their logs and the five glowing stones. Where it
// all sits comes from campfire-scene.ts and the CSS variables on the element,
// which also place the heads and the links. A still of the same scene lies
// underneath until data-lit says the canvases have drawn.
import type { Attachment } from 'svelte/attachments';
import { mulberry32 } from '#lib/art/rng.js';
import { LOGS, STONES } from '#lib/campfire-scene.js';
import { compileShader } from '#lib/canvas/gl-utils.js';
import { clock, whileVisible } from './while-visible';

type Point = readonly [number, number];

const NIGHT = '#10120a';
const LIMB = '#7d3a1a';

const VERTEX = `#version 300 es
void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(p*2.-1.,0.,1.);}`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uRes;    // canvas size in pixels
uniform float uTime;  // seconds
uniform float uSize;  // scene size as a fraction of the height
uniform float uGround; // where the fire meets the ground, from the bottom
out vec4 frag;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int k=0;k<5;k++){v+=a*noise(p);p*=2.03;a*=.5;}return v;}
void main(){
  vec2 uv=gl_FragCoord.xy/uRes;
  float x=(uv.x-.5)*uRes.x/uRes.y/uSize, y=(uv.y-uGround)/uSize, t=y/.58;
  float sway=(fbm(vec2(x*3.,y*3.-uTime*.8))-.5)*.24*max(t,0.);
  float w=mix(.18,.02,clamp(t,0.,1.));
  float body=smoothstep(w,w*.15,abs(x-sway))*smoothstep(-.12,.06,t)*(1.-smoothstep(.68,1.05,t));
  float i=body*(.5+.9*fbm(vec2(x*6.,y*5.-uTime*2.4)));
  float glow=smoothstep(.8,0.,length(vec2(x,y*1.5)))*.6;
  vec3 c=mix(vec3(.45,.05,.03),vec3(.73,.11,.11),smoothstep(.04,.22,i));
  c=mix(c,vec3(.73,.11,.11),glow);
  c=mix(c,vec3(.89,.35,.13),smoothstep(.22,.48,i));
  c=mix(c,vec3(.96,.73,.26),smoothstep(.48,.74,i));
  c=mix(c,vec3(1.,.96,.82),smoothstep(.82,1.,i));
  float a=clamp(smoothstep(.05,.3,i)+glow*.8,0.,1.);
  frag=vec4(c*a,a);
}`;

/** The flame, or null when this device cannot draw it. */
function createFlame(gl: WebGL2RenderingContext) {
  const vert = compileShader(gl, gl.VERTEX_SHADER, VERTEX);
  const frag = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT);
  if (!vert || !frag) return null;
  const program = gl.createProgram();
  gl.attachShader(program, vert);
  gl.attachShader(program, frag);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const at = (name: string) => gl.getUniformLocation(program, name);
  const [uRes, uTime, uSize, uGround] = [at('uRes'), at('uTime'), at('uSize'), at('uGround')];
  return (seconds: number, size: number, ground: number) => {
    const { width, height } = gl.canvas;
    gl.viewport(0, 0, width, height);
    gl.uniform2f(uRes, width, height);
    gl.uniform1f(uTime, seconds);
    gl.uniform1f(uSize, size);
    gl.uniform1f(uGround, ground);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}

const rand = mulberry32(1206);
const stones = STONES.map((stone) => ({
  ...stone,
  outline: Array.from({ length: 9 }, (_, i): Point => {
    const angle = (i / 9) * Math.PI * 2;
    const r = 0.9 + rand() * 0.2;
    return [Math.cos(angle) * r * stone.rx, Math.sin(angle) * r * stone.ry];
  }),
}));
const logs = LOGS.map((log) => ({ ...log, bark: Array.from({ length: 16 }, () => 0.92 + rand() * 0.16) }));
const sparks = Array.from({ length: 60 }, () => ({
  start: rand(),
  x: rand() - 0.5,
  speed: (0.1 + rand() * 0.2) / 2,
  phase: rand() * Math.PI * 2,
  size: 0.8 + rand() * 1.6,
  color: rand() > 0.5 ? '#f5b942' : '#e25822',
}));

/** The outline of a log lying on its side, `l` by `t`, with rounded ends. */
function logOutline(l: number, t: number, bark: readonly number[]): Point[] {
  const end = t * 0.42;
  return bark.map((wobble, i): Point => {
    const v = (i / bark.length) * 4;
    const along = v % 1;
    if (v < 1) return [l - end + Math.cos((along * 2 - 1) * (Math.PI / 2)) * end, Math.sin((along * 2 - 1) * (Math.PI / 2)) * t * wobble];
    if (v < 2) return [(1 - 2 * along) * (l - end), t * wobble];
    if (v < 3) return [end - l + Math.cos((along * 2 + 1) * (Math.PI / 2)) * end, Math.sin((along * 2 + 1) * (Math.PI / 2)) * t * wobble];
    return [(2 * along - 1) * (l - end), -t * wobble];
  });
}

export const campfire: Attachment<HTMLElement> = (scene) => {
  const [fire, front] = scene.querySelectorAll('canvas');
  const ctx = front?.getContext('2d');
  const gl = fire?.getContext('webgl2', { antialias: false });
  if (!fire || !front || !ctx || !gl) return;

  let flame = createFlame(gl);
  if (!flame) return;
  const style = getComputedStyle(scene);
  const dpr = Math.min(devicePixelRatio, 2);

  // The layout, read again on every resize.
  let width = 0;
  let height = 0;
  let u = 1;
  let base = 0;
  let ring = 1;
  let seat = 1;
  const X = (d: number) => width / 2 + d * u;
  const Y = (d: number) => base * height + d * u;

  const smooth = (points: readonly Point[]) => {
    ctx.beginPath();
    points.forEach(([x, y], i) => {
      const [nx, ny] = points[(i + 1) % points.length]!; // the modulo keeps it in range
      const [px, py] = points.at(i - 1)!; // at(-1) is the last one
      if (i === 0) ctx.moveTo((px + x) / 2, (py + y) / 2);
      ctx.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
    });
    ctx.closePath();
  };

  const limb = (...points: Point[]) => {
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.strokeStyle = LIMB;
    ctx.lineWidth = Math.max(2, 0.0042 * u);
    ctx.stroke();
  };

  const draw = (ms: number) => {
    const t = ms / 1000;
    flame?.(t, u / height, 1 - base);

    ctx.clearRect(0, 0, width, height);
    for (const spark of sparks) {
      const rise = (spark.start + t * spark.speed) % 1;
      ctx.globalAlpha = 0.85 * (1 - rise);
      ctx.fillStyle = spark.color;
      ctx.beginPath();
      const x = spark.x * 0.16 * (1 + rise * 2.2) + Math.sin(t * 1.3 + spark.phase) * 0.012;
      ctx.arc(X(x), Y(-rise * 0.8), spark.size, 0, Math.PI * 2);
      ctx.fill();
    }

    const ember = ctx.createLinearGradient(X(-0.36), 0, X(0.36), 0);
    ember.addColorStop(0, '#f5b942');
    ember.addColorStop(0.5, '#e25822');
    ember.addColorStop(1, '#c31e1e');
    const pulse = 0.5 + 0.5 * Math.sin(t * 0.85);
    const outline = () => {
      ctx.fillStyle = NIGHT;
      ctx.fill();
      ctx.strokeStyle = ember;
      ctx.lineWidth = Math.max(1.6, 0.0032 * u);
      ctx.globalAlpha = 0.6 + 0.4 * pulse;
      ctx.shadowColor = 'rgba(226,88,34,.85)';
      ctx.shadowBlur = (5 + 14 * pulse) * dpr;
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
    };

    ctx.globalAlpha = 1;
    for (const log of logs) {
      const toFire = -Math.sign(log.dx);
      const x = X(log.dx * seat);
      const hip = Y(log.cy - log.ry);
      const neck = hip - 0.058 * u;
      // A joint, measured from the hip: towards the fire, then down.
      const joint = (forward: number, down: number): Point => [x + toFire * forward * u, hip + down * u];
      limb([x, neck], joint(0.022, -0.024), joint(0.032, 0.01));

      const l = log.rx * u;
      const h = log.ry * u;
      ctx.save();
      ctx.translate(x, Y(log.cy));
      ctx.rotate(log.tilt);
      smooth(logOutline(l, h, log.bark));
      outline();
      ctx.strokeStyle = ember;
      ctx.lineWidth = 1.4;
      for (const [scale, alpha] of [[1, 1], [0.6, 0.6], [0.28, 0.6]] as const) {
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.ellipse(-toFire * (l - h * 0.42), 0, h * 0.42 * scale, h * scale, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      limb([x, hip], [x, neck - 0.013 * u]);
      limb([x, neck], joint(-0.028, -0.028), joint(-0.022, 0));
      limb([x, hip], joint(0.04, -0.024), joint(0.048, 0.034));
      limb([x, hip], joint(0.032, -0.019), joint(0.04, 0.039));
    }

    // back to front
    for (const i of [0, 4, 1, 3, 2]) {
      const stone = stones[i]!; // five stones, listed above
      smooth(stone.outline.map(([x, y]): Point => [X((stone.dx + x) * ring), Y((stone.cy + y) * ring)]));
      outline();
    }
  };

  /** Draws a frame, then swaps it in for the still. */
  const light = () => {
    if (!flame) return;
    draw(clock());
    scene.dataset['lit'] = '';
  };

  const resize = new ResizeObserver(() => {
    const read = (name: string) => Number(style.getPropertyValue(name));
    width = scene.clientWidth;
    height = scene.clientHeight;
    base = read('--base');
    ring = read('--ring');
    seat = read('--seat');
    u = Math.min(height, width / read('--wide'));
    front.width = width * dpr;
    front.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineCap = ctx.lineJoin = 'round';
    // the flame is soft, so it can be drawn smaller
    fire.width = width * dpr * 0.6;
    fire.height = height * dpr * 0.6;
    light();
  });
  resize.observe(scene);

  // A phone can take the graphics context away. Go back to the still, and
  // relight if it returns.
  const listeners = new AbortController();
  const { signal } = listeners;
  fire.addEventListener(
    'webglcontextlost',
    (e) => {
      e.preventDefault();
      flame = null;
      delete scene.dataset['lit'];
    },
    { signal },
  );
  fire.addEventListener(
    'webglcontextrestored',
    () => {
      flame = createFlame(gl);
      light();
    },
    { signal },
  );

  const stop = whileVisible(scene, draw, 60);
  return () => {
    stop();
    resize.disconnect();
    listeners.abort();
  };
};
