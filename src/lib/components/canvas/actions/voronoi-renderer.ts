import { compileShader } from '#lib/canvas/gl-utils.js';

export interface VoronoiStyle {
  invert: boolean;
  showLetters: boolean;
  fit: 'contain' | 'cover';
  whiteColor: [number, number, number];
  blackColor: [number, number, number];
}

export interface VoronoiFrame {
  width: number;
  height: number;
  scale: number;
  influence: number;
  x: number;
  y: number;
}

export type GalleryCommand =
  { type: 'init'; style: VoronoiStyle; src: string } | { type: 'draw'; frame: VoronoiFrame };

const VERTEX_SHADER = `
  attribute vec2 aPosition;
  varying vec2 vUv;
  void main() {
    vUv = aPosition * 0.5 + 0.5;
    gl_Position = vec4(aPosition, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  #extension GL_OES_standard_derivatives : enable
  precision highp float;

  uniform float uInvert;
  uniform float uInfluence;
  uniform vec2 uResolution;
  uniform vec2 uMouse;
  uniform vec3 uTopColor;
  uniform vec3 uBotColor;
  uniform float uScale;
  uniform sampler2D uImage;
  uniform float uHasImage;
  uniform float uImageAspect;
  uniform float uLetters;
  uniform float uCoverFit;
  uniform vec3 uEdgeColor;

  varying vec2 vUv;

  vec2 hash2(vec2 p) {
    p = vec2(dot(p, vec2(127.1, 311.7)),
             dot(p, vec2(269.5, 183.3)));
    return fract(sin(p) * 43758.5453123);
  }

  float sdRoundBox(vec2 p, vec2 b, float r) {
    vec2 d = abs(p) - b + r;
    return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
  }

  float letterS(vec2 p) {
    float d = 1e5;
    float w = 0.05;
    float r = 0.03;
    d = min(d, sdRoundBox(p - vec2(0.0, 0.50), vec2(0.25, w), r));
    d = min(d, sdRoundBox(p - vec2(-0.20, 0.25), vec2(w, 0.25), r));
    d = min(d, sdRoundBox(p - vec2(0.0, 0.0), vec2(0.25, w), r));
    d = min(d, sdRoundBox(p - vec2(0.20, -0.25), vec2(w, 0.25), r));
    d = min(d, sdRoundBox(p - vec2(0.0, -0.50), vec2(0.25, w), r));
    return d;
  }

  float letterE(vec2 p) {
    float d = 1e5;
    float w = 0.05;
    float r = 0.03;
    d = min(d, sdRoundBox(p - vec2(-0.20, 0.0), vec2(w, 0.55), r));
    d = min(d, sdRoundBox(p - vec2(0.05, 0.50), vec2(0.25, w), r));
    d = min(d, sdRoundBox(p - vec2(0.0, 0.0), vec2(0.20, w), r));
    d = min(d, sdRoundBox(p - vec2(0.05, -0.50), vec2(0.25, w), r));
    return d;
  }

  float letterL(vec2 p) {
    float d = 1e5;
    float w = 0.05;
    float r = 0.03;
    d = min(d, sdRoundBox(p - vec2(-0.20, 0.0), vec2(w, 0.55), r));
    d = min(d, sdRoundBox(p - vec2(0.05, -0.50), vec2(0.25, w), r));
    return d;
  }

  float letterF(vec2 p) {
    float d = 1e5;
    float w = 0.05;
    float r = 0.03;
    d = min(d, sdRoundBox(p - vec2(-0.20, 0.0), vec2(w, 0.55), r));
    d = min(d, sdRoundBox(p - vec2(0.05, 0.50), vec2(0.25, w), r));
    d = min(d, sdRoundBox(p - vec2(0.0, 0.0), vec2(0.20, w), r));
    return d;
  }

  void main() {
    vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
    float aspect = uResolution.x / uResolution.y;

    vec2 p = vec2(uv.x * aspect, uv.y) * uScale;
    vec2 mouse = vec2(uMouse.x * aspect, 1.0 - uMouse.y) * uScale;

    vec2 ip = floor(p);
    vec2 fp = fract(p);

    float d1 = 8.0;
    float d2 = 8.0;
    float cellId = 0.0;
    vec2 nearestCenter = vec2(0.0);
    vec2 nearestGrid = vec2(0.0);

    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec2 neighbor = vec2(float(x), float(y));
        vec2 o = hash2(ip + neighbor);

        vec2 cellWorld = ip + neighbor + o;
        vec2 toMouse = cellWorld - mouse;
        float mouseDist = length(toMouse);
        float push = uInfluence * smoothstep(5.0, 0.0, mouseDist) * 0.2;
        o += normalize(toMouse + 0.001) * push;

        vec2 diff = neighbor + o - fp;
        float dist = length(diff);

        if (dist < d1) {
          d2 = d1;
          d1 = dist;
          cellId = dot(ip + neighbor, vec2(7.0, 113.0));
          nearestCenter = ip + neighbor + o;
          nearestGrid = ip + neighbor;
        } else if (dist < d2) {
          d2 = dist;
        }
      }
    }

    float f1 = d1;
    float f2 = d2;
    float edge = smoothstep(0.06, 0.10, f2 - f1);

    vec3 white = uInvert > 0.5 ? uBotColor : uTopColor;
    vec3 shadow = vec3(0.75, 0.75, 0.77);
    vec3 silver = mix(shadow, white, 0.5);
    vec3 highlight = white;

    float envAngle = atan(f2 - f1, f1) + uv.y * 3.0;
    float envReflect = smoothstep(-0.1, 0.1, sin(envAngle * 4.0));

    float spec = pow(max(0.0, 1.0 - f1 * 3.0), 6.0);
    float fresnel = pow(1.0 - edge, 2.0);

    float distToMouse = distance(vUv, uMouse);
    float focusRadius = 0.42;
    float focus = uInfluence * (1.0 - smoothstep(0.0, focusRadius, distToMouse));

    vec2 cellCanvasUv = nearestCenter / (uScale * vec2(aspect, 1.0));
    cellCanvasUv.y = 1.0 - cellCanvasUv.y;
    vec2 texUv = cellCanvasUv;
    if (uCoverFit > 0.5) {
      if (uImageAspect > aspect) {
        texUv.x = (cellCanvasUv.x - 0.5) * (aspect / uImageAspect) + 0.5;
      } else {
        texUv.y = 1.0 - (1.0 - cellCanvasUv.y) * (uImageAspect / aspect);
      }
    } else {
      if (uImageAspect > aspect) {
        texUv.y = (cellCanvasUv.y - 0.5) * (uImageAspect / aspect) + 0.5;
      } else {
        texUv.x = (cellCanvasUv.x - 0.5) * (aspect / uImageAspect) + 0.5;
      }
    }
    bool insideImage = uHasImage > 0.5
                       && texUv.x >= 0.0 && texUv.x <= 1.0
                       && texUv.y >= 0.0 && texUv.y <= 1.0;

    vec3 base;
    if (insideImage) {
      vec3 cellSample = texture2D(uImage, texUv).rgb;
      vec3 blended = cellSample;

      if (focus > 0.001) {
        vec2 fragTexUv = vUv;
        if (uCoverFit > 0.5) {
          if (uImageAspect > aspect) {
            fragTexUv.x = (vUv.x - 0.5) * (aspect / uImageAspect) + 0.5;
          } else {
            fragTexUv.y = 1.0 - (1.0 - vUv.y) * (uImageAspect / aspect);
          }
        } else {
          if (uImageAspect > aspect) {
            fragTexUv.y = (vUv.y - 0.5) * (uImageAspect / aspect) + 0.5;
          } else {
            fragTexUv.x = (vUv.x - 0.5) * (aspect / uImageAspect) + 0.5;
          }
        }
        vec3 sharpSample = texture2D(uImage, fragTexUv).rgb;
        blended = mix(cellSample, sharpSample, focus);
      }

      base = blended;
    } else {
      base = mix(shadow, silver, edge);
      base = mix(base, highlight, envReflect * 0.4);
      base += spec * highlight * 0.5;
      base += fresnel * silver * 0.2;
    }

    if (uLetters > 0.5) {
      vec2 cellLetterUv = nearestCenter / uScale;
      float letterX = 0.12 * aspect;
      float letterSpacing = 0.22;
      float letterStart = 0.5 - 1.5 * letterSpacing;
      float letterScale = 6.0;

      float cellSd = 1e5;
      vec2 clp;
      clp = (cellLetterUv - vec2(letterX, letterStart)) * vec2(letterScale, -letterScale);
      cellSd = min(cellSd, letterS(clp));
      clp = (cellLetterUv - vec2(letterX, letterStart + letterSpacing)) * vec2(letterScale, -letterScale);
      cellSd = min(cellSd, letterE(clp));
      clp = (cellLetterUv - vec2(letterX, letterStart + 2.0 * letterSpacing)) * vec2(letterScale, -letterScale);
      cellSd = min(cellSd, letterL(clp));
      clp = (cellLetterUv - vec2(letterX, letterStart + 3.0 * letterSpacing)) * vec2(letterScale, -letterScale);
      cellSd = min(cellSd, letterF(clp));

      if (cellSd < 0.0) {
        base = white;
      }
    }

    float strokeD = f2 - f1;
    float strokeW = fwidth(strokeD);
    float edgeLine = (1.0 - smoothstep(0.05 - strokeW, 0.05 + strokeW, strokeD)) * (1.0 - focus);
    base = mix(base, vec3(0.0), edgeLine);

    // Grayscale (luminance) output — voronoi reads as black-and-white
    // mosaic regardless of the source image's color palette.
    float gray = dot(base, vec3(0.2126, 0.7152, 0.0722));
    // Fade the rim to the page's --black (not pure black) so the image
    // dissolves into the body background instead of sitting on a true-black
    // halo. Ramp spans the outer ~12% of the canvas.
    vec2 distToEdge = min(vUv, 1.0 - vUv);
    float edgeFade = smoothstep(0.0, 0.12, min(distToEdge.x, distToEdge.y));
    gl_FragColor = vec4(mix(uEdgeColor, vec3(gray), edgeFade), 1.0);
  }
`;

