import * as THREE from 'three';
import {
  BOTTLE_SPECS,
  sampleBasePuntLift,
  sampleOilRadius,
  samplePetBaseRadius,
  sampleSculptedPetRadius,
} from './bottleProfile';
import { createBhumiLabelTexture } from './labelTexture';
import {
  createLiquidSloshState,
  evaluateMeniscusOffset,
  type LiquidSloshState,
} from './liquidPhysics';

export interface BottleAssembly {
  root: THREE.Group;
  capGroup: THREE.Group;
  capRestY: number;
  setDarkMode: (isDark: boolean) => void;
  setLightingMood?: (isDark: boolean, isWarm: boolean) => void;
  updateLiquid: (slosh: LiquidSloshState, dt: number) => void;
  disposables: Array<{ dispose: () => void }>;
}

interface LiquidSharedUniforms {
  uDarkMode: { value: number };
  uWarmMode: { value: number };
  uFillY: { value: number };
  uTilt: { value: THREE.Vector2 };
  uWaveAmp: { value: number };
  uPhase: { value: number };
  uMeniscusR: { value: number };
}

interface BubbleSeed {
  kind: 'collar' | 'internal';
  theta: number;
  normR: number;
  t: number;
  radius: number;
  swirlSpeed: number;
  riseSpeed: number;
  wobblePhase: number;
}

// Pre-allocated scratch dummy for InstancedMesh matrix updates (zero GC in render loop)
const _bubbleDummy = new THREE.Object3D();

/**
 * Deterministic PRNG (Mulberry32) so natural bubble distribution is consistent and organic.
 */
function createSeededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Builds a high-resolution sculpted revolution mesh (PET outer shell or inner oil volume)
 * with exact anatomical dimples, waist flutes, horizontal torso rings, and underside punt.
 */
