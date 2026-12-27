import { HeroGeometry, STREET_PIECES, riseAtD } from "./nocheVivaSpec";

export interface StreetRenderer {
  render: (
    geo: HeroGeometry,
    pieceOffsets: Record<string, number>,
    pan: number,
    nightAmount: number
  ) => void;
  resize: (W: number, H: number, dpr: number) => void;
  dispose: () => void;
  mode: "webgl2" | "canvas-fallback";
}

const VERTEX_SHADER = `#version 300 es
in vec2 a_uv;
uniform vec2 u_resolution;
uniform vec3 u_plate;
uniform float u_pieceOffset;
uniform float u_pan;
out vec2 v_uv;

void main() {
  float W = u_resolution.x;
  float H = u_resolution.y;
  float px = u_plate.x;
  float pw = u_plate.y;
  float ph = u_plate.z;

  float xf = px + a_uv.x * pw;
  float refW = max(W, H * 1.506);
  float d = (xf - W * 0.5) / refW;
  float r = min(0.32, 0.022 + 1.02 * pow(abs(d), 1.5));
  float x = xf + u_pieceOffset;
  float y = a_uv.y * ph - u_pan * r * H;

  float clipX = (x / W) * 2.0 - 1.0;
  float clipY = 1.0 - (y / H) * 2.0;
  gl_Position = vec4(clipX, clipY, 0.0, 1.0);
  v_uv = a_uv;
}
`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_dayTex;
uniform sampler2D u_nightTex;
uniform float u_nightAmount;
out vec4 outColor;

float mirror01(float x) {
  float t = mod(x, 2.0);
  return t > 1.0 ? 2.0 - t : t;
}

