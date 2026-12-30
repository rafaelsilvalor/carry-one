import type { WaterColors } from '../theme/format';

/** A ring that spreads over the water, from a place on the screen given from 0 to 1. */
export interface Ring {
  x: number;
  y: number;
  power: number;
  /** In seconds. */
  age: number;
}

export interface WaterFrame {
  seconds: number;
  colors: WaterColors;
  ring: Ring | null;
}

/** After this, a ring can no longer be seen. */
export const ringSeconds = 2.5;

const vertex = `attribute vec2 corner; varying vec2 at;
void main() { at = corner * 0.5 + 0.5; gl_Position = vec4(corner, 0.0, 1.0); }`;

const fragment = `precision highp float;
varying vec2 at;
uniform float time, wide, ringAge, ringPower;
uniform vec2 ringAt;
uniform vec3 top, middle, bottom;

// Light through waves: lines that bend each other, brightest where they cross.
float light(vec2 p, float t) {
  float sum = 0.0;
  for (int i = 0; i < 3; i++) {
    float n = float(i);
    p += 0.6 * vec2(sin(p.y * 1.4 + t * (0.7 + n * 0.2) + n * 2.0), cos(p.x * 1.2 - t * (0.5 + n * 0.25) + n));
    sum += 1.0 - abs(sin(p.x * 1.1 + p.y * (0.8 - n * 0.7) + n * 1.7));
  }
  return pow(sum / 3.0, 5.0);
}

void main() {
  vec2 p = vec2(at.x * wide, at.y);
  vec2 away = p - vec2(ringAt.x * wide, ringAt.y);
  float far = length(away);
  // Not pow, which has no answer for a negative number.
  float late = (far - ringAge * 1.5) * 5.0;
  float edge = exp(-late * late) * ringPower * exp(-ringAge * 1.1);
  p += away / (far + 0.0001) * edge * 0.07;
  // The same lean as the bands.
  vec2 leaning = vec2(p.x - 0.3 * p.y, p.y - 0.176 * p.x);
  float depth = clamp(1.0 - p.y, 0.0, 1.0);
  vec3 color = depth < 0.55 ? mix(top, middle, depth / 0.55) : mix(middle, bottom, (depth - 0.55) / 0.45);
  color += vec3(0.45, 0.8, 1.0) * light(leaning * vec2(4.0, 8.0) + vec2(time * 0.08, 0.0), time * 0.42) * 0.55 * (1.0 - depth * 0.7);
  float rays = sin(leaning.x * 9.0 + time * 0.22) * sin(leaning.x * 23.0 - time * 0.13);
  color += vec3(0.4, 0.75, 1.0) * max(rays, 0.0) * 0.13 * (1.0 - depth);
  color += vec3(0.6, 0.92, 1.0) * edge * 0.55;
  gl_FragColor = vec4(color, 1.0);
}`;

const uniforms = ['time', 'wide', 'ringAge', 'ringPower', 'ringAt', 'top', 'middle', 'bottom'] as const;

const channels = (color: string) => [1, 3, 5].map((start) => parseInt(color.slice(start, start + 2), 16) / 255);

/** `null` where the browser has no WebGL: the page then shows the still colors that CSS puts behind it. */
export function paintWater(canvas: HTMLCanvasElement): ((frame: WaterFrame) => void) | null {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false });
  if (gl === null) return null;
  const program = gl.createProgram();
  for (const [kind, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(kind);
    if (shader === null) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, 'corner');
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  // One triangle larger than the screen.
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const place = Object.fromEntries(uniforms.map((name) => [name, gl.getUniformLocation(program, name)]));
  const place3 = (name: 'top' | 'middle' | 'bottom', color: string) => gl.uniform3fv(place[name] ?? null, channels(color));

  return ({ seconds, colors, ring }) => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform1f(place.time ?? null, seconds);
    gl.uniform1f(place.wide ?? null, canvas.width / canvas.height);
    gl.uniform1f(place.ringAge ?? null, ring?.age ?? 0);
    gl.uniform1f(place.ringPower ?? null, ring?.power ?? 0);
    gl.uniform2f(place.ringAt ?? null, ring?.x ?? 0, 1 - (ring?.y ?? 0));
    place3('top', colors.top);
    place3('middle', colors.middle);
    place3('bottom', colors.bottom);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}