function createSculptedBottleGeometry(options: {
  radialSegments: number;
  heightSegments: number;
  tStart: number;
  tEnd: number;
  radiusFn: (t: number, theta: number) => number;
  includeBottomPunt: boolean;
  bottomYOffset?: number;
}): THREE.BufferGeometry {
  const {
    radialSegments,
    heightSegments,
    tStart,
    tEnd,
    radiusFn,
    includeBottomPunt,
    bottomYOffset = 0,
  } = options;

  const H = BOTTLE_SPECS.totalHeight;
  const puntRings = includeBottomPunt ? 10 : 0;
  const totalRings = puntRings + heightSegments + 1;
  const cols = radialSegments + 1;

  const positions = new Float32Array(totalRings * cols * 3);
  const uvs = new Float32Array(totalRings * cols * 2);

  let rowIdx = 0;

  if (includeBottomPunt) {
    const outerHeelR = radiusFn(tStart, 0);
    for (let pr = 0; pr < puntRings; pr++) {
      const frac = pr / puntRings;
      const rRing = Math.max(0.0005, frac * outerHeelR);
      for (let c = 0; c < cols; c++) {
        const u = c / radialSegments;
        const theta = (u - 0.5) * Math.PI * 2;
        const y = bottomYOffset + sampleBasePuntLift(frac, theta);
        const x = rRing * Math.sin(theta);
        const z = rRing * Math.cos(theta);

        const vIdx = (rowIdx * cols + c) * 3;
        positions[vIdx] = x;
        positions[vIdx + 1] = y;
        positions[vIdx + 2] = z;

        const uvIdx = (rowIdx * cols + c) * 2;
        uvs[uvIdx] = u;
        uvs[uvIdx + 1] = 0;
      }
      rowIdx++;
    }
  }

  for (let r = 0; r <= heightSegments; r++) {
    const fracY = r / heightSegments;
    const t = tStart + fracY * (tEnd - tStart);
    const y = t * H;

    for (let c = 0; c < cols; c++) {
      const u = c / radialSegments;
      const theta = (u - 0.5) * Math.PI * 2;
      const rad = radiusFn(t, theta);
      const x = rad * Math.sin(theta);
      const z = rad * Math.cos(theta);

      const vIdx = (rowIdx * cols + c) * 3;
      positions[vIdx] = x;
      positions[vIdx + 1] = y;
      positions[vIdx + 2] = z;

      const uvIdx = (rowIdx * cols + c) * 2;
      uvs[uvIdx] = u;
      uvs[uvIdx + 1] = fracY;
    }
    rowIdx++;
  }

  const indices: number[] = [];
  for (let r = 0; r < totalRings - 1; r++) {
    for (let c = 0; c < radialSegments; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      indices.push(a, b, d);
      indices.push(b, e, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  // Stitch seam normals between column 0 and column radialSegments
  const normals = geometry.attributes.normal;
  for (let r = 0; r < totalRings; r++) {
    const first = r * cols;
    const last = r * cols + radialSegments;
    const nx = (normals.getX(first) + normals.getX(last)) * 0.5;
    const ny = (normals.getY(first) + normals.getY(last)) * 0.5;
    const nz = (normals.getZ(first) + normals.getZ(last)) * 0.5;
    const len = Math.hypot(nx, ny, nz) || 1;
    normals.setXYZ(first, nx / len, ny / len, nz / len);
    normals.setXYZ(last, nx / len, ny / len, nz / len);
  }
  normals.needsUpdate = true;
  geometry.computeBoundingSphere();
  return geometry;
}

/**
 * Builds the fluted/knurled yellow HDPE screw cap geometry with 72 crisp vertical grip ridges
 * and per-vertex groove occlusion so every rib reads clearly like the uploaded photograph.
 */
function createKnurledCapGeometry(): THREE.BufferGeometry {
  const H = BOTTLE_SPECS.totalHeight;
  const capBottomY = (BOTTLE_SPECS.capStartT + 0.015) * H;
  const capTopY = BOTTLE_SPECS.capTopT * H;
  const capHeight = capTopY - capBottomY;
  const baseR = BOTTLE_SPECS.capRadius;
  const knurlCount = BOTTLE_SPECS.capKnurlCount;

  const radialSegments = knurlCount * 2;
  const heightSegments = 16;
  const cols = radialSegments + 1;
  const vertCount = (heightSegments + 1) * cols;

  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const capAO = new Float32Array(vertCount);

  for (let r = 0; r <= heightSegments; r++) {
    const v = r / heightSegments;
    const y = v * capHeight;

    let profileR = baseR;
    let knurlAmp = 0.0052;
    let seamAO = 1.0;
    if (v < 0.09) {
      // Crisp lower breakaway groove lip just above the tamper-evident band
      const f = v / 0.09;
      profileR = baseR - (1 - f) * 0.0042;
      knurlAmp *= f;
      seamAO = 0.62 + 0.38 * f;
    } else if (v > 0.87) {
      // Smooth rounded injection-molded top shoulder bevel
      const topFrac = (v - 0.87) / 0.13;
      profileR = baseR - topFrac * topFrac * 0.018;
      knurlAmp *= Math.max(0, 1 - topFrac * 1.35);
    }

    const knurlStrength = Math.min(1, knurlAmp / 0.0052);

    for (let c = 0; c < cols; c++) {
      const u = c / radialSegments;
      const theta = u * Math.PI * 2;
      const rawCos = Math.cos(theta * knurlCount);
      // Slightly crisper molded plateau ridge profile
      const shapedRidge = Math.sign(rawCos) * Math.pow(Math.abs(rawCos), 0.82);
      const rad = profileR + shapedRidge * knurlAmp;

      const vIdx = r * cols + c;
      const idx = vIdx * 3;
      positions[idx] = rad * Math.sin(theta);
      positions[idx + 1] = y;
      positions[idx + 2] = rad * Math.cos(theta);

      const uvIdx = vIdx * 2;
      uvs[uvIdx] = u;
      uvs[uvIdx + 1] = v;

      // Groove valley occlusion (0.64 in deep valleys, 1.0 on ridge crests)
      const groove01 = 0.5 + 0.5 * rawCos;
      const ridgeAO = 1.0 - (1.0 - groove01) * 0.34 * knurlStrength;
      capAO[vIdx] = ridgeAO * seamAO;
    }
  }

  const indices: number[] = [];
  for (let r = 0; r < heightSegments; r++) {
    for (let c = 0; c < radialSegments; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      indices.push(a, b, d);
      indices.push(b, e, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('aCapAO', new THREE.BufferAttribute(capAO, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Adds a uniform or gradient aCapAO vertex attribute to auxiliary cap meshes (tamper band & crown).
 */
function attachCapAOAttribute(
  geo: THREE.BufferGeometry,
  aoFn: (y: number, minY: number, maxY: number) => number,
): void {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const ao = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    ao[i] = aoFn(pos.getY(i), minY, maxY);
  }
  geo.setAttribute('aCapAO', new THREE.BufferAttribute(ao, 1));
}

/**
 * Creates a realistic spiral PET bottle neck screw thread via TubeGeometry.
 */
function createNeckThreadGeometry(): THREE.TubeGeometry {
  const H = BOTTLE_SPECS.totalHeight;
  const startY = (BOTTLE_SPECS.capStartT + 0.014) * H;
  const endY = (BOTTLE_SPECS.capTopT - 0.028) * H;
  const threadR = 0.151;
  const turns = 2.4;
  const steps = 96;
  const pts: THREE.Vector3[] = [];

  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const angle = u * Math.PI * 2 * turns;
    const endTaper = Math.min(1, u * 8, (1 - u) * 8);
    const r = threadR - (1 - endTaper) * 0.006;
    const y = startY + u * (endY - startY);
    pts.push(new THREE.Vector3(r * Math.sin(angle), y, r * Math.cos(angle)));
  }

  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, 84, 0.0075, 6, false);
}

/**
 * Shared GLSL vertex shader and liquid surface plane helper for realistic low-density
 * transparent groundnut oil with live slosh clipping and wet capillary meniscus band.
 */
const LIQUID_VERTEX_SHADER = `
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vLocalPos;
  varying vec3 vLocalNormal;
  varying vec3 vViewPos;

  void main() {
    vLocalPos = position;
    vLocalNormal = normalize(normal);
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPosition.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vec4 mvPos = viewMatrix * worldPosition;
    vViewPos = -mvPos.xyz;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const LIQUID_SURFACE_GLSL = `
  uniform float uFillY;
  uniform vec2 uTilt;
  uniform float uWaveAmp;
  uniform float uPhase;
  uniform float uMeniscusR;

  float computeLiquidSurfaceY(vec3 localPos) {
    float rXZ = length(localPos.xz);
    float normR = clamp(rXZ / max(uMeniscusR, 0.05), 0.0, 1.0);
    float capillaryClimb = pow(normR, 3.6) * 0.022;
    float ripple = sin(normR * 9.5 - uPhase) * uWaveAmp * (1.0 - normR * 0.35);
    return uFillY + capillaryClimb + uTilt.x * localPos.x + uTilt.y * localPos.z + ripple;
  }

  float grooveBandMask(float y) {
    float t = y / 3.10;
    float g1 = smoothstep(0.162, 0.172, t) * (1.0 - smoothstep(0.184, 0.194, t));
    float g2 = smoothstep(0.436, 0.446, t) * (1.0 - smoothstep(0.464, 0.474, t));
    float g3 = smoothstep(0.652, 0.662, t) * (1.0 - smoothstep(0.726, 0.736, t));
    return clamp(g1 + g2 + g3, 0.0, 1.0);
  }
`;

/**
 * Pass 1 (BackSide): Renders the far inner wall of the oil bottle seen THROUGH the clear liquid.
 * Shows refracted opposite-side oval dimples, horizontal grooves, vertical waist flutes,
 * animated internal caustics, and a wet capillary meniscus dark-TIR band.
 */
function createOilBackWallMaterial(u: LiquidSharedUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uDarkMode: u.uDarkMode,
      uFillY: u.uFillY,
      uTilt: u.uTilt,
      uWaveAmp: u.uWaveAmp,
      uPhase: u.uPhase,
      uMeniscusR: u.uMeniscusR,
    },
    vertexShader: LIQUID_VERTEX_SHADER,
    fragmentShader: `
      uniform float uDarkMode;
      ${LIQUID_SURFACE_GLSL}
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalPos;
      varying vec3 vLocalNormal;
      varying vec3 vViewPos;

      void main() {
        float surfY = computeLiquidSurfaceY(vLocalPos);
        float distBelowSurf = surfY - vLocalPos.y;
        if (distBelowSurf < 0.0) discard;

        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 N = normalize(-vWorldNormal);
        float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 2.3);

        // Sculpted dimple rims & waist flute edges (azimuthal curvature)
        vec2 radialDir = normalize(vLocalPos.xz + vec2(1e-5));
        float radialAlign = clamp(dot(normalize(vLocalNormal.xz + vec2(1e-5)), radialDir), 0.0, 1.0);
        float dimpleEdge = clamp((1.0 - radialAlign) * 5.8, 0.0, 1.0);

        // Horizontal structural groove refraction strictly inside the horizontal rib bands
        float horizGroove = smoothstep(0.22, 0.68, abs(vLocalNormal.y)) * grooveBandMask(vLocalPos.y);
        float sculptCrease = clamp(max(dimpleEdge, horizGroove * 0.95), 0.0, 1.0);

        // Underside 5-petal punt visibility when inspecting from below
        float isPunt = 1.0 - smoothstep(0.05, 0.12, vLocalPos.y);

        // Soft refracted studio light + quiet fluid caustics (avoid dual hard strips that read as X-lines while spinning)
        vec3 R = reflect(-V, N);
        float studioStrip1 = pow(clamp(dot(R, normalize(vec3(0.55, 0.35, 0.75))), 0.0, 1.0), 14.0);
        float studioStrip2 = pow(clamp(dot(R, normalize(vec3(-0.65, 0.25, 0.65))), 0.0, 1.0), 12.0);
        float causticWave = 0.5 + 0.5 * sin(vLocalPos.y * 7.0 + atan(vLocalPos.x, vLocalPos.z) * 2.0 - uPhase * 0.55 + uTilt.x * 4.0);
        float fluidShimmer = pow(causticWave, 4.0) * (0.07 + uWaveAmp * 8.0) * smoothstep(0.55, 2.55, vLocalPos.y);
        float internalCaustic = (studioStrip1 * 0.48 + studioStrip2 * 0.28) * (0.45 + 0.55 * sculptCrease) + fluidShimmer;

        // Wet concave capillary TIR meniscus rim right under the liquid surface
        float meniscusDarkBand = exp(-pow((distBelowSurf - 0.015) / 0.010, 2.0));
        float meniscusBrightRim = exp(-pow((distBelowSurf - 0.0035) / 0.0045, 2.0));

        // Exact vivid sunlit golden-yellow groundnut oil palette calibrated to 2D bottle photo rgb(224, 196, 26) (G/R ≈ 0.875)
        float depthGrad = smoothstep(0.08, 2.55, vLocalPos.y);
        vec3 brightOilYellow = mix(vec3(0.92, 0.80, 0.14), vec3(0.96, 0.85, 0.17), depthGrad);
        // Crisp olive-gold crease shadow rgb(110, 92, 26) matching 2D photo ribs & flutes (rich liquid depth, zero brown muddiness)
        vec3 warmGoldEdge = vec3(0.46, 0.38, 0.06);
        vec3 causticHighlight = vec3(1.0, 0.98, 0.72);

        float tirWeight = clamp(sculptCrease * 0.86 + fresnel * 0.40 + isPunt * 0.18 + meniscusDarkBand * 0.65, 0.0, 0.88);
        vec3 col = mix(brightOilYellow, warmGoldEdge, tirWeight);
        // Luminous sunlit vertical core running through the oil column (signature 2D bottle glow without washing out grooves)
        float coreTranslucency = pow(ndotv, 1.55) * (1.0 - sculptCrease * 0.65);
        col = mix(col, vec3(0.99, 0.91, 0.28), coreTranslucency * 0.30);
        col += causticHighlight * (internalCaustic * 0.42 + meniscusBrightRim * 0.58);

        // Warm luminous golden oil glow in Dark Studio mode
        vec3 darkGlow = mix(vec3(0.84, 0.66, 0.04), vec3(0.99, 0.88, 0.16), ndotv * 0.65 + internalCaustic * 0.45);
        col = mix(col, darkGlow * (1.0 - tirWeight * 0.38) + causticHighlight * (internalCaustic * 0.45 + meniscusBrightRim * 0.50), uDarkMode);

        // Balanced liquid opacity (0.80..0.96) prevents peach wall muddying while preserving translucent backlit liquid depth
        float baseAlpha = mix(0.80, 0.88, uDarkMode);
        float alpha = clamp(baseAlpha + sculptCrease * 0.14 + fresnel * 0.10 + internalCaustic * 0.06 + meniscusDarkBand * 0.10, 0.78, 0.97);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
  });
}

/**
 * Pass 2 (FrontSide): Unified Beer-Lambert Optical Liquid Filter (identical on GPU & Software WebGL!).
 * Physically multiplies light passing through the bottle (dst = dst * transmittance) so the
 * bright background and refracted back-wall dimples shine straight through crystal-clear yellow oil,
 * with a crisp dark-amber capillary TIR meniscus band right below the dynamic liquid waterline.
 */
function createOilBeerLambertFilterMaterial(u: LiquidSharedUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uDarkMode: u.uDarkMode,
      uFillY: u.uFillY,
      uTilt: u.uTilt,
      uWaveAmp: u.uWaveAmp,
      uPhase: u.uPhase,
      uMeniscusR: u.uMeniscusR,
    },
    vertexShader: LIQUID_VERTEX_SHADER,
    fragmentShader: `
      uniform float uDarkMode;
      ${LIQUID_SURFACE_GLSL}
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalPos;
      varying vec3 vLocalNormal;

      void main() {
        float surfY = computeLiquidSurfaceY(vLocalPos);
        float distBelowSurf = surfY - vLocalPos.y;
        if (distBelowSurf < 0.0) discard;

        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 N = normalize(vWorldNormal);
        float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float grazing = pow(1.0 - ndotv, 1.85);

        // Detect sculpted dimple rims, waist flutes, and horizontal structural grooves only
        vec2 radialDir = normalize(vLocalPos.xz + vec2(1e-5));
        float radialAlign = clamp(dot(normalize(vLocalNormal.xz + vec2(1e-5)), radialDir), 0.0, 1.0);
        // Softer dimple rim so radial creases don't read as looping cross-lines while the bottle spins
        float dimpleRim = clamp((1.0 - radialAlign) * 4.4, 0.0, 1.0);
        float horizGroove = smoothstep(0.28, 0.72, abs(vLocalNormal.y)) * grooveBandMask(vLocalPos.y);
        float tirEdge = clamp(max(dimpleRim * 0.72, horizGroove * 0.88), 0.0, 1.0);

        // Optical path depth: bright sunlit clarity across body, crisp golden depth in sculpted ribs & rim
        float shoulderLighten = mix(0.92, 0.74, smoothstep(1.95, 2.66, vLocalPos.y));
        float pathLen = (0.48 + grazing * 0.76 + tirEdge * 0.78) * shoulderLighten;

        // Pure sunlit golden-yellow Beer-Lambert absorption matching 2D photo (no chartreuse cast, no muddy orange)
        vec3 sigma = vec3(0.036, 0.088, 2.40);
        vec3 transmittance = exp(-sigma * pathLen);

        // Quieter dark-gold TIR — keep groove depth, mute spinning radial contour chatter
        float meniscusTir = exp(-pow((distBelowSurf - 0.015) / 0.0095, 2.0)) * 0.55;
        float deepTir =
          smoothstep(0.34, 0.88, tirEdge) * (0.38 + 0.30 * grazing) +
          pow(1.0 - ndotv, 4.6) * 0.28 +
          meniscusTir;
        vec3 tirFilter = mix(vec3(1.0), vec3(0.56, 0.46, 0.12), clamp(deepTir, 0.0, 0.62));

        vec3 finalFilter = transmittance * tirFilter;
        // Soften multiplicative darkening in Dark Studio mode so internal golden glow stays luminous
        finalFilter = mix(finalFilter, mix(vec3(1.0), finalFilter, 0.25), uDarkMode);

        gl_FragColor = vec4(finalFilter, 1.0);
      }
    `,
    side: THREE.FrontSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.DstColorFactor,
    blendDst: THREE.ZeroFactor,
  });
}

