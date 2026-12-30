/*
 * Luminous Meridian — Static Silver & Gold Ambient Animation
 * Layer 1: WebGL GLSL silk-wave & luminous orbital aura shader (with Canvas 2D fallback)
 * Layer 2: 3D-projected breathing silver & gold meridian rings, orbital dot sphere, and starlight motes
 */
(function () {
  'use strict';

  const shaderCanvas = document.getElementById('ambient-shader');
  const particleCanvas = document.getElementById('particle-field');
  if (!shaderCanvas || !particleCanvas) return;

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reducedMotion = reducedMotionQuery.matches;

  const state = {
    width: window.innerWidth,
    height: window.innerHeight,
    dpr: Math.min(window.devicePixelRatio || 1, 2),
    pointerX: 0,
    pointerY: 0,
    targetPointerX: 0,
    targetPointerY: 0,
    pointerActive: 0,
    pulseOriginX: 0.5,
    pulseOriginY: 0.5,
    pulseAge: 99,
    startTime: performance.now(),
    rafId: null,
  };

  /* --------------------------------------------------------------------------
   * Layer 1: WebGL Flowing Metallic Silk & Orbital Light Field Shader
   * -------------------------------------------------------------------------- */
  const VERTEX_SHADER = `
    attribute vec2 aPosition;
    varying vec2 vUv;
    void main() {
      vUv = aPosition * 0.5 + 0.5;
      gl_Position = vec4(aPosition, 0.0, 1.0);
    }
  `;

  const FRAGMENT_SHADER = `
    precision highp float;

    varying vec2 vUv;
    uniform vec2 uResolution;
    uniform float uTime;
    uniform vec2 uPointer;
    uniform float uPointerActive;
    uniform vec2 uPulseOrigin;
    uniform float uPulseAge;

    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
        u.y
      );
    }

    float fbm(vec2 p) {
      float v = 0.0;
      float a = 0.5;
      mat2 rot = mat2(0.82, -0.57, 0.57, 0.82);
      for (int i = 0; i < 4; i++) {
        v += a * noise(p);
        p = rot * p * 1.92 + vec2(7.3, 4.1);
        a *= 0.5;
      }
      return v;
    }

    void main() {
      vec2 uv = vUv;
      float aspect = uResolution.x / max(uResolution.y, 1.0);
      vec2 p = (uv - 0.5) * vec2(aspect, 1.0);

      float t = uTime * 0.14;

      // Subtle liquid attraction toward pointer
      vec2 ptr = uPointer * vec2(aspect * 0.5, 0.5);
      vec2 toPtr = p - ptr;
      float ptrDist = length(toPtr);
      vec2 pWarped = p - toPtr * exp(-ptrDist * 2.4) * 0.09 * uPointerActive;

      // Broad, flowing diagonal silk currents (low-frequency for luminous satin folds)
      float flowA = fbm(pWarped * 1.05 + vec2(t * 0.42, -t * 0.28));
      float flowB = fbm(pWarped * 1.35 + vec2(-t * 0.34, t * 0.38) + vec2(flowA * 1.15, -flowA * 0.85));

      // Sweeping silky light sheets
      float waveSilver = 0.5 + 0.5 * sin(pWarped.x * 2.35 - pWarped.y * 1.65 + flowA * 3.1 - t * 0.9);
      float waveGold   = 0.5 + 0.5 * sin(pWarped.x * 1.85 + pWarped.y * 2.15 + flowB * 3.4 + t * 0.72);

      float silkSilver = pow(waveSilver, 3.2) * smoothstep(0.24, 0.88, flowA);
      float silkGold   = pow(waveGold, 3.6)   * smoothstep(0.28, 0.90, flowB);

      // Sculpted elliptical orbital aura framing the centered statement
      vec2 ellip = pWarped * vec2(0.76, 1.06);
      float r = length(ellip);
      float angle = atan(ellip.y, ellip.x);

      // Soft dual harmonic luminous rings (reminiscent of orbital light optics)
      float ringDist1 = abs(r - (0.375 + 0.025 * sin(angle * 2.0 + t * 1.1)));
      float ringDist2 = abs(r - (0.435 + 0.030 * cos(angle * 3.0 - t * 0.85)));
      float ringGlow1 = exp(-pow(ringDist1 / 0.085, 2.0));
      float ringGlow2 = exp(-pow(ringDist2 / 0.115, 2.0));
      float fineRing  = exp(-pow(ringDist1 / 0.011, 2.0)) * 0.42;

      // Rotating directional sheen around the orbital rings (gold opposing silver)
      float goldArc   = pow(0.5 + 0.5 * cos(angle - t * 0.75 + 0.55), 1.8);
      float silverArc = pow(0.5 + 0.5 * cos(angle - t * 0.75 + 3.69), 1.8);

      // Click/tap radial golden light wave
      vec2 pulsePos = (uPulseOrigin - 0.5) * vec2(aspect, 1.0);
      float pulseDist = length(p - pulsePos);
      float pulseFront = uPulseAge * 0.58;
      float pulseBand = exp(-pow((pulseDist - pulseFront) / 0.065, 2.0)) * exp(-uPulseAge * 0.9);

      // Refined obsidian, brushed platinum/silver, and warm champagne gold
      vec3 obsidian      = vec3(0.030, 0.033, 0.043);
      vec3 charcoal      = vec3(0.068, 0.075, 0.095);
      vec3 silverCool    = vec3(0.76, 0.81, 0.89);
      vec3 silverBright  = vec3(0.93, 0.95, 0.99);
      vec3 goldWarm      = vec3(0.79, 0.61, 0.28);
      vec3 goldChampagne = vec3(0.97, 0.86, 0.58);

      vec3 col = mix(obsidian, charcoal, smoothstep(1.15, 0.15, r) * (0.45 + 0.35 * flowB));

      // Silk light curtains across the atmospheric backdrop
      col += mix(silverCool, silverBright, flowB) * silkSilver * 0.15;
      col += mix(goldWarm, goldChampagne, flowA)  * silkGold   * 0.17;

      // Orbital luminous aura framing the center
      col += mix(goldWarm, goldChampagne, 0.45) * ringGlow1 * (0.09 + 0.18 * goldArc);
      col += mix(silverCool, silverBright, 0.4) * ringGlow2 * (0.08 + 0.15 * silverArc);
      col += mix(silverBright, goldChampagne, goldArc) * fineRing * (0.28 + 0.52 * (goldArc + silverArc * 0.6));

      // Subtle pointer glow
      float ptrBloom = exp(-ptrDist * 3.4) * 0.11 * uPointerActive;
      col += mix(silverBright, goldChampagne, 0.58) * ptrBloom;

      // Click/tap pulse glow
      col += goldChampagne * pulseBand * 0.26;

      // Atmospheric perimeter vignette
      float vignette = smoothstep(1.42, 0.26, length(p));
      col *= (0.52 + 0.48 * vignette);

      // Filmic dither eliminates 8-bit banding
      float grain = (hash(gl_FragCoord.xy + fract(uTime * 19.7)) - 0.5) * 0.011;
      col = max(col + grain, 0.0);

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  function createWebGLRenderer(canvas) {
    const gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    if (!gl) return null;

    function compile(type, src) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    }

    const vs = compile(gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) return null;

    const program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const aPos = gl.getAttribLocation(program, 'aPosition');
    const uResolution = gl.getUniformLocation(program, 'uResolution');
    const uTime = gl.getUniformLocation(program, 'uTime');
    const uPointer = gl.getUniformLocation(program, 'uPointer');
    const uPointerActive = gl.getUniformLocation(program, 'uPointerActive');
    const uPulseOrigin = gl.getUniformLocation(program, 'uPulseOrigin');
    const uPulseAge = gl.getUniformLocation(program, 'uPulseAge');

    return {
      resize(w, h, dpr) {
        const scale = Math.min(dpr, 1.5);
        canvas.width = Math.max(1, Math.floor(w * scale));
        canvas.height = Math.max(1, Math.floor(h * scale));
        gl.viewport(0, 0, canvas.width, canvas.height);
      },
      render(elapsedSec) {
        gl.useProgram(program);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.enableVertexAttribArray(aPos);
        gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

        gl.uniform2f(uResolution, canvas.width, canvas.height);
        gl.uniform1f(uTime, elapsedSec);
        gl.uniform2f(uPointer, state.pointerX, state.pointerY);
        gl.uniform1f(uPointerActive, state.pointerActive);
        gl.uniform2f(uPulseOrigin, state.pulseOriginX, 1.0 - state.pulseOriginY);
        gl.uniform1f(uPulseAge, state.pulseAge);

        gl.drawArrays(gl.TRIANGLES, 0, 6);
      },
    };
  }

  /* Canvas 2D atmospheric fallback when WebGL is unavailable */
  function createFallbackBackdrop(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    return {
      resize(w, h, dpr) {
        canvas.width = Math.max(1, Math.floor(w * dpr));
        canvas.height = Math.max(1, Math.floor(h * dpr));
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      },
      render(elapsedSec) {
        const w = state.width;
        const h = state.height;
        const minDim = Math.min(w, h);
        ctx.fillStyle = '#08090d';
        ctx.fillRect(0, 0, w, h);

        const cx = w * 0.5;
        const cy = h * 0.5;

        const gGold = ctx.createRadialGradient(
          cx + Math.cos(elapsedSec * 0.16) * minDim * 0.22,
          cy + Math.sin(elapsedSec * 0.14) * minDim * 0.16,
          minDim * 0.04,
          cx,
          cy,
          minDim * 0.68
        );
        gGold.addColorStop(0, 'rgba(236, 200, 120, 0.18)');
        gGold.addColorStop(0.55, 'rgba(186, 144, 62, 0.06)');
        gGold.addColorStop(1, 'rgba(8, 9, 13, 0)');
        ctx.fillStyle = gGold;
        ctx.fillRect(0, 0, w, h);

        const gSilver = ctx.createRadialGradient(
          cx - Math.cos(elapsedSec * 0.14) * minDim * 0.24,
          cy - Math.sin(elapsedSec * 0.17) * minDim * 0.18,
          minDim * 0.04,
          cx,
          cy,
          minDim * 0.74
        );
        gSilver.addColorStop(0, 'rgba(216, 226, 240, 0.16)');
        gSilver.addColorStop(0.5, 'rgba(150, 166, 189, 0.05)');
        gSilver.addColorStop(1, 'rgba(8, 9, 13, 0)');
        ctx.fillStyle = gSilver;
        ctx.fillRect(0, 0, w, h);
      },
    };
  }

  /* --------------------------------------------------------------------------
   * Layer 2: 3D-Projected Silver & Gold Meridian Rings, Dot Lattice & Dust
   * -------------------------------------------------------------------------- */
  const pCtx = particleCanvas.getContext('2d');

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const rand = mulberry32(20261230);

  // 1) Breathing 3D Fibonacci dot sphere / torus harmonic shell
  const ORBIT_COUNT = 260;
  const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
  const orbitalNodes = [];

  for (let i = 0; i < ORBIT_COUNT; i++) {
    const t = (i + 0.5) / ORBIT_COUNT;
    const y = 1 - 2 * t;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = GOLDEN_ANGLE * i;

    const sx = Math.cos(theta) * r;
    const sy = y;
    const sz = Math.sin(theta) * r;

    // Secondary harmonic orbital ribbon coordinates for organic Perplexity-style morphing
    const ringAngle = (i / ORBIT_COUNT) * Math.PI * 2 * 2;
    const tubeAngle = (i / ORBIT_COUNT) * Math.PI * 2 * 13;
    const majorR = 1.04;
    const minorR = 0.22;
    const tx = (majorR + minorR * Math.cos(tubeAngle)) * Math.cos(ringAngle);
    const ty = minorR * Math.sin(tubeAngle) * 1.45;
    const tz = (majorR + minorR * Math.cos(tubeAngle)) * Math.sin(ringAngle);

    const isGold = i % 9 === 0 || i % 9 === 4 || rand() < 0.14;
    const baseSize = isGold ? 1.25 + rand() * 1.25 : 0.95 + rand() * 1.05;

    orbitalNodes.push({
      sx,
      sy,
      sz,
      tx,
      ty,
      tz,
      isGold,
      baseSize,
      phase: rand() * Math.PI * 2,
      twinkleSpeed: 0.75 + rand() * 1.15,
      layer: 0.86 + rand() * 0.34,
    });
  }

  // 2) Two precision meridian rings (one sterling silver, one champagne gold)
  const RING_DOTS = 72;
  const meridianRings = [
    {
      radius: 1.14,
      tiltX: 0.58,
      tiltZ: -0.34,
      speed: 0.11,
      isGold: true,
      dots: Array.from({ length: RING_DOTS }, (_, i) => ({
        angle: (i / RING_DOTS) * Math.PI * 2,
        size: i % 6 === 0 ? 1.85 : 1.05,
        phase: i * 0.35,
      })),
    },
    {
      radius: 1.22,
      tiltX: -0.52,
      tiltZ: 0.42,
      speed: -0.085,
      isGold: false,
      dots: Array.from({ length: RING_DOTS }, (_, i) => ({
        angle: (i / RING_DOTS) * Math.PI * 2,
        size: i % 6 === 0 ? 1.65 : 0.95,
        phase: i * 0.42,
      })),
    },
  ];

  // 3) Diagonal luminous starlight motes across full depth plane
  const MOTE_COUNT = 84;
  const driftMotes = [];
  for (let i = 0; i < MOTE_COUNT; i++) {
    const isGold = rand() < 0.44;
    driftMotes.push({
      x: rand(),
      y: rand(),
      depth: 0.3 + rand() * 0.95,
      vx: (0.004 + rand() * 0.008) * (rand() < 0.86 ? 1 : -0.35),
      vy: -(0.003 + rand() * 0.007),
      size: isGold ? 0.95 + rand() * 1.35 : 0.75 + rand() * 1.05,
      isGold,
      phase: rand() * Math.PI * 2,
      twinkleSpeed: 0.65 + rand() * 1.3,
    });
  }

  function resizeParticleCanvas() {
    particleCanvas.width = Math.max(1, Math.floor(state.width * state.dpr));
    particleCanvas.height = Math.max(1, Math.floor(state.height * state.dpr));
    if (pCtx) {
      pCtx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    }
  }

  function project3D(x, y, z, rotY, rotX, rotZ, cx, cy, radius, aspectStretch) {
    const cosY = Math.cos(rotY);
    const sinY = Math.sin(rotY);
    const cosX = Math.cos(rotX);
    const sinX = Math.sin(rotX);
    const cosZ = Math.cos(rotZ);
    const sinZ = Math.sin(rotZ);

    const x1 = x * cosY - z * sinY;
    const z1 = x * sinY + z * cosY;
    const y2 = y * cosX - z1 * sinX;
    const z2 = y * sinX + z1 * cosX;
    const x3 = x1 * cosZ - y2 * sinZ;
    const y3 = x1 * sinZ + y2 * cosZ;

    const perspective = 2.85 / (2.85 - z2 * 0.92);
    return {
      sx: cx + x3 * radius * perspective * aspectStretch,
      sy: cy + y3 * radius * perspective * 0.88,
      z: z2,
      scale: perspective,
    };
  }

  function renderParticles(elapsedSec, dtSec) {
    if (!pCtx) return;

    const w = state.width;
    const h = state.height;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const minDim = Math.min(w, h);
    const isLandscape = w > h;
    const orbitRadius = minDim * (w < 640 ? 0.45 : 0.40);
    const aspectStretch = isLandscape ? 1.28 : 1.02;

    pCtx.clearRect(0, 0, w, h);

    // 1. Subtle precision dot-matrix backdrop framing the atmospheric field
    const gridStep = w < 640 ? 44 : 58;
    const cols = Math.ceil(w / gridStep);
    const rows = Math.ceil(h / gridStep);
    const gridOffsetX = (w - (cols - 1) * gridStep) * 0.5;
    const gridOffsetY = (h - (rows - 1) * gridStep) * 0.5;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const gx = gridOffsetX + c * gridStep;
        const gy = gridOffsetY + r * gridStep;
        const dx = (gx - cx) / (w * 0.5);
        const dy = (gy - cy) / (h * 0.5);
        const dist = Math.sqrt(dx * dx + dy * dy);
        const ringBand = Math.sin(Math.min(1, dist) * Math.PI);
        if (ringBand <= 0.1) continue;

        const wave = 0.5 + 0.5 * Math.sin(gx * 0.0075 - gy * 0.0055 + elapsedSec * 0.55);
        const alpha = ringBand * (0.04 + wave * 0.065);
        pCtx.fillStyle =
          wave > 0.72
            ? `rgba(232, 198, 118, ${alpha.toFixed(3)})`
            : `rgba(202, 213, 228, ${alpha.toFixed(3)})`;
        pCtx.fillRect(gx - 0.65, gy - 0.65, 1.3, 1.3);
      }
    }

    const pulseX = state.pulseOriginX * w;
    const pulseY = state.pulseOriginY * h;
    const pulseFrontPx = state.pulseAge * Math.max(w, h) * 0.54;
    const ptrPxX = cx + state.pointerX * w * 0.5;
    const ptrPxY = cy + state.pointerY * h * 0.5;

    // 2. Sculpted interlocking metallic meridian rings (hairline tracks + orbiting nodes)
    for (let rIdx = 0; rIdx < meridianRings.length; rIdx++) {
      const ring = meridianRings[rIdx];
      const rotY = elapsedSec * ring.speed + state.pointerX * 0.28;
      const rotX = ring.tiltX + Math.sin(elapsedSec * 0.09 + rIdx * 1.7) * 0.12 - state.pointerY * 0.22;
      const rotZ = ring.tiltZ + Math.cos(elapsedSec * 0.07 + rIdx) * 0.08;

      const pts = [];
      for (let i = 0; i < ring.dots.length; i++) {
        const d = ring.dots[i];
        const a = d.angle + elapsedSec * ring.speed * 0.65;
        const x = Math.cos(a) * ring.radius;
        const z = Math.sin(a) * ring.radius;
        const y = Math.sin(a * 2 + elapsedSec * 0.35) * 0.05;
        pts.push(project3D(x, y, z, rotY, rotX, rotZ, cx, cy, orbitRadius, aspectStretch));
      }

      // Draw ultra-fine metallic orbital track connecting ring vertices
      pCtx.lineWidth = 0.85;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        const depthFade = 0.12 + ((a.z + 1.3) / 2.6) * 0.88;
        const trackAlpha = Math.max(0.03, depthFade * (ring.isGold ? 0.16 : 0.14));
        pCtx.strokeStyle = ring.isGold
          ? `rgba(232, 198, 118, ${trackAlpha.toFixed(3)})`
          : `rgba(208, 219, 234, ${trackAlpha.toFixed(3)})`;
        pCtx.beginPath();
        pCtx.moveTo(a.sx, a.sy);
        pCtx.lineTo(b.sx, b.sy);
        pCtx.stroke();
      }

      // Draw jewel-like orbital tick dots on the ring
      for (let i = 0; i < pts.length; i++) {
        const pt = pts[i];
        const dot = ring.dots[i];
        const shimmer = 0.62 + 0.38 * Math.sin(elapsedSec * 1.1 + dot.phase);
        const depthAlpha = 0.16 + ((pt.z + 1.3) / 2.6) * 0.72;
        const alpha = Math.min(0.92, depthAlpha * shimmer);
        const rad = dot.size * pt.scale;

        if (i % 6 === 0 && pt.z > 0.1) {
          const halo = pCtx.createRadialGradient(pt.sx, pt.sy, 0, pt.sx, pt.sy, rad * 4.5);
          if (ring.isGold) {
            halo.addColorStop(0, `rgba(248, 224, 160, ${(alpha * 0.42).toFixed(3)})`);
            halo.addColorStop(1, 'rgba(214, 169, 76, 0)');
          } else {
            halo.addColorStop(0, `rgba(235, 242, 252, ${(alpha * 0.32).toFixed(3)})`);
            halo.addColorStop(1, 'rgba(180, 196, 216, 0)');
          }
          pCtx.fillStyle = halo;
          pCtx.beginPath();
          pCtx.arc(pt.sx, pt.sy, rad * 4.5, 0, Math.PI * 2);
          pCtx.fill();
        }

        pCtx.fillStyle = ring.isGold
          ? `rgba(245, 220, 152, ${alpha.toFixed(3)})`
          : `rgba(228, 236, 246, ${alpha.toFixed(3)})`;
        pCtx.beginPath();
        pCtx.arc(pt.sx, pt.sy, rad, 0, Math.PI * 2);
        pCtx.fill();
      }
    }

    // 3. Breathing 3D Fibonacci orbital particle lattice
    const morph = 0.5 - 0.5 * Math.cos(elapsedSec * 0.13);
    const rotY = elapsedSec * 0.085 + state.pointerX * 0.34;
    const rotX = 0.28 + Math.sin(elapsedSec * 0.07) * 0.18 - state.pointerY * 0.24;
    const rotZ = elapsedSec * 0.03;

    const projected = [];

    for (let i = 0; i < orbitalNodes.length; i++) {
      const node = orbitalNodes[i];

      const bx = node.sx + (node.tx - node.sx) * morph * 0.54;
      const by = node.sy + (node.ty - node.sy) * morph * 0.54;
      const bz = node.sz + (node.tz - node.sz) * morph * 0.54;

      const waveScale =
        node.layer *
        (1 +
          0.075 * Math.sin(elapsedSec * 0.62 + node.phase + bx * 2.4) +
          0.04 * Math.cos(elapsedSec * 0.4 + by * 2.8));

      const pt = project3D(
        bx * waveScale,
        by * waveScale,
        bz * waveScale,
        rotY,
        rotX,
        rotZ,
        cx,
        cy,
        orbitRadius,
        aspectStretch
      );

      // Keep the typography center serene while full luminosity surrounds it
      const normDx = (pt.sx - cx) / Math.min(w * 0.38, 390);
      const normDy = (pt.sy - cy) / Math.min(h * 0.19, 155);
      const centerMask = Math.min(1, Math.sqrt(normDx * normDx + normDy * normDy));
      const readabilityAttenuation = 0.18 + 0.82 * Math.min(1, Math.max(0, (centerMask - 0.42) / 0.78));

      const ptrDistPx = Math.hypot(pt.sx - ptrPxX, pt.sy - ptrPxY);
      const ptrBoost =
        state.pointerActive * Math.exp(-(ptrDistPx * ptrDistPx) / (minDim * minDim * 0.045));

      let pulseBoost = 0;
      if (state.pulseAge < 4.5) {
        const dPulse = Math.abs(Math.hypot(pt.sx - pulseX, pt.sy - pulseY) - pulseFrontPx);
        pulseBoost =
          Math.exp(-(dPulse * dPulse) / (minDim * minDim * 0.008)) * Math.exp(-state.pulseAge * 0.9);
      }

      const depthAlpha = 0.18 + ((pt.z + 1.25) / 2.5) * 0.7;
      const twinkle = 0.74 + 0.26 * Math.sin(elapsedSec * node.twinkleSpeed + node.phase);
      const alpha = Math.min(
        0.95,
        Math.max(0.05, depthAlpha * twinkle * readabilityAttenuation + ptrBoost * 0.44 + pulseBoost * 0.52)
      );

      projected.push({
        node,
        sx: pt.sx,
        sy: pt.sy,
        z: pt.z,
        scale: pt.scale,
        alpha,
        goldBoost: ptrBoost + pulseBoost,
      });
    }

    // Delicate constellation links between close foreground nodes
    const linkDist = minDim * (w < 640 ? 0.11 : 0.10);
    const linkDistSq = linkDist * linkDist;
    pCtx.lineWidth = 0.65;

    for (let i = 0; i < projected.length; i++) {
      const a = projected[i];
      if (a.z < -0.1) continue;
      let links = 0;
      for (let j = i + 1; j < projected.length && links < 3; j++) {
        const b = projected[j];
        if (b.z < -0.1) continue;
        const dx = a.sx - b.sx;
        const dy = a.sy - b.sy;
        const dSq = dx * dx + dy * dy;
        if (dSq < linkDistSq) {
          const proximity = 1 - Math.sqrt(dSq) / linkDist;
          const lineAlpha = proximity * Math.min(a.alpha, b.alpha) * 0.24;
          if (lineAlpha > 0.015) {
            const warm = a.node.isGold || b.node.isGold || a.goldBoost > 0.28;
            pCtx.strokeStyle = warm
              ? `rgba(232, 196, 114, ${lineAlpha.toFixed(3)})`
              : `rgba(206, 217, 233, ${lineAlpha.toFixed(3)})`;
            pCtx.beginPath();
            pCtx.moveTo(a.sx, a.sy);
            pCtx.lineTo(b.sx, b.sy);
            pCtx.stroke();
            links++;
          }
        }
      }
    }

    // Depth-sorted orbital dots
    projected.sort((a, b) => a.z - b.z);

    for (let i = 0; i < projected.length; i++) {
      const item = projected[i];
      const radius = item.node.baseSize * item.scale * (1 + item.goldBoost * 0.36);
      const isWarm = item.node.isGold || item.goldBoost > 0.32;

      if (item.z > 0.22 && item.alpha > 0.34) {
        const haloR = radius * (isWarm ? 4.4 : 3.5);
        const halo = pCtx.createRadialGradient(item.sx, item.sy, 0, item.sx, item.sy, haloR);
        if (isWarm) {
          halo.addColorStop(0, `rgba(247, 224, 160, ${(item.alpha * 0.36).toFixed(3)})`);
          halo.addColorStop(1, 'rgba(214, 169, 76, 0)');
        } else {
          halo.addColorStop(0, `rgba(232, 240, 250, ${(item.alpha * 0.25).toFixed(3)})`);
          halo.addColorStop(1, 'rgba(176, 190, 210, 0)');
        }
        pCtx.fillStyle = halo;
        pCtx.beginPath();
        pCtx.arc(item.sx, item.sy, haloR, 0, Math.PI * 2);
        pCtx.fill();
      }

      pCtx.fillStyle = isWarm
        ? `rgba(245, 220, 152, ${item.alpha.toFixed(3)})`
        : `rgba(227, 235, 246, ${item.alpha.toFixed(3)})`;
      pCtx.beginPath();
      pCtx.arc(item.sx, item.sy, radius, 0, Math.PI * 2);
      pCtx.fill();
    }

    // 4. Diagonal atmospheric silver & gold micro-motes
    for (let i = 0; i < driftMotes.length; i++) {
      const m = driftMotes[i];
      if (!reducedMotion) {
        m.x += m.vx * m.depth * dtSec;
        m.y += m.vy * m.depth * dtSec;
        if (m.x > 1.04) m.x = -0.04;
        if (m.x < -0.04) m.x = 1.04;
        if (m.y < -0.04) m.y = 1.04;
        if (m.y > 1.04) m.y = -0.04;
      }

      const mx = m.x * w + state.pointerX * 18 * m.depth;
      const my = m.y * h + state.pointerY * 14 * m.depth;
      const twinkle = 0.45 + 0.55 * Math.sin(elapsedSec * m.twinkleSpeed + m.phase);
      const alpha = (0.14 + m.depth * 0.36) * twinkle;

      pCtx.fillStyle = m.isGold
        ? `rgba(242, 212, 138, ${alpha.toFixed(3)})`
        : `rgba(220, 228, 240, ${alpha.toFixed(3)})`;
      pCtx.beginPath();
      pCtx.arc(mx, my, m.size * (0.7 + m.depth * 0.35), 0, Math.PI * 2);
      pCtx.fill();
    }
  }

  /* --------------------------------------------------------------------------
   * Lifecycle, Input, Resize & Animation Loop
   * -------------------------------------------------------------------------- */
  const backdrop = createWebGLRenderer(shaderCanvas) || createFallbackBackdrop(shaderCanvas);

  function handleResize() {
    state.width = window.innerWidth;
    state.height = window.innerHeight;
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (backdrop) backdrop.resize(state.width, state.height, state.dpr);
    resizeParticleCanvas();
    if (reducedMotion) {
      drawFrame(9.6, 0);
    }
  }

  function handlePointerMove(e) {
    if (reducedMotion) return;
    state.targetPointerX = (e.clientX / Math.max(state.width, 1)) * 2 - 1;
    state.targetPointerY = (e.clientY / Math.max(state.height, 1)) * 2 - 1;
    state.pointerActive = 1;
  }

  function handlePointerLeave() {
    state.targetPointerX = 0;
    state.targetPointerY = 0;
  }

  function handlePointerDown(e) {
    if (reducedMotion) return;
    state.pulseOriginX = e.clientX / Math.max(state.width, 1);
    state.pulseOriginY = e.clientY / Math.max(state.height, 1);
    state.pulseAge = 0;
  }

  window.addEventListener('resize', handleResize, { passive: true });
  window.addEventListener('pointermove', handlePointerMove, { passive: true });
  window.addEventListener('pointerleave', handlePointerLeave, { passive: true });
  window.addEventListener('pointerdown', handlePointerDown, { passive: true });

  let lastFrameTime = performance.now();

  function drawFrame(elapsedSec, dtSec) {
    const lerp = Math.min(1, dtSec * 3.2);
    state.pointerX += (state.targetPointerX - state.pointerX) * lerp;
    state.pointerY += (state.targetPointerY - state.pointerY) * lerp;
    if (Math.abs(state.targetPointerX) < 0.001 && Math.abs(state.targetPointerY) < 0.001) {
      state.pointerActive = Math.max(0, state.pointerActive - dtSec * 0.65);
    }
    if (state.pulseAge < 10) {
      state.pulseAge += dtSec;
    }

    if (backdrop) backdrop.render(elapsedSec);
    renderParticles(elapsedSec, dtSec);
  }

  function loop(now) {
    const dtSec = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
    lastFrameTime = now;
    const elapsedSec = (now - state.startTime) / 1000;

    drawFrame(elapsedSec, dtSec);
    state.rafId = window.requestAnimationFrame(loop);
  }

  function start() {
    handleResize();
    if (reducedMotion) {
      drawFrame(9.6, 0);
      return;
    }
    lastFrameTime = performance.now();
    state.rafId = window.requestAnimationFrame(loop);
  }

  reducedMotionQuery.addEventListener('change', (e) => {
    reducedMotion = e.matches;
    if (state.rafId) {
      window.cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }
    start();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (state.rafId) {
        window.cancelAnimationFrame(state.rafId);
        state.rafId = null;
      }
    } else if (!reducedMotion && !state.rafId) {
      lastFrameTime = performance.now();
      state.rafId = window.requestAnimationFrame(loop);
    }
  });

  start();
})();