void main() {
  float u = mirror01(v_uv.x);
  float v = clamp(v_uv.y, 0.0, 1.0);
  vec4 day = texture(u_dayTex, vec2(u, v));
  float uNight = clamp(u + 0.0016 * clamp((0.87 - u) / 0.37, 0.0, 1.0), 0.0, 1.0);
  vec4 night = texture(u_nightTex, vec2(uNight, v));
  outColor = mix(day, night, u_nightAmount);
}
`;

function compileShader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("Failed to allocate WebGL2 shader");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`WebGL2 shader compile error: ${info}`);
  }
  return shader;
}

function createProgram(gl: WebGL2RenderingContext): WebGLProgram {
  const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
  const program = gl.createProgram();
  if (!program) throw new Error("Failed to allocate WebGL2 program");
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(program);
    gl.deleteProgram(program);
    throw new Error(`WebGL2 program link error: ${info}`);
  }
  return program;
}

function createTexture(gl: WebGL2RenderingContext, img: HTMLImageElement): WebGLTexture {
  const tex = gl.createTexture();
  if (!tex) throw new Error("Failed to create WebGL2 texture");
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);
  return tex;
}

function createStripGeometry(uStart: number, uEnd: number, cols = 48): Float32Array {
  // 48 columns x 2 rows => (cols + 1) * 2 vertices
  const verts = new Float32Array((cols + 1) * 2 * 2);
  let ptr = 0;
  for (let i = 0; i <= cols; i++) {
    const t = i / cols;
    const u = uStart + (uEnd - uStart) * t;
    verts[ptr++] = u;
    verts[ptr++] = 0;
    verts[ptr++] = u;
    verts[ptr++] = 1;
  }
  return verts;
}

function createWebGL2Renderer(
  container: HTMLElement,
  dayImg: HTMLImageElement,
  nightImg: HTMLImageElement,
  W: number,
  H: number,
  dpr: number,
  onContextLost?: () => void
): StreetRenderer | null {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: true,
    powerPreference: "high-performance",
  });
  if (!gl) return null;

  let disposed = false;
  const handleContextLost = (event: Event) => {
    event.preventDefault();
    if (!disposed) {
      onContextLost?.();
    }
  };
  canvas.addEventListener("webglcontextlost", handleContextLost, false);

  container.innerHTML = "";
  container.appendChild(canvas);

  const scale = Math.min(dpr || 1, 2);
  canvas.width = Math.max(1, Math.round(W * scale));
  canvas.height = Math.max(1, Math.round(H * scale));

  const program = createProgram(gl);
  const aUv = gl.getAttribLocation(program, "a_uv");
  const uResolution = gl.getUniformLocation(program, "u_resolution");
  const uPlate = gl.getUniformLocation(program, "u_plate");
  const uPieceOffset = gl.getUniformLocation(program, "u_pieceOffset");
  const uPan = gl.getUniformLocation(program, "u_pan");
  const uDayTex = gl.getUniformLocation(program, "u_dayTex");
  const uNightTex = gl.getUniformLocation(program, "u_nightTex");
  const uNightAmount = gl.getUniformLocation(program, "u_nightAmount");

  const dayTex = createTexture(gl, dayImg);
  const nightTex = createTexture(gl, nightImg);

  const meshes = STREET_PIECES.map((spec) => {
    const vao = gl.createVertexArray();
    const vbo = gl.createBuffer();
    const data = createStripGeometry(spec.uStart, spec.uEnd, 48);
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(aUv);
    gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    return { spec, vao, vbo, count: (48 + 1) * 2 };
  });

  return {
    mode: "webgl2",
    resize: (newW: number, newH: number, newDpr: number) => {
      const s = Math.min(newDpr || 1, 2);
      canvas.width = Math.max(1, Math.round(newW * s));
      canvas.height = Math.max(1, Math.round(newH * s));
    },
    render: (geo, pieceOffsets, pan, nightAmount) => {
      if (disposed || gl.isContextLost()) return;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      gl.useProgram(program);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, dayTex);
      gl.uniform1i(uDayTex, 0);

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, nightTex);
      gl.uniform1i(uNightTex, 1);

      gl.uniform2f(uResolution, geo.W, geo.H);
      gl.uniform3f(uPlate, geo.px, geo.pw, geo.ph);
      gl.uniform1f(uPan, pan);
      gl.uniform1f(uNightAmount, nightAmount);

      for (const mesh of meshes) {
        gl.uniform1f(uPieceOffset, pieceOffsets[mesh.spec.id] ?? 0);
        gl.bindVertexArray(mesh.vao);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, mesh.count);
      }
      gl.bindVertexArray(null);
    },
    dispose: () => {
      disposed = true;
      canvas.removeEventListener("webglcontextlost", handleContextLost, false);
      meshes.forEach((m) => {
        if (m.vao) gl.deleteVertexArray(m.vao);
        if (m.vbo) gl.deleteBuffer(m.vbo);
      });
      gl.deleteTexture(dayTex);
      gl.deleteTexture(nightTex);
      gl.deleteProgram(program);
      if (canvas.parentNode === container) container.removeChild(canvas);
    },
  };
}

function drawMirroredImageToCanvas(
  canvas: HTMLCanvasElement,
  img: HTMLImageElement,
  uStart: number,
  uEnd: number,
  pw: number,
  ph: number,
  dpr: number,
  nightShift: boolean
) {
  const scale = Math.min(dpr || 1, 2);
  const wCss = Math.max(1, (uEnd - uStart) * pw);
  canvas.width = Math.max(1, Math.round(wCss * scale));
  canvas.height = Math.max(1, Math.round(ph * scale));
  canvas.style.width = `${wCss}px`;
  canvas.style.height = `${ph}px`;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);

  const imgW = img.naturalWidth || 1;
  const imgH = img.naturalHeight || 1;
  const baseLeft = -uStart * pw;
  const shiftPx = nightShift ? 0.0016 * pw : 0;

  // Main segment [0, 1]
  ctx.drawImage(img, 0, 0, imgW, imgH, baseLeft - shiftPx, 0, pw, ph);

  // Mirrored left extension if uStart < 0
  if (uStart < 0) {
    ctx.save();
    ctx.translate(baseLeft, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(img, 0, 0, imgW, imgH, 0, 0, pw, ph);
    ctx.restore();
  }

  // Mirrored right extension if uEnd > 1
  if (uEnd > 1) {
    ctx.save();
    ctx.translate(baseLeft + pw * 2, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(img, 0, 0, imgW, imgH, 0, 0, pw, ph);
    ctx.restore();
  }
}

export function createCanvasFallbackRenderer(
  container: HTMLElement,
  dayImg: HTMLImageElement,
  nightImg: HTMLImageElement,
  geo: HeroGeometry,
  dpr: number
): StreetRenderer {
  container.innerHTML = "";

  const items = STREET_PIECES.map((spec) => {
    const wrapper = document.createElement("div");
    wrapper.className = "nv-fallback-piece";

    const dayCanvas = document.createElement("canvas");
    const nightCanvas = document.createElement("canvas");
    nightCanvas.style.opacity = "0";

    wrapper.appendChild(dayCanvas);
    wrapper.appendChild(nightCanvas);
    container.appendChild(wrapper);

    return { spec, wrapper, dayCanvas, nightCanvas };
  });

  const paintAll = (g: HeroGeometry, scaleDpr: number) => {
    for (const item of items) {
      const wCss = (item.spec.uEnd - item.spec.uStart) * g.pw;
      item.wrapper.style.left = `${g.px + item.spec.uStart * g.pw}px`;
      item.wrapper.style.width = `${wCss}px`;
      item.wrapper.style.height = `${g.ph}px`;
      drawMirroredImageToCanvas(item.dayCanvas, dayImg, item.spec.uStart, item.spec.uEnd, g.pw, g.ph, scaleDpr, false);
      drawMirroredImageToCanvas(item.nightCanvas, nightImg, item.spec.uStart, item.spec.uEnd, g.pw, g.ph, scaleDpr, true);
    }
  };

  paintAll(geo, dpr);
  let lastPw = geo.pw;
  let lastPh = geo.ph;

  return {
    mode: "canvas-fallback",
    resize: () => {
      // Repaint happens cleanly when render sees pw/ph changed
    },
    render: (g, pieceOffsets, pan, nightAmount) => {
      if (Math.abs(g.pw - lastPw) > 0.5 || Math.abs(g.ph - lastPh) > 0.5) {
        paintAll(g, window.devicePixelRatio || 1);
        lastPw = g.pw;
        lastPh = g.ph;
      }
      for (const item of items) {
        const xfCenter = g.px + ((item.spec.u0 + item.spec.u1) * 0.5) * g.pw;
        const refW = Math.max(g.W, g.H * 1.506);
        const d = (xfCenter - g.W * 0.5) / refW;
        const r = riseAtD(d);
        const offsetX = pieceOffsets[item.spec.id] ?? 0;
        const riseY = -pan * r * g.H;
        item.wrapper.style.transform = `translate3d(${offsetX}px, ${riseY}px, 0)`;
        item.nightCanvas.style.opacity = String(nightAmount);
      }
    },
    dispose: () => {
      container.innerHTML = "";
    },
  };
}

export function createStreetRenderer(
  container: HTMLElement,
  dayImg: HTMLImageElement,
  nightImg: HTMLImageElement,
  geo: HeroGeometry,
  dpr: number,
  onContextLost?: () => void
): StreetRenderer {
  try {
    const webgl = createWebGL2Renderer(
      container,
      dayImg,
      nightImg,
      geo.W,
      geo.H,
      dpr,
      onContextLost
    );
    if (webgl) return webgl;
  } catch (err) {
    console.warn("WebGL2 renderer unavailable, falling back to 2D piece canvases:", err);
  }
  return createCanvasFallbackRenderer(container, dayImg, nightImg, geo, dpr);
}