/**
 * Pass 3 (FrontSide): Crisp studio softbox specular ribbons, subtle animated liquid caustic shimmer,
 * and a razor-bright wet capillary contact highlight along the moving liquid meniscus waterline.
 */
function createOilOpticalSheenMaterial(u: LiquidSharedUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uDarkMode: u.uDarkMode,
      uFillY: u.uFillY,
      uTilt: u.uTilt,
      uWaveAmp: u.uWaveAmp,
      uPhase: u.uPhase,
      uMeniscusR: u.uMeniscusR,
    },
    vertexShader: LIQUID_VERTEX_SHADER,
    fragmentShader: `
      uniform float uDarkMode;
      ${LIQUID_SURFACE_GLSL}
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalPos;
      varying vec3 vLocalNormal;

      void main() {
        float surfY = computeLiquidSurfaceY(vLocalPos);
        float distBelowSurf = surfY - vLocalPos.y;
        if (distBelowSurf < 0.0) discard;

        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 N = normalize(vWorldNormal);
        float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 3.2);

        // Soft studio softbox sheen — wider falloff so turntable spin doesn't paint looping cross-lines
        vec3 R = reflect(-V, N);
        float softboxRight = smoothstep(0.70, 0.94, dot(R, normalize(vec3(0.64, 0.22, 0.74)))) * (1.0 - abs(R.y) * 0.55);
        float softboxLeft = smoothstep(0.74, 0.95, dot(R, normalize(vec3(-0.68, 0.20, 0.70)))) * (1.0 - abs(R.y) * 0.55);
        float rimStrip = smoothstep(0.78, 0.96, dot(R, normalize(vec3(-0.45, 0.55, -0.70))));

        // Tight specular glints on ribs/dimples — keep one dominant, mute the opposing strip
        vec3 H1 = normalize(V + normalize(vec3(0.56, 0.66, 0.64)));
        vec3 H2 = normalize(V + normalize(vec3(-0.62, 0.44, 0.58)));
        float spec1 = pow(clamp(dot(N, H1), 0.0, 1.0), 180.0);
        float spec2 = pow(clamp(dot(N, H2), 0.0, 1.0), 140.0);

        // Crisp wet hairline reflection right where the concave meniscus clings to the clear PET wall
        float wetLipHighlight = exp(-pow((distBelowSurf - 0.004) / 0.0045, 2.0)) * (0.50 + 0.50 * (1.0 - ndotv * 0.4));
        float subSurfaceGlow = exp(-pow((distBelowSurf - 0.026) / 0.016, 2.0)) * 0.18;

        // Subtle internal golden oil radiance (restrained so sculpted refraction shadows stay crisp & glassy!)
        float centerTransmit = pow(ndotv, 1.0);
        vec3 daylightOilGlow = vec3(0.96, 0.84, 0.15) * (0.025 + 0.055 * centerTransmit) * (1.0 - uDarkMode);
        vec3 darkOilGlow = vec3(0.96, 0.82, 0.08) * (0.26 + 0.34 * centerTransmit) * uDarkMode;

        vec3 highlightCol =
          vec3(1.0, 0.996, 0.95) * (softboxRight * 0.34 + softboxLeft * 0.18 + spec1 * 0.82 + spec2 * 0.28 + wetLipHighlight * 0.92) +
          vec3(1.0, 0.96, 0.66) * (rimStrip * 0.22 + fresnel * 0.14 + subSurfaceGlow) +
          daylightOilGlow +
          darkOilGlow;

        float alpha = clamp(
          softboxRight * 0.30 +
          softboxLeft * 0.16 +
          spec1 * 0.72 +
          spec2 * 0.26 +
          rimStrip * 0.18 +
          fresnel * 0.12 +
          wetLipHighlight * 0.78 +
          subSurfaceGlow * 0.26 +
          0.03 +
          uDarkMode * 0.22,
          0.0,
          0.82
        );

        gl_FragColor = vec4(highlightCol, alpha);
      }
    `,
    side: THREE.FrontSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Dynamic glossy liquid top-surface (meniscus) shader.
 * Renders a crystal-clear golden liquid surface with wet specular reflections, concentric
 * ripple highlights, a dark-amber concave capillary outer rim, and realistic underside Snell TIR.
 */