export function createVoronoi(gl: WebGLRenderingContext, options: VoronoiStyle) {
  const { invert, showLetters, fit, whiteColor, blackColor } = options;
  gl.getExtension('OES_standard_derivatives');
  const topColor = invert ? blackColor : whiteColor;
  const botColor = invert ? whiteColor : blackColor;

  const vert = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
  const frag = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
  if (!vert || !frag) return null;

  const program = gl.createProgram();
  gl.attachShader(program, vert);
  gl.attachShader(program, frag);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error('Program link error:', gl.getProgramInfoLog(program));
    return null;
  }
  gl.useProgram(program);

  const quad = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, quad, gl.STATIC_DRAW);
  const aPosition = gl.getAttribLocation(program, 'aPosition');
  gl.enableVertexAttribArray(aPosition);
  gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 0, 0);

  const uInvert = gl.getUniformLocation(program, 'uInvert');
  const uInfluence = gl.getUniformLocation(program, 'uInfluence');
  const uResolution = gl.getUniformLocation(program, 'uResolution');
  const uMouse = gl.getUniformLocation(program, 'uMouse');
  const uTopColor = gl.getUniformLocation(program, 'uTopColor');
  const uBotColor = gl.getUniformLocation(program, 'uBotColor');
  const uScale = gl.getUniformLocation(program, 'uScale');
  const uImage = gl.getUniformLocation(program, 'uImage');
  const uHasImage = gl.getUniformLocation(program, 'uHasImage');
  const uImageAspect = gl.getUniformLocation(program, 'uImageAspect');
  const uLetters = gl.getUniformLocation(program, 'uLetters');
  const uCoverFit = gl.getUniformLocation(program, 'uCoverFit');
  const uEdgeColor = gl.getUniformLocation(program, 'uEdgeColor');

  gl.uniform1f(uInvert, invert ? 1.0 : 0.0);
  gl.uniform3fv(uTopColor, topColor);
  gl.uniform3fv(uBotColor, botColor);
  gl.uniform1i(uImage, 0);
  gl.uniform1f(uHasImage, 0.0);
  gl.uniform1f(uImageAspect, 1.0);
  gl.uniform1f(uLetters, showLetters ? 1.0 : 0.0);
  gl.uniform1f(uCoverFit, fit === 'cover' ? 1.0 : 0.0);
  gl.uniform3fv(uEdgeColor, blackColor);

  let texture: WebGLTexture | null = null;

  return {
    upload(img: HTMLImageElement | ImageBitmap) {
      texture = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        1,
        1,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        new Uint8Array([0, 0, 0, 0]),
      );
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      // Worker bitmaps are already flipped during decode.
      gl.pixelStorei(
        gl.UNPACK_FLIP_Y_WEBGL,
        typeof ImageBitmap === 'undefined' || !(img instanceof ImageBitmap),
      );
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.uniform1f(uImageAspect, img.width / img.height);
      gl.uniform1f(uHasImage, 1.0);
    },
    draw({ width, height, scale, influence, x, y }: VoronoiFrame) {
      if (gl.canvas.width !== width) gl.canvas.width = width;
      if (gl.canvas.height !== height) gl.canvas.height = height;
      gl.viewport(0, 0, width, height);
      gl.uniform2f(uResolution, width, height);
      gl.uniform1f(uScale, scale);
      gl.uniform1f(uInfluence, influence);
      gl.uniform2f(uMouse, x, y);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    dispose() {
      gl.deleteProgram(program);
      gl.deleteShader(vert);
      gl.deleteShader(frag);
      gl.deleteBuffer(buf);
      if (texture) gl.deleteTexture(texture);
    },
  };
}