function createMeniscusSurfaceMaterial(u: LiquidSharedUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uDarkMode: u.uDarkMode,
      uWaveAmp: u.uWaveAmp,
      uPhase: u.uPhase,
    },
    vertexShader: `
      attribute float aNormR;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vNormR;

      void main() {
        vNormR = aNormR;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform float uDarkMode;
      uniform float uWaveAmp;
      uniform float uPhase;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vNormR;

      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 N = normalize(gl_FrontFacing ? vWorldNormal : -vWorldNormal);
        float ndotv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 2.4);

        // Dual studio softbox specular glints dancing across the curved liquid surface
        vec3 H1 = normalize(V + normalize(vec3(0.45, 0.85, 0.55)));
        vec3 H2 = normalize(V + normalize(vec3(-0.60, 0.75, 0.45)));
        float spec1 = pow(clamp(dot(N, H1), 0.0, 1.0), 96.0);
        float spec2 = pow(clamp(dot(N, H2), 0.0, 1.0), 48.0);

        // Concave capillary climb darkening right at the outer glass contact rim + bright inner wet lip
        float capillaryRing = smoothstep(0.76, 0.99, vNormR);
        float wetSpecularRing = exp(-pow((vNormR - 0.905) / 0.048, 2.0));
        float rippleRing = (0.5 + 0.5 * sin(vNormR * 12.0 - uPhase)) * clamp(uWaveAmp * 26.0, 0.0, 0.65);

        vec3 topCenterCol = mix(vec3(0.98, 0.88, 0.18), vec3(0.94, 0.78, 0.10), uDarkMode);
        vec3 topRimCol = vec3(0.68, 0.48, 0.02);
        vec3 skyReflect = mix(vec3(1.0, 0.99, 0.92), vec3(0.88, 0.80, 0.42), uDarkMode);

        vec3 col = mix(topCenterCol, topRimCol, capillaryRing * 0.72);
        col = mix(col, skyReflect, clamp(fresnel * 0.62 + rippleRing * 0.25, 0.0, 0.78));
        col += vec3(1.0, 0.99, 0.90) * (spec1 * 1.05 + spec2 * 0.55 + wetSpecularRing * (0.42 + fresnel * 0.45));

        // Underside liquid-to-air interface (Snell's window + silvery-golden TIR when viewed from below)
        if (!gl_FrontFacing) {
          vec3 tirUnder = mix(vec3(0.95, 0.85, 0.22), vec3(1.0, 0.97, 0.75), fresnel * 0.8);
          col = mix(tirUnder, topRimCol, capillaryRing * 0.5) + vec3(1.0, 0.98, 0.85) * spec1 * 0.6;
        }

        float alpha = clamp(
          0.42 + fresnel * 0.44 + capillaryRing * 0.44 + wetSpecularRing * 0.28 + spec1 * 0.55 + spec2 * 0.30,
          0.38,
          0.95
        );
        gl_FragColor = vec4(col, alpha);
      }
    `,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
  });
}

/**
 * Glassy micro-bubble material for tiny air bubbles trapped along the wet meniscus collar
 * and suspended inside the golden groundnut oil.
 */
function createMicroBubbleMaterial(uDarkMode: { value: number }): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uDarkMode,
    },
    vertexShader: `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        mat3 instNormalMat = mat3(modelMatrix) * mat3(instanceMatrix);
        vWorldNormal = normalize(instNormalMat * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform float uDarkMode;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 N = normalize(vWorldNormal);
        float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float rim = pow(1.0 - ndotv, 2.2);

        // Crisp glossy air-in-oil pinpoint reflection
        vec3 H1 = normalize(V + normalize(vec3(0.55, 0.78, 0.62)));
        vec3 H2 = normalize(V + normalize(vec3(-0.60, 0.42, 0.55)));
        float spec = pow(clamp(dot(N, H1), 0.0, 1.0), 42.0) + pow(clamp(dot(N, H2), 0.0, 1.0), 28.0) * 0.5;

        // Air bubble inside yellow oil: dark amber refractive ring + bright white pinpoint glint
        vec3 darkRim = mix(vec3(0.62, 0.44, 0.02), vec3(0.85, 0.68, 0.14), uDarkMode);
        vec3 brightCore = vec3(1.0, 0.99, 0.86);
        vec3 col = mix(brightCore, darkRim, rim * 0.85) + vec3(1.0) * spec * 1.1;

        float alpha = clamp(0.14 + rim * 0.68 + spec * 0.85, 0.12, 0.94);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    side: THREE.FrontSide,
    transparent: true,
    depthWrite: false,
  });
}

/**
 * Studio-calibrated glossy BOPP label sleeve shader.
 * Preserves the exact rich printed saturation (deep royal blue, emerald green shield, vibrant
 * yellow lettering) from the uploaded photograph without ACES white washout, while applying
 * realistic 3D cylindrical studio softbox lighting, top/bottom groove AO, and crisp satin sheen.
 */
function createStudioLabelMaterial(
  labelTex: THREE.Texture,
  uDarkMode: { value: number },
  uWarmMode: { value: number },
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: labelTex },
      uDarkMode,
      uWarmMode,
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform float uDarkMode;
      uniform float uWarmMode;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      vec3 linearToSrgb(vec3 c) {
        vec3 cl = max(c, vec3(0.0));
        return mix(cl * 12.92, 1.055 * pow(cl, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), cl));
      }

      void main() {
        // texture2D on SRGB8_ALPHA8 decodes directly to linear RGB
        vec3 albedo = texture2D(uMap, vUv).rgb;

        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndotv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 3.2);

        // Dual softbox studio lighting matching the uploaded photo's crisp product lightbox
        vec3 L1 = normalize(vec3(0.38, 0.32, 0.87));   // Front-right key softbox
        vec3 L2 = normalize(vec3(-0.62, 0.24, 0.75));  // Front-left fill softbox
        vec3 L3 = normalize(vec3(-0.10, 0.35, -0.93)); // Rear fill so back nutrition label stays crisp

        float wrap1 = clamp((dot(N, L1) + 0.58) / 1.58, 0.0, 1.0);
        float wrap2 = clamp((dot(N, L2) + 0.58) / 1.58, 0.0, 1.0);
        float wrapBack = clamp((dot(N, L3) + 0.48) / 1.48, 0.0, 1.0);

        // Smooth cylindrical shading tuned to match the vivid, bright 2D bottle label
        float lightDay = 0.76 + wrap1 * 0.24 + wrap2 * 0.12 + wrapBack * 0.09;
        float lightDark = 0.56 + wrap1 * 0.34 + wrap2 * 0.16 + wrapBack * 0.12;
        float cylLight = mix(lightDay, lightDark, uDarkMode);

        // Subtle recessed bumper-groove shadow right along top & bottom edges of the label sleeve
        float topAO = smoothstep(0.0, 0.036, 1.0 - vUv.y);
        float botAO = smoothstep(0.0, 0.036, vUv.y);
        float grooveAO = mix(0.84, 1.0, topAO * botAO);

        // Soft BOPP laminate sheen — keep a single quiet ribbon, mute opposing fill gloss while spinning
        vec3 H1 = normalize(V + normalize(vec3(0.36, 0.18, 0.91)));
        vec3 H2 = normalize(V + normalize(vec3(-0.64, 0.14, 0.75)));
        float gloss1 = pow(clamp(dot(N, H1), 0.0, 1.0), 78.0);
        float gloss2 = pow(clamp(dot(N, H2), 0.0, 1.0), 96.0);
        float softRibbon = pow(clamp(dot(N, H1), 0.0, 1.0), 22.0) * 0.016;

        // Crisp neutral studio grade by default; gentle warm grade only if Warm preset is explicitly enabled
        vec3 lightTint = mix(vec3(1.0), vec3(1.02, 0.985, 0.94), uWarmMode);
        lightTint = mix(lightTint, vec3(0.98, 0.99, 1.02), uDarkMode);

        vec3 lit = albedo * cylLight * grooveAO * lightTint;
        float specBoost = mix(1.0, 1.18, uDarkMode);
        vec3 specCol = vec3(1.0, 0.996, 0.985) * (gloss1 * 0.07 + gloss2 * 0.025 + softRibbon + fresnel * 0.03) * specBoost;

        vec3 finalLinear = lit + specCol;
        gl_FragColor = vec4(linearToSrgb(finalLinear), 1.0);
      }
    `,
    side: THREE.FrontSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
}

/**
 * Studio-calibrated injection-molded yellow HDPE cap shader.
 * Matches the exact deep saturated golden-yellow rgb(204, 174, 2) of the uploaded photo
 * with crisp 72-ridge vertical knurling groove shading and soft studio rim bounce.
 */
function createCapHdpeMaterial(
  uDarkMode: { value: number },
  uWarmMode: { value: number },
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uDarkMode,
      uWarmMode,
    },
    vertexShader: `
      attribute float aCapAO;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalNormal;
      varying float vCapAO;

      void main() {
        vCapAO = aCapAO;
        vLocalNormal = normalize(normal);
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform float uDarkMode;
      uniform float uWarmMode;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalNormal;
      varying float vCapAO;

      vec3 linearToSrgb(vec3 c) {
        vec3 cl = max(c, vec3(0.0));
        return mix(cl * 12.92, 1.055 * pow(cl, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), cl));
      }

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndotv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 2.2);

        // Exact measured 2D cap HDPE yellow palette in linear space:
        // Lit front center rgb(212, 188, 32) -> bright sunny lemon-yellow HDPE (matching 2D cap!)
        // Knurl valley groove rgb(171, 143, 18) -> crisp warm golden-yellow groove shadow
        // Soft studio rim fill rgb(224, 206, 86) -> bright clean edge bounce
        vec3 baseYellow = vec3(0.70, 0.56, 0.015);
        vec3 grooveOchre = vec3(0.42, 0.31, 0.007);
        vec3 rimBounceYellow = vec3(0.79, 0.68, 0.085);

        // Studio three-point illumination on the knurled cylinder & top crown
        vec3 L1 = normalize(vec3(0.48, 0.55, 0.78));   // Key softbox
        vec3 L2 = normalize(vec3(-0.68, 0.35, 0.64));  // Left fill softbox
        vec3 L3 = normalize(vec3(0.0, 0.85, -0.52));   // Top-back rim

        float diff1 = clamp((dot(N, L1) + 0.50) / 1.50, 0.0, 1.0);
        float diff2 = clamp((dot(N, L2) + 0.50) / 1.50, 0.0, 1.0);
        float diff3 = clamp((dot(N, L3) + 0.40) / 1.40, 0.0, 1.0);

        // Top crown receives clean overhead softbox illumination
        float isTopFace = smoothstep(0.45, 0.92, vLocalNormal.y);
        float shadeDay = 0.68 + diff1 * 0.28 + diff2 * 0.14 + diff3 * 0.08 + isTopFace * 0.04;
        float shadeDark = 0.50 + diff1 * 0.38 + diff2 * 0.14 + diff3 * 0.12 + isTopFace * 0.04;
        float shade = mix(shadeDay, shadeDark, uDarkMode);

        // Blend warm golden-ochre into knurling valleys & tamper breakaway groove
        float aoFactor = clamp(vCapAO, 0.0, 1.0);
        vec3 col = mix(grooveOchre, baseYellow, smoothstep(0.55, 1.0, aoFactor)) * shade;

        // Signature soft bright studio rim lighting hugging left & right edges of the cap (matching photo!)
        float sideRim = fresnel * (1.0 - isTopFace * 0.75) * mix(0.40, 0.30, uDarkMode);
        col = mix(col, rimBounceYellow, sideRim);

        // Satin-matte HDPE specular highlights catching the vertical ridge crests
        vec3 H1 = normalize(V + normalize(vec3(0.45, 0.42, 0.84)));
        vec3 H2 = normalize(V + normalize(vec3(-0.64, 0.32, 0.70)));
        float spec1 = pow(clamp(dot(N, H1), 0.0, 1.0), 42.0) * aoFactor;
        float spec2 = pow(clamp(dot(N, H2), 0.0, 1.0), 32.0) * aoFactor;
        vec3 specCol = vec3(1.0, 0.98, 0.76) * (spec1 * 0.13 + spec2 * 0.06);

        vec3 modeTint = mix(vec3(1.0), vec3(1.02, 0.98, 0.92), uWarmMode);
        vec3 finalLinear = (col + specCol) * modeTint;

        gl_FragColor = vec4(linearToSrgb(finalLinear), 1.0);
      }
    `,
    side: THREE.FrontSide,
  });
}

/**
 * Builds the complete multi-part 3D Bhumi Singtel Groundnut Oil Bottle assembly,
 * pivoted at bottom-center (y = 0) so it rests flush on the studio floor.
 */
export function buildBhumiBottle(options: {
  isSoftwareGl: boolean;
  maxAnisotropy: number;
  onLabelReady: () => void;
}): BottleAssembly {
  const { maxAnisotropy, onLabelReady } = options;
  const H = BOTTLE_SPECS.totalHeight;
  const disposables: Array<{ dispose: () => void }> = [];
  const root = new THREE.Group();
  root.name = 'bhumi_oil_bottle';

  const baseFillY = BOTTLE_SPECS.oilFillT * H;
  const baseMeniscusR = sampleOilRadius(BOTTLE_SPECS.oilFillT, 0);

  const liquidUniforms: LiquidSharedUniforms = {
    uDarkMode: { value: 0.0 },
    uWarmMode: { value: 0.0 },
    uFillY: { value: baseFillY },
    uTilt: { value: new THREE.Vector2(0, 0) },
    uWaveAmp: { value: 0.0 },
    uPhase: { value: 0.0 },
    uMeniscusR: { value: baseMeniscusR },
  };

  // --- 1. Sculpted Golden Groundnut Oil Geometry (Extended above resting oilFillT so sloshing climbs smoothly!) ---
  const oilGeo = createSculptedBottleGeometry({
    radialSegments: 108,
    heightSegments: 112,
    tStart: 0.018,
    tEnd: BOTTLE_SPECS.oilFillT + 0.034,
    radiusFn: (t, theta) => sampleOilRadius(t, theta),
    includeBottomPunt: true,
    bottomYOffset: 0.028,
  });
  disposables.push(oilGeo);

  // Pass 1A: Inner Back-Wall Liquid Refraction (shows far-side dimples, ribs, caustics & sunny yellow volume)
  const oilBackMat = createOilBackWallMaterial(liquidUniforms);
  disposables.push(oilBackMat);
  const oilBackMesh = new THREE.Mesh(oilGeo, oilBackMat);
  oilBackMesh.name = 'groundnut_oil_back_refraction';
  oilBackMesh.renderOrder = 1;
  root.add(oilBackMesh);

  // Pass 1B: Beer-Lambert Multiplicative Liquid Volume Filter (identical on GPU & Software WebGL!)
  const oilFilterMat = createOilBeerLambertFilterMaterial(liquidUniforms);
  disposables.push(oilFilterMat);
  const oilFilterMesh = new THREE.Mesh(oilGeo, oilFilterMat);
  oilFilterMesh.name = 'groundnut_oil_beer_lambert';
  oilFilterMesh.renderOrder = 2;
  root.add(oilFilterMesh);

  // Pass 1C: Crisp Studio Softbox Specular, Wet Meniscus Lip & Internal Liquid Brilliance
  const oilSheenMat = createOilOpticalSheenMaterial(liquidUniforms);
  disposables.push(oilSheenMat);
  const oilSheenMesh = new THREE.Mesh(oilGeo, oilSheenMat);
  oilSheenMesh.name = 'groundnut_oil_specular_sheen';
  oilSheenMesh.renderOrder = 3;
  root.add(oilSheenMesh);

  // --- 2. Dynamic Waving & Concave Capillary Liquid Meniscus Surface ---
  const RADIAL_RINGS = 16;
  const ANGULAR_SEGS = 64;
  const meniscusCols = ANGULAR_SEGS + 1;
  const meniscusVertCount = (RADIAL_RINGS + 1) * meniscusCols;

  const meniscusPositions = new Float32Array(meniscusVertCount * 3);
  const meniscusNormR = new Float32Array(meniscusVertCount);
  const meniscusIndices: number[] = [];

  // Pre-compute trig lookup tables for zero-allocation slosh updates
  const sinTable = new Float32Array(meniscusCols);
  const cosTable = new Float32Array(meniscusCols);
  const thetaTable = new Float32Array(meniscusCols);
  for (let c = 0; c < meniscusCols; c++) {
    const theta = (c / ANGULAR_SEGS) * Math.PI * 2;
    thetaTable[c] = theta;
    sinTable[c] = Math.sin(theta);
    cosTable[c] = Math.cos(theta);
  }

  for (let r = 0; r <= RADIAL_RINGS; r++) {
    const nr = r / RADIAL_RINGS;
    for (let c = 0; c < meniscusCols; c++) {
      meniscusNormR[r * meniscusCols + c] = nr;
    }
  }
  for (let r = 0; r < RADIAL_RINGS; r++) {
    for (let c = 0; c < ANGULAR_SEGS; c++) {
      const a = r * meniscusCols + c;
      const b = a + 1;
      const d = (r + 1) * meniscusCols + c;
      const e = d + 1;
      // Winding chosen for +Y upward normal
      meniscusIndices.push(a, d, b);
      meniscusIndices.push(b, d, e);
    }
  }

  const meniscusGeo = new THREE.BufferGeometry();
  meniscusGeo.setAttribute('position', new THREE.BufferAttribute(meniscusPositions, 3));
  meniscusGeo.setAttribute('aNormR', new THREE.BufferAttribute(meniscusNormR, 1));
  meniscusGeo.setIndex(meniscusIndices);
  disposables.push(meniscusGeo);

  const meniscusMat = createMeniscusSurfaceMaterial(liquidUniforms);
  disposables.push(meniscusMat);

  const meniscusMesh = new THREE.Mesh(meniscusGeo, meniscusMat);
  meniscusMesh.name = 'oil_meniscus_surface';
  meniscusMesh.renderOrder = 3;
  meniscusMesh.frustumCulled = false;
  root.add(meniscusMesh);

  // --- 2B. Crystalline Micro-Bubbles (Meniscus Collar + Suspended Rising Bubbles) ---
  const COLLAR_BUBBLE_COUNT = 42;
  const INTERNAL_BUBBLE_COUNT = 26;
  const TOTAL_BUBBLES = COLLAR_BUBBLE_COUNT + INTERNAL_BUBBLE_COUNT;

  const rand = createSeededRandom(20250919);
  const bubbleSeeds: BubbleSeed[] = [];

  // Meniscus collar micro-bubbles clinging naturally in small clusters along the wet PET dome rim
  for (let i = 0; i < COLLAR_BUBBLE_COUNT; i++) {
    const clusterAngle = ((i % 7) / 7) * Math.PI * 2 + (rand() - 0.5) * 0.55;
    bubbleSeeds.push({
      kind: 'collar',
      theta: clusterAngle,
      normR: 0.855 + rand() * 0.105,
      t: BOTTLE_SPECS.oilFillT,
      radius: 0.0042 + Math.pow(rand(), 1.8) * 0.0072,
      swirlSpeed: 0.35 + rand() * 0.45,
      riseSpeed: 0,
      wobblePhase: rand() * Math.PI * 2,
    });
  }

  // Suspended internal oil micro-bubbles gently distributed across the visible upper torso & shoulder
  for (let i = 0; i < INTERNAL_BUBBLE_COUNT; i++) {
    bubbleSeeds.push({
      kind: 'internal',
      theta: rand() * Math.PI * 2,
      normR: 0.24 + rand() * 0.62,
      t: 0.475 + rand() * (BOTTLE_SPECS.oilFillT - 0.50),
      radius: 0.0032 + Math.pow(rand(), 1.6) * 0.0048,
      swirlSpeed: 0.45 + rand() * 0.75,
      riseSpeed: 0.012 + rand() * 0.022,
      wobblePhase: rand() * Math.PI * 2,
    });
  }

  const bubbleGeo = new THREE.SphereGeometry(1, 10, 8);
  disposables.push(bubbleGeo);
  const bubbleMat = createMicroBubbleMaterial(liquidUniforms.uDarkMode);
  disposables.push(bubbleMat);

  const bubblesMesh = new THREE.InstancedMesh(bubbleGeo, bubbleMat, TOTAL_BUBBLES);
  bubblesMesh.name = 'oil_micro_bubbles';
  bubblesMesh.renderOrder = 3;
  bubblesMesh.frustumCulled = false;
  root.add(bubblesMesh);

  let liquidInitialized = false;
  let lastTiltX = NaN;
  let lastTiltZ = NaN;
  let lastWaveAmp = NaN;
  let lastPhase = NaN;

  const updateLiquid = (slosh: LiquidSloshState, dt: number) => {
    const sloshEnergy =
      Math.abs(slosh.tiltX) + Math.abs(slosh.tiltZ) + slosh.waveAmp * 12;
    const isUnchanged =
      liquidInitialized &&
      sloshEnergy < 1e-4 &&
      Math.abs(slosh.tiltX - lastTiltX) < 1e-5 &&
      Math.abs(slosh.tiltZ - lastTiltZ) < 1e-5 &&
      Math.abs(slosh.waveAmp - lastWaveAmp) < 1e-5 &&
      Math.abs(slosh.phase - lastPhase) < 1e-5;
    if (isUnchanged) return;

    liquidInitialized = true;
    lastTiltX = slosh.tiltX;
    lastTiltZ = slosh.tiltZ;
    lastWaveAmp = slosh.waveAmp;
    lastPhase = slosh.phase;

    liquidUniforms.uTilt.value.set(slosh.tiltX, slosh.tiltZ);
    liquidUniforms.uWaveAmp.value = slosh.waveAmp;
    liquidUniforms.uPhase.value = slosh.phase;

    // 1. Deform meniscus polar mesh to hug the tapered PET dome wall cleanly during slosh
    const posAttr = meniscusGeo.attributes.position as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    for (let c = 0; c < meniscusCols; c++) {
      const sinT = sinTable[c];
      const cosT = cosTable[c];
      const theta = thetaTable[c];

      // Two-step refinement so the outer meniscus rim tracks the exact inner dome radius at its sloshed height
      const approxEdgeX = baseMeniscusR * sinT;
      const approxEdgeZ = baseMeniscusR * cosT;
      const edgeY1 =
        baseFillY + evaluateMeniscusOffset(approxEdgeX, approxEdgeZ, baseMeniscusR, slosh);
      const edgeR = sampleOilRadius(edgeY1 / H, theta) * 0.996;

      for (let r = 0; r <= RADIAL_RINGS; r++) {
        const nr = r / RADIAL_RINGS;
        const rad = nr * edgeR;
        const x = rad * sinT;
        const z = rad * cosT;
        const y = baseFillY + evaluateMeniscusOffset(x, z, edgeR, slosh);
        const idx = (r * meniscusCols + c) * 3;
        arr[idx] = x;
        arr[idx + 1] = y;
        arr[idx + 2] = z;
      }
    }
    posAttr.needsUpdate = true;
    meniscusGeo.computeVertexNormals();

    // 2. Update instanced collar & suspended internal micro-bubbles
    const safeDt = Math.max(0, Math.min(dt, 0.05));

    for (let i = 0; i < TOTAL_BUBBLES; i++) {
      const b = bubbleSeeds[i];
      if (b.kind === 'collar') {
        if (sloshEnergy > 0.01 && safeDt > 0) {
          b.theta += b.swirlSpeed * sloshEnergy * safeDt * 1.4;
        }
        const sinT = Math.sin(b.theta);
        const cosT = Math.cos(b.theta);
        const estY =
          baseFillY +
          evaluateMeniscusOffset(baseMeniscusR * sinT, baseMeniscusR * cosT, baseMeniscusR, slosh);
        const maxR = Math.max(0.02, sampleOilRadius(estY / H, b.theta) - b.radius * 1.35);
        const rad = b.normR * maxR;
        const x = rad * sinT;
        const z = rad * cosT;
        const surfY = baseFillY + evaluateMeniscusOffset(x, z, maxR, slosh);
        const y = surfY - b.radius * 0.85;

        _bubbleDummy.position.set(x, y, z);
        // Slightly oblate meniscus bubble shape
        _bubbleDummy.scale.set(b.radius * 1.15, b.radius * 0.85, b.radius * 1.15);
        _bubbleDummy.updateMatrix();
        bubblesMesh.setMatrixAt(i, _bubbleDummy.matrix);
      } else {
        if (sloshEnergy > 0.008 && safeDt > 0) {
          b.theta += b.swirlSpeed * (0.35 + sloshEnergy * 2.2) * safeDt;
          b.t += b.riseSpeed * (0.25 + sloshEnergy * 2.4) * safeDt;
        }
        if (b.t > BOTTLE_SPECS.oilFillT - 0.022) {
          b.t = 0.475;
        }
        const sinT = Math.sin(b.theta);
        const cosT = Math.cos(b.theta);
        const wallR = sampleOilRadius(b.t, b.theta);
        const wobble = Math.sin(slosh.phase * 0.65 + b.wobblePhase) * (0.004 + sloshEnergy * 0.015);
        const rad = Math.min(wallR * 0.86, Math.max(0.02, b.normR * wallR + wobble));
        const x = rad * sinT;
        const z = rad * cosT;
        const surfY = baseFillY + evaluateMeniscusOffset(x, z, baseMeniscusR, slosh);
        const y = Math.min(b.t * H, surfY - 0.026);

        _bubbleDummy.position.set(x, y, z);
        _bubbleDummy.scale.setScalar(b.radius);
        _bubbleDummy.updateMatrix();
        bubblesMesh.setMatrixAt(i, _bubbleDummy.matrix);
      }
    }
    bubblesMesh.instanceMatrix.needsUpdate = true;
  };

  // Initialize resting concave meniscus and micro-bubbles
  updateLiquid(createLiquidSloshState(), 0);

  // --- 3. Wrap-Around High-Resolution Bhumi Label Sleeve + Realistic Inner Back Liner ---
  const labelHeight = (BOTTLE_SPECS.labelEndT - BOTTLE_SPECS.labelStartT) * H;
  const labelMidY =
    ((BOTTLE_SPECS.labelStartT + BOTTLE_SPECS.labelEndT) * 0.5) * H;
  const labelRadius = samplePetBaseRadius(0.31) + 0.0038;

  const labelGeo = new THREE.CylinderGeometry(
    labelRadius,
    labelRadius,
    labelHeight,
    96,
    1,
    true,
    -Math.PI,
    Math.PI * 2,
  );
  disposables.push(labelGeo);

  const labelColorTex = createBhumiLabelTexture(maxAnisotropy, onLabelReady);
  disposables.push(labelColorTex);

  const labelMat = createStudioLabelMaterial(
    labelColorTex,
    liquidUniforms.uDarkMode,
    liquidUniforms.uWarmMode,
  );
  disposables.push(labelMat);

  const labelMesh = new THREE.Mesh(labelGeo, labelMat);
  labelMesh.name = 'bhumi_label_sleeve';
  labelMesh.position.y = labelMidY;
  labelMesh.renderOrder = 4;
  labelMesh.castShadow = true;
  labelMesh.receiveShadow = true;
  root.add(labelMesh);

  // Inner adhesive liner behind the label (so looking through transparent oil above/below shows clean golden-ivory backing)
  const linerGeo = new THREE.CylinderGeometry(
    labelRadius - 0.005,
    labelRadius - 0.005,
    labelHeight - 0.01,
    64,
    1,
    true,
  );
  disposables.push(linerGeo);
  const linerMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xc8a41c),
    roughness: 0.6,
    metalness: 0.0,
    side: THREE.BackSide,
  });
  disposables.push(linerMat);
  const linerMesh = new THREE.Mesh(linerGeo, linerMat);
  linerMesh.name = 'label_inner_liner';
  linerMesh.position.y = labelMidY;
  linerMesh.renderOrder = 0;
  root.add(linerMesh);

  // --- 4. Outer Sculpted Crystal-Clear PET Bottle Shell (Tracks Moving Liquid Waterline + Clear Headspace!) ---
  const petGeo = createSculptedBottleGeometry({
    radialSegments: 120,
    heightSegments: 132,
    tStart: 0.012,
    tEnd: 0.98,
    radiusFn: (t, theta) => sampleSculptedPetRadius(t, theta),
    includeBottomPunt: true,
    bottomYOffset: 0.0,
  });
  disposables.push(petGeo);

  const petShellMat = new THREE.ShaderMaterial({
    uniforms: {
      uDarkMode: liquidUniforms.uDarkMode,
      uFillY: liquidUniforms.uFillY,
      uTilt: liquidUniforms.uTilt,
      uWaveAmp: liquidUniforms.uWaveAmp,
      uPhase: liquidUniforms.uPhase,
      uMeniscusR: liquidUniforms.uMeniscusR,
    },
    vertexShader: LIQUID_VERTEX_SHADER,
    fragmentShader: `
      uniform float uDarkMode;
      ${LIQUID_SURFACE_GLSL}
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalPos;
      varying vec3 vLocalNormal;

      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 N = normalize(vWorldNormal);
        float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 2.8);

        // Dynamically track the exact moving liquid meniscus waterline to separate clear air headspace vs liquid body!
        float surfY = computeLiquidSurfaceY(vLocalPos);
        float isAirHeadspace = smoothstep(surfY - 0.012, surfY + 0.016, vLocalPos.y);
        float isFlange = smoothstep(2.83, 2.85, vLocalPos.y) * (1.0 - smoothstep(2.875, 2.895, vLocalPos.y));

        // Detect outer PET sculpted dimples and groove highlights
        vec2 radialDir = normalize(vLocalPos.xz + vec2(1e-5));
        float radialAlign = clamp(dot(normalize(vLocalNormal.xz + vec2(1e-5)), radialDir), 0.0, 1.0);
        float petCurvature = clamp((1.0 - radialAlign) * 5.0 + abs(vLocalNormal.y) * 0.85, 0.0, 1.0);

        // Soft PET speculars — one dominant key, muted fill so spin doesn't paint opposing sweep lines
        vec3 H1 = normalize(V + normalize(vec3(0.50, 0.68, 0.68)));
        vec3 H2 = normalize(V + normalize(vec3(-0.66, 0.32, 0.64)));
        float spec1 = pow(clamp(dot(N, H1), 0.0, 1.0), 210.0);
        float spec2 = pow(clamp(dot(N, H2), 0.0, 1.0), 160.0);

        // Crystal-clear empty PET air headspace above the liquid line (cool glass refraction edge + clear hollow center)
        vec3 neckEdgeCol = mix(vec3(0.72, 0.75, 0.78), vec3(0.88, 0.92, 0.97), uDarkMode);
        vec3 neckCenterCol = mix(vec3(0.96, 0.97, 0.98), vec3(0.55, 0.62, 0.72), uDarkMode);
        vec3 headspaceCol = mix(neckCenterCol, neckEdgeCol, fresnel * 0.85) + vec3(1.0) * (spec1 * 0.78 + spec2 * 0.28);

        // Over oil-filled body: crystal-clear outer PET glass wall rim framing the vivid sunny-yellow liquid inside
        vec3 bodyGlassCol = mix(
          vec3(1.0, 0.99, 0.90),
          vec3(1.0, 1.0, 1.0),
          clamp(spec1 + spec2 + fresnel * 0.55, 0.0, 1.0)
        );
        // Clean golden-yellow PET edge refraction matching 2D photo edge rgb(210, 179, 70)
        vec3 silhouetteTint = mix(vec3(0.72, 0.61, 0.16), vec3(0.96, 0.89, 0.64), uDarkMode);
        vec3 bodyCol = mix(silhouetteTint, bodyGlassCol, clamp(spec1 * 1.3 + spec2 * 0.95 + petCurvature * 0.40 + pow(1.0 - ndotv, 4.5) * 0.52, 0.0, 1.0));

        vec3 finalCol = mix(bodyCol, headspaceCol, isAirHeadspace);

        float bodyAlpha = clamp(
          pow(1.0 - ndotv, 4.0) * 0.44 +
          spec1 * 0.72 +
          spec2 * 0.28 +
          petCurvature * fresnel * 0.24,
          0.0,
          0.86
        );
        float headspaceAlpha = clamp(
          0.08 + fresnel * 0.72 + isFlange * 0.34 + spec1 * 0.68 + spec2 * 0.26,
          0.07,
          0.82
        );
        float finalAlpha = mix(bodyAlpha, headspaceAlpha, isAirHeadspace);

        // Keep label area completely clear of outer PET haze so printed sleeve stays rich & razor-sharp
        float labelMask = smoothstep(0.53, 0.56, vLocalPos.y) * (1.0 - smoothstep(1.32, 1.35, vLocalPos.y));
        finalAlpha *= (1.0 - labelMask);

        gl_FragColor = vec4(finalCol, finalAlpha);
      }
    `,
    side: THREE.FrontSide,
    transparent: true,
    depthWrite: false,
  });
  disposables.push(petShellMat);

  const petMesh = new THREE.Mesh(petGeo, petShellMat);
  petMesh.name = 'pet_bottle_shell';
  petMesh.renderOrder = 5;
  root.add(petMesh);

  // --- 5. Clear PET Neck Support Flange Accent & Spiral Screw Threads ---
  const neckMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0xe6ebf0),
    roughness: 0.1,
    metalness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 0.85,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  disposables.push(neckMat);

  const threadGeo = createNeckThreadGeometry();
  disposables.push(threadGeo);
  const threadMesh = new THREE.Mesh(threadGeo, neckMat);
  threadMesh.name = 'pet_neck_threads';
  threadMesh.renderOrder = 5;
  root.add(threadMesh);

  const spoutGeo = new THREE.TorusGeometry(0.138, 0.011, 12, 48);
  spoutGeo.rotateX(Math.PI / 2);
  disposables.push(spoutGeo);
  const spoutMesh = new THREE.Mesh(spoutGeo, neckMat);
  spoutMesh.name = 'pet_pour_lip';
  spoutMesh.position.y = 0.979 * H;
  spoutMesh.renderOrder = 5;
  root.add(spoutMesh);

  // --- 6. Yellow HDPE Cap Material (Studio-calibrated chrome-yellow matching photo + crisp knurling) ---
  const capMat = createCapHdpeMaterial(
    liquidUniforms.uDarkMode,
    liquidUniforms.uWarmMode,
  );
  disposables.push(capMat);

  // Tamper-evident lower breakaway security ring (smooth cylinder with subtle top/bottom groove AO)
  const tamperH = 0.0155 * H;
  const tamperGeo = new THREE.CylinderGeometry(
    BOTTLE_SPECS.capRadius * 0.992,
    BOTTLE_SPECS.capRadius * 1.008,
    tamperH,
    64,
    3,
    false,
  );
  attachCapAOAttribute(tamperGeo, (y, minY, maxY) => {
    const f = maxY > minY ? (y - minY) / (maxY - minY) : 0.5;
    // Slight breakaway shadow at very top edge & flange contact shadow at very bottom edge
    if (f > 0.82) return 0.72;
    if (f < 0.14) return 0.82;
    return 0.96;
  });
  disposables.push(tamperGeo);
  const tamperMesh = new THREE.Mesh(tamperGeo, capMat);
  tamperMesh.name = 'cap_tamper_band';
  tamperMesh.position.y = BOTTLE_SPECS.capStartT * H + tamperH * 0.5;
  tamperMesh.castShadow = true;
  tamperMesh.receiveShadow = true;
  root.add(tamperMesh);

  // --- 7 & 8. Removable Knurled Yellow Screw Cap Assembly ---
  const capRestY = (BOTTLE_SPECS.capStartT + 0.0155) * H;
  const capGroup = new THREE.Group();
  capGroup.name = 'yellow_screw_cap_group';
  capGroup.position.y = capRestY;

  const knurledGeo = createKnurledCapGeometry();
  disposables.push(knurledGeo);
  const knurledMesh = new THREE.Mesh(knurledGeo, capMat);
  knurledMesh.name = 'cap_knurled_body';
  knurledMesh.castShadow = true;
  knurledMesh.receiveShadow = true;
  capGroup.add(knurledMesh);

  const capBodyHeight = (BOTTLE_SPECS.capTopT - (BOTTLE_SPECS.capStartT + 0.015)) * H;

  // Outer-to-inner LatheGeometry point order ensures +Y upward outward-facing normals on the cap top!
  const crownPts: THREE.Vector2[] = [
    new THREE.Vector2(BOTTLE_SPECS.capRadius - 0.008, capBodyHeight - 0.006),
    new THREE.Vector2(BOTTLE_SPECS.capRadius - 0.017, capBodyHeight),
    new THREE.Vector2(0.132, capBodyHeight),
    new THREE.Vector2(0.122, capBodyHeight - 0.004),
    new THREE.Vector2(0.112, capBodyHeight),
    new THREE.Vector2(0.016, capBodyHeight),
    new THREE.Vector2(0.012, capBodyHeight + 0.002),
    new THREE.Vector2(0.0, capBodyHeight + 0.002),
  ];
  const crownGeo = new THREE.LatheGeometry(crownPts, 64);
  attachCapAOAttribute(crownGeo, (y, minY, maxY) => {
    const f = maxY > minY ? (y - minY) / (maxY - minY) : 1.0;
    return 0.84 + 0.16 * f;
  });
  disposables.push(crownGeo);
  const crownMesh = new THREE.Mesh(crownGeo, capMat);
  crownMesh.name = 'cap_top_crown';
  crownMesh.castShadow = true;
  crownMesh.receiveShadow = true;
  capGroup.add(crownMesh);

  const innerCapGeo = new THREE.CylinderGeometry(
    BOTTLE_SPECS.capRadius - 0.016,
    BOTTLE_SPECS.capRadius - 0.016,
    capBodyHeight * 0.88,
    48,
    1,
    false,
  );
  disposables.push(innerCapGeo);
  const innerCapMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xb89606),
    roughness: 0.52,
    metalness: 0.0,
    side: THREE.BackSide,
  });
  disposables.push(innerCapMat);
  const innerCapMesh = new THREE.Mesh(innerCapGeo, innerCapMat);
  innerCapMesh.position.y = capBodyHeight * 0.45;
  capGroup.add(innerCapMesh);

  root.add(capGroup);

  return {
    root,
    capGroup,
    capRestY,
    setDarkMode: (isDark: boolean) => {
      liquidUniforms.uDarkMode.value = isDark ? 1.0 : 0.0;
    },
    setLightingMood: (isDark: boolean, isWarm: boolean) => {
      liquidUniforms.uDarkMode.value = isDark ? 1.0 : 0.0;
      liquidUniforms.uWarmMode.value = isWarm ? 1.0 : 0.0;
    },
    updateLiquid,
    disposables,
  };
}
