// dev-han — ABYSS : Three.js 실시간 심해 씬
// 생물발광 해파리(셰이더) · 인스턴스 물고기 떼(boids) · 해양 설광(marine snow) · 수면 광선 · 해저 지형 · 블룸 후처리
// 스크롤 = 카메라 하강, 포인터 = 시차·발광 플랑크톤, 클릭 = 충격파(물고기 흩어짐), F = 먹이 투하
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const canvas = document.getElementById('abyss');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = matchMedia('(max-width: 760px)').matches;
const lowPower = small || (navigator.hardwareConcurrency || 8) <= 4;
const isHome = document.body.dataset.scene === 'home';

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowPower, powerPreference: 'high-performance', alpha: false });
} catch (e) {
  document.documentElement.classList.add('no-webgl');
  throw e;
}
document.documentElement.classList.add('has-webgl');
renderer.setPixelRatio(Math.min(devicePixelRatio, lowPower ? 1.25 : 1.75));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = .82;

const scene = new THREE.Scene();
const FOG = new THREE.Color(0x010a11);
scene.fog = new THREE.FogExp2(FOG, 0.05);
scene.background = FOG.clone();

const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200);
camera.position.set(0, 0, 14);

const uTime = { value: 0 };
const rand = (a, b) => a + Math.random() * (b - a);
const TAU = Math.PI * 2;

/* ---------------- 조명 ---------------- */
scene.add(new THREE.HemisphereLight(0x3a7f99, 0x02060a, 0.55));
const sun = new THREE.DirectionalLight(0x9fdcff, 0.9);
sun.position.set(-3, 20, 6);
scene.add(sun);
const jellyLight = new THREE.PointLight(0x9fe3da, 18, 16, 1.6);
scene.add(jellyLight);

/* ---------------- 배경 그라디언트 돔 ---------------- */
const dome = new THREE.Mesh(
  new THREE.SphereGeometry(90, 32, 16),
  new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uDepth: { value: 0 }, uTime },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `varying vec3 vDir; uniform float uDepth; uniform float uTime;
      void main(){
        float h = vDir.y * .5 + .5;
        vec3 top = mix(vec3(.025,.13,.18), vec3(.006,.03,.055), uDepth);
        vec3 mid = mix(vec3(.006,.05,.075), vec3(.003,.014,.03), uDepth);
        vec3 bot = vec3(.0,.008,.016);
        vec3 c = h > .5 ? mix(mid, top, pow((h-.5)*2., 1.6)) : mix(bot, mid, pow(h*2., .8));
        gl_FragColor = vec4(c, 1.);
      }`,
  })
);
scene.add(dome);

/* ---------------- 수면 광선(god rays) ---------------- */
const rays = new THREE.Group();
const rayMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  uniforms: { uTime, uFade: { value: 1 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
  fragmentShader: `varying vec2 vUv; uniform float uTime; uniform float uFade;
    void main(){
      float edge = smoothstep(0., .35, vUv.x) * smoothstep(1., .65, vUv.x);
      float len = pow(vUv.y, 1.8);
      float flick = .65 + .35 * sin(uTime * .6 + vUv.x * 9.) * sin(uTime * .37 + vUv.y * 4.);
      gl_FragColor = vec4(vec3(.45,.85,1.) * edge * len * flick * .055 * uFade, 1.);
    }`,
});
for (let i = 0; i < 9; i++) {
  const w = rand(1.2, 3.2), h = rand(26, 36);
  const g = new THREE.PlaneGeometry(w, h, 1, 1); g.translate(0, -h / 2, 0);
  const m = new THREE.Mesh(g, rayMat);
  m.position.set(rand(-14, 14), 12, rand(-10, 2));
  m.rotation.set(0, rand(-.6, .6), rand(-.32, .32));
  m.userData.sway = rand(0, TAU);
  rays.add(m);
}
scene.add(rays);

/* ---------------- 해양 설광 (marine snow) ---------------- */
const SNOW = lowPower ? 1400 : 3200;
const snowBox = new THREE.Vector3(36, 30, 26);
const snowGeo = new THREE.BufferGeometry();
{
  const p = new Float32Array(SNOW * 3), s = new Float32Array(SNOW);
  for (let i = 0; i < SNOW; i++) {
    p[i * 3] = rand(-.5, .5) * snowBox.x; p[i * 3 + 1] = rand(-.5, .5) * snowBox.y; p[i * 3 + 2] = rand(-.5, .5) * snowBox.z - 4;
    s[i] = Math.random();
  }
  snowGeo.setAttribute('position', new THREE.BufferAttribute(p, 3));
  snowGeo.setAttribute('aSeed', new THREE.BufferAttribute(s, 1));
}
const snowMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { uTime, uCamY: { value: 0 }, uBox: { value: snowBox }, uPR: { value: renderer.getPixelRatio() } },
  vertexShader: `attribute float aSeed; uniform float uTime; uniform float uCamY; uniform vec3 uBox; uniform float uPR; varying float vA;
    void main(){
      vec3 p = position;
      p.y -= uTime * (.12 + aSeed * .22);
      p.x += sin(uTime * .3 + aSeed * 40.) * .4;
      p.y = mod(p.y - uCamY + uBox.y * .5, uBox.y) - uBox.y * .5 + uCamY;
      vec4 mv = modelViewMatrix * vec4(p, 1.);
      gl_Position = projectionMatrix * mv;
      float sz = mix(1.2, 3.6, aSeed * aSeed);
      gl_PointSize = sz * uPR * (14. / -mv.z);
      vA = smoothstep(32., 4., -mv.z) * (.25 + .5 * aSeed);
    }`,
  fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - .5); float a = smoothstep(.5, 0., d); gl_FragColor = vec4(vec3(.7,.9,1.) * a * vA, 1.); }`,
});
scene.add(new THREE.Points(snowGeo, snowMat));

/* ---------------- 해파리 ---------------- */
function makeJelly({ scale = 1, hue = new THREE.Color(0x8fe0d6), hue2 = new THREE.Color(0x93a9d8), tentacles = 40, seed = 0 } = {}) {
  const group = new THREE.Group();
  const uPulse = { value: 0 };
  const common = { uTime, uPulse, uColA: { value: hue }, uColB: { value: hue2 }, uSeed: { value: seed } };

  // 종(bell): 반구 + 가장자리 물결(scallop) + 수축 펄스
  const bellGeo = new THREE.SphereGeometry(1, 128, 64, 0, TAU, 0, Math.PI * .56);
  const bellShaderV = `
    uniform float uTime; uniform float uPulse; uniform float uSeed;
    varying vec3 vN; varying vec3 vView; varying float vH; varying float vAng;
    void main(){
      vec3 p = position;
      float h = 1. - clamp(p.y, 0., 1.);            // 0 = 꼭대기, 1 = 가장자리
      float ang = atan(p.z, p.x);
      float squeeze = 1. - uPulse * .22 * smoothstep(.1, 1., h);
      p.xz *= squeeze;
      p.y *= 1. + uPulse * .10;
      float scallop = sin(ang * 16.) * .035 * smoothstep(.75, 1., h);
      p.xz *= 1. + scallop;
      p.y -= smoothstep(.85, 1., h) * (.06 + .05 * sin(ang * 3. + uTime * 1.3 + uSeed));
      vH = h; vAng = ang;
      vec4 mv = modelViewMatrix * vec4(p, 1.);
      vView = normalize(-mv.xyz);
      vN = normalize(normalMatrix * normal);
      gl_Position = projectionMatrix * mv;
    }`;
  const bellMat = new THREE.ShaderMaterial({
    uniforms: common, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: bellShaderV,
    fragmentShader: `
      uniform vec3 uColA; uniform vec3 uColB; uniform float uTime; uniform float uPulse;
      varying vec3 vN; varying vec3 vView; varying float vH; varying float vAng;
      void main(){
        float fres = pow(1. - abs(dot(normalize(vN), normalize(vView))), 2.2);
        float canals = pow(abs(sin(vAng * 4.)), 18.) * smoothstep(.05, .7, vH) * .55;
        float rim = smoothstep(.82, 1., vH);
        float veins = (.5 + .5 * sin(vH * 30. - uTime * 2.)) * .08;
        vec3 col = mix(uColA, uColB, vH * .8 + .2 * sin(vAng * 2. + uTime * .3));
        float a = fres * .5 + canals * .7 + rim * .4 + veins * .5 + .015;
        a *= .7 + uPulse * .4;
        gl_FragColor = vec4(col * a, 1.);
      }`,
  });
  const bell = new THREE.Mesh(bellGeo, bellMat);
  group.add(bell);

  // 내부 생식소(빛나는 4엽)
  const gonadGeo = new THREE.TorusGeometry(.32, .085, 16, 64);
  const gonadMat = new THREE.MeshBasicMaterial({ color: hue2.clone().multiplyScalar(1.6), transparent: true, opacity: .32, blending: THREE.AdditiveBlending, depthWrite: false });
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Mesh(gonadGeo, gonadMat);
    const a = i / 4 * TAU + Math.PI / 4;
    g.position.set(Math.cos(a) * .28, .62, Math.sin(a) * .28);
    g.rotation.set(Math.PI / 2, 0, a);
    g.scale.set(.75, .45, 1);
    group.add(g);
  }

  // 구완(oral arms): 흔들리는 리본 튜브
  const armMat = new THREE.ShaderMaterial({
    uniforms: common, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `uniform float uTime; uniform float uSeed; attribute float aArm; varying float vS; varying vec3 vN; varying vec3 vView;
      void main(){
        vec3 p = position; float s = clamp(-p.y / 3.2, 0., 1.);
        p.x += sin(uTime * .9 + s * 5. + aArm * 1.7 + uSeed) * .28 * s;
        p.z += cos(uTime * .7 + s * 4. + aArm * 2.3 + uSeed) * .28 * s;
        vS = s; vec4 mv = modelViewMatrix * vec4(p,1.); vView = normalize(-mv.xyz); vN = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uColA; uniform vec3 uColB; varying float vS; varying vec3 vN; varying vec3 vView;
      void main(){ float f = pow(1. - abs(dot(normalize(vN), vView)), 1.5);
        vec3 c = mix(uColB, uColA, vS); gl_FragColor = vec4(c * (f * .8 + .12) * (1. - vS * .7), 1.); }`,
  });
  const armGeos = [];
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * TAU;
    const pts = [];
    for (let k = 0; k <= 8; k++) {
      const s = k / 8;
      pts.push(new THREE.Vector3(Math.cos(a) * (.12 + s * .25) + Math.sin(s * 9 + i) * .12, .1 - s * 3.2, Math.sin(a) * (.12 + s * .25) + Math.cos(s * 7 + i) * .12));
    }
    const tg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, .09, 10, false);
    const pos = tg.attributes.position;
    tg.setAttribute('aArm', new THREE.BufferAttribute(new Float32Array(pos.count).fill(i), 1));
    tg.computeVertexNormals();
    armGeos.push(tg);
  }
  group.add(new THREE.Mesh(mergeGeometries(armGeos), armMat));

  // 촉수: 셰이더로 흔들리는 선
  const SEG = 64, N = tentacles;
  const tp = new Float32Array(N * SEG * 2 * 3), ts = new Float32Array(N * SEG * 2), tph = new Float32Array(N * SEG * 2), tl = new Float32Array(N * SEG * 2);
  let o = 0;
  for (let t = 0; t < N; t++) {
    const a = t / N * TAU + rand(-.05, .05);
    const r = .93, len = rand(3.5, 6.5), ph = rand(0, TAU);
    for (let k = 0; k < SEG; k++) for (let e = 0; e < 2; e++) {
      const s = (k + e) / SEG;
      tp[o * 3] = Math.cos(a) * r; tp[o * 3 + 1] = .02; tp[o * 3 + 2] = Math.sin(a) * r;
      ts[o] = s; tph[o] = ph; tl[o] = len; o++;
    }
  }
  const tGeo = new THREE.BufferGeometry();
  tGeo.setAttribute('position', new THREE.BufferAttribute(tp, 3));
  tGeo.setAttribute('aS', new THREE.BufferAttribute(ts, 1));
  tGeo.setAttribute('aPh', new THREE.BufferAttribute(tph, 1));
  tGeo.setAttribute('aLen', new THREE.BufferAttribute(tl, 1));
  const tMat = new THREE.ShaderMaterial({
    uniforms: { ...common, uDrag: { value: new THREE.Vector3() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uTime; uniform float uPulse; uniform vec3 uDrag; attribute float aS; attribute float aPh; attribute float aLen; varying float vS;
      void main(){
        vec3 p = position;
        p.xz *= 1. - uPulse * .2;
        float s = aS;
        p.y -= s * aLen;
        p.xz *= 1. + s * .35;
        p.x += sin(uTime * 1.1 + s * 7. + aPh) * .35 * s + uDrag.x * s * s;
        p.z += cos(uTime * .8 + s * 6. + aPh * 1.3) * .35 * s + uDrag.z * s * s;
        p.y += uDrag.y * s * s;
        vS = s; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
    fragmentShader: `uniform vec3 uColA; uniform vec3 uColB; uniform float uTime; varying float vS;
      void main(){ float beads = .6 + .4 * sin(vS * 90. - uTime * 3.);
        gl_FragColor = vec4(mix(uColA, uColB, vS) * (1. - vS) * .6 * beads, 1.); }`,
  });
  const tent = new THREE.LineSegments(tGeo, tMat);
  group.add(tent);

  group.scale.setScalar(scale);
  group.userData = { uPulse, tMat, seed, vel: new THREE.Vector3(), base: new THREE.Vector3(), phase: rand(0, TAU) };
  return group;
}

const hero = makeJelly({ scale: small ? .6 : .66, tentacles: lowPower ? 32 : 56 });
scene.add(hero);
const jellies = [hero];
const minor = [
  { p: [-8, -19, -10], s: .5, a: 0x8fb0cc, b: 0x9aa6bf },
];
for (const m of minor) {
  const j = makeJelly({ scale: m.s, hue: new THREE.Color(m.a), hue2: new THREE.Color(m.b), tentacles: 24, seed: rand(0, 10) });
  j.position.set(...m.p); j.userData.base.set(...m.p);
  scene.add(j); jellies.push(j);
}

/* ---------------- 물고기 떼 (InstancedMesh + boids) ---------------- */
function fishGeometry() {
  // 몸통: 유선형 회전체(+x = 머리)
  const prof = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14; const x = -1 + t * 2;
    const r = Math.pow(Math.sin(Math.PI * Math.pow(t, .78)), .9) * .2 * (1 - .25 * t);
    prof.push(new THREE.Vector2(Math.max(r, .002), x));
  }
  const body = new THREE.LatheGeometry(prof, 12);
  body.rotateZ(-Math.PI / 2);
  body.scale(1, 1, .62);
  // 꼬리 지느러미
  const tail = new THREE.BufferGeometry();
  tail.setAttribute('position', new THREE.Float32BufferAttribute([-.92, 0, 0, -1.38, .34, 0, -1.24, 0, 0, -.92, 0, 0, -1.24, 0, 0, -1.38, -.3, 0], 3));
  // 등지느러미
  const dorsal = new THREE.BufferGeometry();
  dorsal.setAttribute('position', new THREE.Float32BufferAttribute([.15, .16, 0, -.35, .38, 0, -.45, .12, 0], 3));
  const ventral = new THREE.BufferGeometry();
  ventral.setAttribute('position', new THREE.Float32BufferAttribute([.05, -.14, 0, -.35, -.13, 0, -.3, -.28, 0], 3));
  for (const g of [tail, dorsal, ventral]) { g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(g.attributes.position.count * 2).fill(0), 2)); g.computeVertexNormals(); }
  const geo = mergeGeometries([body.toNonIndexed(), tail, dorsal, ventral]);
  geo.computeVertexNormals();
  return geo;
}
const FISH = lowPower ? 50 : 110;
const fishMat = new THREE.MeshStandardMaterial({ color: 0x1b3a48, metalness: .55, roughness: .38, side: THREE.DoubleSide, emissive: 0x041016 });
fishMat.onBeforeCompile = (sh) => {
  sh.uniforms.uTime = uTime;
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', `#include <common>
      uniform float uTime; attribute float aPhase; attribute float aSpeed; varying float vX; varying float vSide;`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      float sway = smoothstep(.5, -1.4, transformed.x);
      transformed.z += sin(uTime * (6. + aSpeed * 6.) + aPhase - transformed.x * 3.2) * .2 * sway;
      vX = transformed.x; vSide = transformed.y;`);
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', `#include <common>
      varying float vX; varying float vSide;`)
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float lateral = smoothstep(.035, .0, abs(vSide + .01)) * step(-.9, vX) * step(vX, .7);
      float photo = smoothstep(.03, .0, abs(vSide + .1)) * (.5 + .5 * sin(vX * 40.)) * step(-.8, vX);
      totalEmissiveRadiance += vec3(.25, .95, 1.) * (lateral * .55 + photo * .9);`);
};
const fishGeo = fishGeometry();
const phaseA = new Float32Array(FISH), speedA = new Float32Array(FISH);
for (let i = 0; i < FISH; i++) { phaseA[i] = rand(0, TAU); speedA[i] = Math.random(); }
fishGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phaseA, 1));
fishGeo.setAttribute('aSpeed', new THREE.InstancedBufferAttribute(speedA, 1));
const fish = new THREE.InstancedMesh(fishGeo, fishMat, FISH);
fish.frustumCulled = false;
scene.add(fish);

const F = Array.from({ length: FISH }, (_, i) => ({
  p: new THREE.Vector3(rand(-14, 14), rand(-40, 4), rand(-12, -2)),
  v: new THREE.Vector3(rand(-1, 1), rand(-.2, .2), rand(-.3, .3)).normalize().multiplyScalar(1.2),
  s: rand(.26, .5) * (i % 17 === 0 ? 1.7 : 1),
  maxV: rand(1.3, 2.1),
}));
const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0);
const acc = new THREE.Vector3(), d = new THREE.Vector3(), coh = new THREE.Vector3(), ali = new THREE.Vector3(), sep = new THREE.Vector3();

/* ---------------- 고래 (종별 로프트 모델 · 배경 회유 · W: 사냥) ---------------- */
const WK = (() => {
  const lerp = (a, b, t) => a + (b - a) * t;
  const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // Catmull-Rom 보간: 제어점에서 기울기가 끊기지 않아 표면에 굴곡 띠가 생기지 않음
  const curve = (pts, t) => {
    let i = 1; while (i < pts.length - 1 && t > pts[i][0]) i++;
    const v = (k) => pts[Math.max(0, Math.min(pts.length - 1, k))][1];
    const tt = (k) => pts[Math.max(0, Math.min(pts.length - 1, k))][0];
    const u = Math.min(1, Math.max(0, (t - tt(i - 1)) / (tt(i) - tt(i - 1))));
    const p0 = v(i - 2), p1 = v(i - 1), p2 = v(i), p3 = v(i + 1);
    const m1 = (p2 - p0) * .5 * (tt(i) - tt(i - 1)) / Math.max(1e-6, tt(i) - tt(i - 2)) * 2;
    const m2 = (p3 - p1) * .5 * (tt(i) - tt(i - 1)) / Math.max(1e-6, tt(i + 1) - tt(i - 1)) * 2;
    const u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * p1 + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * p2 + (u3 - u2) * m2;
  };
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    return lerp(lerp(hash(xi, yi), hash(xi + 1, yi), u), lerp(hash(xi, yi + 1), hash(xi + 1, yi + 1), u), v);
  };
  const fbm = (x, y) => noise(x, y) * .6 + noise(x * 2.3, y * 2.3) * .3 + noise(x * 5.1, y * 5.1) * .1;
  function loft(R, M, fn, flip = false) {
    const pos = [], col = [], part = [], jaw = [], span = [], idx = [];
    for (let i = 0; i < R; i++) for (let j = 0; j < M; j++) {
      const v = fn(i / (R - 1), j / M * Math.PI * 2);
      pos.push(...v.p); col.push(v.c.r, v.c.g, v.c.b); part.push(v.part); jaw.push(v.jaw || 0); span.push(v.span || 0);
    }
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < M; j++) {
      const a = i * M + j, b = i * M + (j + 1) % M, c = (i + 1) * M + j, d = (i + 1) * M + (j + 1) % M;
      if (flip) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1));
    g.setAttribute('aJaw', new THREE.Float32BufferAttribute(jaw, 1));
    g.setAttribute('aSpan', new THREE.Float32BufferAttribute(span, 1));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }
  return { lerp, sstep, curve, fbm, loft, C: (h) => new THREE.Color(h) };
})();

/* 종 공통 빌더: 몸통 프로파일(W·HT·HB·YC) + 단면 각짐(square) + 변위 + 색 + 지느러미 */
function buildWhale(sp) {
  const { lerp, sstep, curve, loft } = WK;
  const body = loft(lowPower ? 90 : 140, lowPower ? 40 : 56, (t, a) => {
    const s = Math.sin(a), c = Math.cos(a);
    const n = sp.square ? sp.square(t) : 2;
    const ss = Math.sign(s) * Math.pow(Math.abs(s), 2 / n), cc = Math.sign(c) * Math.pow(Math.abs(c), 2 / n);
    let ry = ss * (s > 0 ? curve(sp.HT, t) : curve(sp.HB, t)), rz = cc * curve(sp.W, t);
    if (sp.flatTop && s > 0 && t > sp.flatTop) ry *= lerp(1, .7 + .3 * Math.pow(Math.abs(s), 3), sstep(sp.flatTop, sp.flatTop + .12, t));
    const d = sp.displace ? sp.displace(t, a, s, c) : 0;
    return { p: [-1 + 2 * t, curve(sp.YC, t) + ry + s * d, rz + c * d], c: sp.color(t, a, s, c), part: 0, jaw: sp.jaw ? sp.jaw(t, s) : 0 };
  });
  const parts = [body];
  for (const side of [1, -1]) {
    const P = sp.pec, root = new THREE.Vector3(P.root[0], P.root[1], side * P.root[2]);
    const dir = new THREE.Vector3(P.dir[0], P.dir[1], side * P.dir[2]).normalize();
    const ca = new THREE.Vector3(1, 0, 0).addScaledVector(dir, -dir.x).normalize();
    const ta = new THREE.Vector3().crossVectors(dir, ca).normalize();
    parts.push(loft(30, 14, (s, b) => {
      const ctr = root.clone().addScaledVector(dir, s * P.L).addScaledVector(ca, -Math.sin(s * Math.PI) * P.L * .07);
      const round = P.paddle ? Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, s - .55) / .45, 2))) : 1 - .78 * s;
      const chord = (P.chord * round + .004) * (s < .05 ? .7 + s * 6 : 1);
      const cb = Math.cos(b), sb = Math.sin(b), th = P.chord * .17 * (1 - .6 * s) + .003;
      const p = ctr.clone().addScaledVector(ca, cb * chord * (cb > 0 ? .42 : .58)).addScaledVector(ta, sb * th);
      return { p: [p.x, p.y, p.z], c: P.color(s, (ta.y * sb) > 0), part: 1, span: s };
    }, true));
    const F = sp.fluke;
    parts.push(loft(28, 12, (s, b) => {
      const cz = side * (.015 + F.span * s), chord = F.chord * (1 - .75 * s) + .012;
      const cb = Math.cos(b), sb = Math.sin(b), th = .02 * (1 - .7 * s) + .003;
      const x = -1 - F.sweep * s * s + cb * chord * (cb > 0 ? .38 : .62);
      return { p: [x, sb * th, cz], c: F.color(s, sb > 0), part: 2, span: s };
    }, side > 0));
  }
  if (sp.dorsal) {
    const D = sp.dorsal, t0 = D.t, x0 = -1 + 2 * t0, y0 = curve(sp.YC, t0) + curve(sp.HT, t0) - .015;
    parts.push(loft(22, 12, (s, b) => {
      const chord = D.chord * Math.pow(1 - s, .8) + .006, cb = Math.cos(b), sb = Math.sin(b);
      const xc = x0 - D.rake * s * s, th = .018 * (1 - .75 * s) + .002;
      return { p: [xc + cb * chord * (cb > 0 ? .35 : .65), y0 + s * D.h, sb * th], c: D.color(s), part: 3, span: s };
    }));
  }
  return mergeGeometries(parts);
}

const { C: WC, sstep: wS, fbm: wF } = WK;
const SPECIES = {
  // 혹등고래: 긴 흰 가슴지느러미, 목 주름, 머리 결절
  humpback: {
    scale: 3.8, ambientScale: 4.4, speed: 2.2, mouth: [1.02, -.06], hinge: [.52, -.03], pleats: 1,
    W: [[0, .012], [.06, .022], [.16, .055], [.3, .15], [.45, .245], [.58, .29], [.7, .285], [.8, .245], [.88, .185], [.94, .125], [.98, .065], [1, .012]],
    HT: [[0, .016], [.06, .042], [.16, .08], [.3, .15], [.45, .205], [.58, .22], [.7, .19], [.8, .145], [.88, .1], [.94, .072], [.98, .045], [1, .01]],
    HB: [[0, .016], [.06, .042], [.16, .075], [.3, .145], [.45, .215], [.58, .265], [.7, .285], [.8, .27], [.88, .215], [.94, .15], [.98, .075], [1, .01]],
    YC: [[0, .01], [.2, 0], [.7, -.005], [.9, -.02], [1, -.03]], flatTop: .82,
    displace: (t, a, s) => .035 * Math.exp(-Math.pow((t - .335) / .035, 2)) * wS(.1, .9, s)
      + (t > .84 ? Math.pow(Math.max(0, Math.sin(t * 240) * Math.sin(a * 22)), 14) * .012 * wS(.84, .88, t) : 0) * (s > .25 ? 1 : 0),
    color(t, a, s, c) {
      const sj = s + (wF(t * 14, a * 3) - .5) * .18, st0 = .44 + .2 * (1 + sj);
      const throat = wS(st0, st0 + .07, t) * wS(.995, .94, t) * wS(-.16, -.42, sj);
      const col = WC(0x1a232b).lerp(WC(0x2a3640), wS(.35, .8, wF(t * 34, a * 5.5)) * .6);
      const patch = wS(-.45, -.8, s) * wS(.25, .36, t) * (1 - wS(.5, .6, t)) * wS(.5, .66, wF(t * 9 + 3, a * 3));
      col.lerp(WC(0xd2d9dc), Math.max(throat * .9, patch * .6));
      const sc = wF(t * 28 + 7, a * 26); if (sc > .8 && throat < .2) col.lerp(WC(0x8d9aa2), (sc - .8) * 3);
      if (Math.abs(t - .805) < .006 && Math.abs(s + .03) < .035 && Math.abs(c) > .9) col.setRGB(.01, .01, .012);
      if (t > .8 && Math.abs(s + .01) < .012) col.multiplyScalar(.45);
      return col;
    },
    jaw: (t, s) => (t > .76 && s < -.01 ? wS(.76, .82, t) : 0),
    pec: { root: [.42, -.14, .19], dir: [-.48, -.58, .66], L: .72, chord: .15, color: (s, up) => up ? WC(0x1a232b).lerp(WC(0xd2d9dc), wS(.15, .75, s) * .8 + .05) : WC(0xd2d9dc) },
    fluke: { span: .36, chord: .2, sweep: .12, color: (s, up) => up ? WC(0x1a232b) : WC(0xd2d9dc).lerp(WC(0x1a232b), s < .12 ? .7 : wS(.4, .7, Math.sin(s * 17) * .5 + .5) * .7) },
  },
  // 대왕고래: 가늘고 매우 긴 몸, 넓고 평평한 U자 머리, 작은 등지느러미, 얼룩진 청회색
  blue: {
    scale: 5.6, ambientScale: 6.8, speed: 2.6, mouth: [1.0, -.05], hinge: [.6, -.03], pleats: 1,
    W: [[0, .01], [.06, .02], [.16, .045], [.3, .095], [.45, .14], [.6, .16], [.72, .158], [.82, .148], [.9, .135], [.96, .11], [.99, .06], [1, .01]],
    HT: [[0, .012], [.06, .03], [.16, .055], [.3, .1], [.45, .135], [.6, .145], [.72, .13], [.82, .105], [.9, .08], [.96, .055], [.99, .03], [1, .008]],
    HB: [[0, .012], [.06, .03], [.16, .055], [.3, .1], [.45, .14], [.6, .16], [.72, .168], [.82, .158], [.9, .13], [.96, .09], [.99, .045], [1, .008]],
    YC: [[0, .005], [.5, 0], [1, -.01]], flatTop: .84,
    color(t, a, s) {
      const m = wF(t * 70, a * 9), col = WC(0x4a6274).lerp(WC(0x8aa0b0), wS(.5, .68, m) * .7);
      col.lerp(WC(0x6f8595), wS(-.2, -.7, s) * .5);
      const throat = wS(.56, .64, t) * wS(.995, .95, t) * wS(-.25, -.5, s);
      return col.lerp(WC(0xa9b8c2), throat * .7);
    },
    jaw: (t, s) => (t > .8 && s < -.01 ? wS(.8, .86, t) : 0),
    dorsal: { t: .2, h: .02, chord: .05, rake: .025, color: () => WC(0x4a6274) },
    pec: { root: [.46, -.11, .13], dir: [-.42, -.5, .76], L: .3, chord: .07, color: (s, up) => up ? WC(0x4a6274) : WC(0x8fa3b2) },
    fluke: { span: .3, chord: .15, sweep: .1, color: () => WC(0x435a6b) },
  },
  // 향유고래: 몸길이 1/3 의 사각 머리, 좁은 아래턱, 등 뒤쪽 혹·너클, 주름진 피부
  sperm: {
    scale: 4.4, ambientScale: 5.2, speed: 1.9, mouth: [.92, -.16], hinge: [.36, -.12], pleats: 0,
    W: [[0, .012], [.06, .025], [.16, .06], [.3, .13], [.45, .18], [.58, .2], [.66, .2], [.72, .19], [.8, .18], [.9, .175], [.97, .17], [.995, .12], [1, .02]],
    HT: [[0, .015], [.06, .04], [.16, .08], [.3, .15], [.45, .19], [.58, .2], [.66, .21], [.72, .22], [.8, .23], [.9, .235], [.97, .23], [.995, .16], [1, .02]],
    HB: [[0, .015], [.06, .035], [.16, .07], [.3, .13], [.45, .17], [.58, .18], [.66, .17], [.72, .15], [.8, .12], [.9, .1], [.97, .08], [.995, .05], [1, .01]],
    YC: [[0, 0], [.5, 0], [.75, .02], [1, .04]],
    square: (t) => 2 + 1.8 * wS(.62, .8, t),
    displace: (t, a, s) => (s > .55 ? .016 * Math.pow(Math.max(0, Math.sin(t * 72)), 2) * wS(.1, .16, t) * (1 - wS(.36, .42, t)) + .02 * Math.exp(-Math.pow((t - .4) / .07, 2)) : 0)
      + (t < .62 && Math.abs(s) < .85 ? .004 * Math.sin(t * 300 + wF(t * 20, a * 4) * 6) : 0),
    color(t, a, s) {
      const col = WC(0x2f3236).lerp(WC(0x4a4d52), wS(.4, .8, wF(t * 26, a * 6)) * .7);
      if (t < .62) col.multiplyScalar(.85 + .15 * Math.sin(t * 300));
      if (t > .7 && s < -.42 && s > -.7) col.lerp(WC(0xc8c6bf), .75);            // 흰 입술선
      if (s < -.75 && t > .3 && t < .6) col.lerp(WC(0x7d7f82), .4);
      return col;
    },
    jaw: (t, s) => (t > .7 && s < -.55 ? wS(.7, .76, t) : 0),
    pec: { root: [.4, -.13, .16], dir: [-.5, -.6, .62], L: .16, chord: .1, paddle: true, color: () => WC(0x2f3236) },
    fluke: { span: .34, chord: .2, sweep: .06, color: () => WC(0x2b2e32) },
  },
  // 범고래: 검은 몸, 흰 눈 반점·배·옆구리, 회색 안장 무늬, 높은 등지느러미
  orca: {
    scale: 2.5, ambientScale: 2.9, speed: 3.2, mouth: [1.0, -.04], hinge: [.72, -.04], pleats: 0,
    W: [[0, .012], [.06, .03], [.16, .07], [.3, .14], [.45, .19], [.58, .21], [.7, .2], [.8, .17], [.88, .13], [.94, .09], [.98, .05], [1, .01]],
    HT: [[0, .016], [.06, .045], [.16, .09], [.3, .16], [.45, .205], [.58, .215], [.7, .19], [.8, .15], [.88, .11], [.94, .075], [.98, .04], [1, .01]],
    HB: [[0, .016], [.06, .04], [.16, .08], [.3, .15], [.45, .2], [.58, .21], [.7, .19], [.8, .155], [.88, .11], [.94, .07], [.98, .035], [1, .008]],
    YC: [[0, .005], [.5, 0], [1, -.005]],
    color(t, a, s, c) {
      const BLACK = WC(0x0b0e11), WHITE = WC(0xe7ecee);
      const belly = s < -.5 + .12 * Math.sin(t * 9) && t > .22 && t < .96;
      const chin = t > .86 && s < -.15;
      const flank = t > .16 && t < .36 && s < .05 - (t - .16) * 1.6 && s > -.75;
      const eye = Math.pow((t - .835) / .05, 2) + Math.pow((s - .12) / .13, 2) < 1 && Math.abs(c) > .5;
      if (belly || chin || flank || eye) return WHITE;
      const saddle = t > .3 && t < .47 && s > .7;
      return saddle ? WC(0x5f666d) : BLACK;
    },
    jaw: (t, s) => (t > .86 && s < -.05 ? wS(.86, .9, t) : 0),
    dorsal: { t: .53, h: .5, chord: .15, rake: .1, color: () => WC(0x0b0e11) },
    pec: { root: [.36, -.15, .17], dir: [-.45, -.65, .6], L: .26, chord: .15, paddle: true, color: () => WC(0x0b0e11) },
    fluke: { span: .3, chord: .17, sweep: .08, color: (s, up) => up ? WC(0x0b0e11) : WC(0xd9dee0).lerp(WC(0x0b0e11), s < .15 || s > .85 ? .9 : .2) },
  },
};

function makeWhaleMat(sp) {
  const u = { uOpen: { value: 0 }, uSwim: { value: 1 }, uHinge: { value: new THREE.Vector2(...sp.hinge) }, uPleats: { value: sp.pleats } };
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .05, roughness: .45, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u); sh.uniforms.uTime = uTime;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uTime; uniform float uOpen; uniform float uSwim; uniform vec2 uHinge;
        attribute float aPart; attribute float aJaw; attribute float aSpan; varying float vPart; varying vec3 vP;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vPart = aPart; vP = position;
        if (aJaw > 0.) {
          float ang = -uOpen * .42 * aJaw; vec2 q = transformed.xy - uHinge;
          transformed.xy = uHinge + mat2(cos(ang), sin(ang), -sin(ang), cos(ang)) * q;
        }
        if (aPart > .5 && aPart < 1.5) transformed.y += sin(uTime * 1.3 + 1.) * .06 * aSpan * aSpan;
        float tw = smoothstep(.3, -1.1, transformed.x);
        transformed.y += sin(uTime * 1.9 * uSwim - transformed.x * 2.1) * .12 * tw * tw;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uPleats; varying float vPart; varying vec3 vP;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (vPart < .5 && uPleats > .5) {
          float ang = atan(vP.y + .01, abs(vP.z));
          float wm = smoothstep(.32, .5, dot(diffuseColor.rgb, vec3(.333)));
          float g = pow(.5 + .5 * cos(ang * 46.), 7.);
          float fade = smoothstep(-.1, .1, vP.x) * smoothstep(.99, .9, vP.x) * smoothstep(-.02, -.08, vP.y);
          diffuseColor.rgb *= 1. - .4 * g * wm * fade;
        }
        if (!gl_FrontFacing && vPart < .5) diffuseColor.rgb = vec3(.32, .12, .13);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float fr = pow(1. - abs(dot(normalize(normal), normalize(vViewPosition))), 3.);
        totalEmissiveRadiance += vec3(.05, .12, .2) * fr + diffuseColor.rgb * vec3(.2, .25, .3);`);
  };
  return { mat, u };
}

const WHALE_GEO = {};
const whaleGeo = (k) => (WHALE_GEO[k] ??= buildWhale(SPECIES[k]));
function makeWhaleMesh(k) {
  const { mat, u } = makeWhaleMat(SPECIES[k]);
  const m = new THREE.Mesh(whaleGeo(k), mat);
  m.visible = false; m.frustumCulled = false; scene.add(m);
  return { mesh: m, u, sp: SPECIES[k], key: k };
}

// 사냥꾼(W 키): 혹등·범고래·향유 중 무작위
const HUNTERS = ['humpback', 'orca', 'sperm'];
const hunterPool = {};
let hunter = null, whale = null, uOpen = { value: 0 }, uSwim = { value: 1 }, mouthLocal = new THREE.Vector3(1.02, -.06, 0);
function pickHunter() {
  const k = HUNTERS[Math.floor(Math.random() * HUNTERS.length)];
  hunter = hunterPool[k] ??= makeWhaleMesh(k);
  whale = hunter.mesh; uOpen = hunter.u.uOpen; uSwim = hunter.u.uSwim;
  mouthLocal = new THREE.Vector3(hunter.sp.mouth[0], hunter.sp.mouth[1], 0);
  whale.scale.setScalar(hunter.sp.scale * (small ? .7 : 1));
}
pickHunter();

// 배경 회유: 여러 종이 멀리서 천천히 화면을 가로지른다
const AMBIENT_KEYS = ['humpback', 'blue', 'sperm', 'orca'];
const ambientPool = {};
const ambient = [];
let ambientNext = 3;
const aTmp = new THREE.Vector3(), aQ = new THREE.Quaternion(), aE = new THREE.Euler(0, 0, 0, 'YZX');
/** 진행 방향 → 회전. setFromUnitVectors 는 정반대 방향에서 임의 축으로 180° 돌아 배가 위로 뒤집힐 수 있다. */
function headingQuat(dir, roll, out) {
  aE.set(roll, Math.atan2(-dir.z, dir.x), Math.asin(Math.max(-1, Math.min(1, dir.y))));
  return out.setFromEuler(aE);
}
const FORCE_WHALE = new URLSearchParams(location.search).get('whale'); // 디버그: ?whale=blue 처럼 종을 지정해 가까이 띄움
function spawnAmbient() {
  const busy = new Set(ambient.map((a) => a.key));
  const free = AMBIENT_KEYS.filter((k) => !busy.has(k));
  if (!free.length) return;
  const k = SPECIES[FORCE_WHALE] ? FORCE_WHALE : free[Math.floor(Math.random() * free.length)];
  if (SPECIES[FORCE_WHALE] && busy.has(k)) return;
  const w = ambientPool[k] ??= makeWhaleMesh(k);
  const side = Math.random() < .5 ? -1 : 1, z = rand(-15, -9);
  const sc = w.sp.ambientScale * (small ? .65 : 1);
  w.mesh.scale.setScalar(sc);
  w.mesh.visible = true;
  const p = FORCE_WHALE ? new THREE.Vector3(-side * 6, camY - 1, -4) : new THREE.Vector3(-side * (30 + sc * 2), camY + rand(-5, 4), z);
  ambient.push({ ...w, side, sc, p, v: w.sp.speed * (FORCE_WHALE ? .35 : rand(.85, 1.15)), phase: rand(0, 6.28), pitch: FORCE_WHALE ? 0 : rand(-.08, .08) });
}
function stepAmbient(dt, t) {
  ambientNext -= dt;
  if (ambientNext <= 0 && ambient.length < (lowPower ? 1 : 2)) { spawnAmbient(); ambientNext = rand(9, 18); }
  for (let i = ambient.length - 1; i >= 0; i--) {
    const a = ambient[i];
    a.p.x += a.side * a.v * dt;
    // 카메라 깊이를 천천히 따라가되 물결처럼 오르내림
    const ty = camY + Math.sin(t * .18 + a.phase) * 2.2 + a.pitch * 30;
    a.p.y += (ty - a.p.y) * Math.min(1, dt * .25);
    aTmp.set(a.side, Math.cos(t * .18 + a.phase) * .06 + a.pitch, 0).normalize();
    headingQuat(aTmp, 0, aQ);
    a.mesh.quaternion.slerp(aQ, Math.min(1, dt * 2));
    a.mesh.position.copy(a.p);
    a.u.uSwim.value = .55 + a.v * .12;
    if (Math.abs(a.p.x) > 32 + a.sc * 2.2) { a.mesh.visible = false; ambient.splice(i, 1); }
  }
}
const whaleLight = new THREE.PointLight(0xa9e6ff, 0, 22, 1.4);
scene.add(whaleLight);
const W = { state: 'off', p: new THREE.Vector3(), dir: new THREE.Vector3(1, 0, 0), speed: 0, timer: 0, eaten: 0, exit: 1, roll: 0, mouth: new THREE.Vector3(), target: null };
const wDesired = new THREE.Vector3(), wQ = new THREE.Quaternion(), wRoll = new THREE.Quaternion(), wPrev = new THREE.Vector3();
let hud = null, hudTimer = 0;
function whaleHud(text) {
  if (!hud) {
    hud = document.createElement('div');
    hud.setAttribute('role', 'status');
    hud.style.cssText = 'position:fixed;left:50%;top:84px;transform:translateX(-50%);z-index:60;padding:10px 18px;border-radius:999px;background:rgba(6,18,30,.72);border:1px solid rgba(127,233,255,.28);color:#dff8ff;font-size:13px;font-weight:600;letter-spacing:-.01em;backdrop-filter:blur(10px);box-shadow:0 0 30px rgba(94,234,212,.18);transition:opacity .4s;pointer-events:none;white-space:nowrap';
    document.body.appendChild(hud);
  }
  hud.textContent = text; hud.style.opacity = 1;
}
function summonWhale() {
  if (W.state === 'hunt') { W.state = 'leave'; return; }
  if (W.state !== 'off') return;
  pickHunter();
  W.exit = Math.random() < .5 ? -1 : 1;
  W.p.set(-W.exit * 24, camY + rand(-1.5, 2.5), -3.5);
  W.dir.set(W.exit, rand(-.1, .1), 0).normalize();
  W.speed = 5; W.timer = 0; W.eaten = 0; W.state = 'hunt';
  whale.visible = true;
  whaleHud('Whale · hunting');
}
function stepWhale(dt, t) {
  if (W.state === 'off') {
    if (hud && hudTimer > 0 && (hudTimer -= dt) <= 0) hud.style.opacity = 0;
    return;
  }
  W.timer += dt;
  W.mouth.copy(mouthLocal); whale.localToWorld(W.mouth);
  let tgtDist = 99;
  if (W.state === 'hunt') {
    let best = null, bd = Infinity;
    // 화면 안(시야 범위)의 물고기만 우선 사냥, 없으면 전체에서
    const vw = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 18, hw = vw * camera.aspect * .85, hh = vw * .85;
    let anyIn = false;
    for (const f of F) if (!f.dead && Math.abs(f.p.x) < hw && Math.abs(f.p.y - camY) < hh) { anyIn = true; break; }
    for (const f of F) {
      if (f.dead) continue;
      if (anyIn && (Math.abs(f.p.x) > hw || Math.abs(f.p.y - camY) > hh)) continue;
      // 진행 방향 앞쪽 물고기를 선호(급선회 방지)
      d.subVectors(f.p, W.mouth); let q = d.lengthSq() * (1.6 - .6 * d.normalize().dot(W.dir));
      if (q < bd) { bd = q; best = f; }
    }
    if (!best || W.timer > 50) { W.state = 'leave'; }
    else {
      wDesired.subVectors(best.p, W.mouth); tgtDist = wDesired.length(); wDesired.normalize();
      W.target = best;
    }
  }
  if (W.state === 'leave') {
    wDesired.set(W.exit, .12, 0).normalize();
    if (Math.abs(W.p.x) > 26) {
      W.state = 'off'; whale.visible = false; whaleLight.intensity = 0;
      whaleHud(`Whale · ${W.eaten} caught`);
      hudTimer = 3.5;
      for (const f of F) if (f.dead) f.respawnAt = t + rand(1.5, 6);
      uOpen.value = 0;
      return;
    }
  }
  // 깊이·화면 범위 유지
  if (W.state === 'hunt') { const lim = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 18 * camera.aspect * .8; if (W.p.x > lim) wDesired.x -= .9; if (W.p.x < -lim) wDesired.x += .9; }
  if (W.p.z > -1.5) wDesired.z -= .6; if (W.p.z < -7) wDesired.z += .6;
  if (W.p.y > camY + 5) wDesired.y -= .7; if (W.p.y < camY - 5) wDesired.y += .7;
  if (W.p.y < FLOOR_Y + 3) wDesired.y += .8;
  wDesired.normalize();
  wPrev.copy(W.dir);
  W.dir.lerp(wDesired, Math.min(1, dt * (W.state === 'hunt' ? 2.4 : 1.2))).normalize();
  const want = W.state === 'hunt' ? (tgtDist < 4 ? 8.5 : 6.5) : 5.5;
  W.speed += (want - W.speed) * Math.min(1, dt * 1.5);
  W.p.addScaledVector(W.dir, W.speed * dt);
  // 자세: 진행 방향 + 선회 시 기울기
  const turn = (wPrev.x * W.dir.z - wPrev.z * W.dir.x) / Math.max(dt, 1e-3);
  W.roll += (THREE.MathUtils.clamp(-turn * .5, -.6, .6) - W.roll) * Math.min(1, dt * 3);
  headingQuat(W.dir, W.roll, wQ);
  whale.quaternion.copy(wQ);
  whale.position.copy(W.p);
  uSwim.value = .8 + W.speed * .12;
  uOpen.value += ((W.state === 'hunt' && tgtDist < 3.8 ? 1 : 0) - uOpen.value) * Math.min(1, dt * 6);
  whaleLight.position.copy(W.p).add(new THREE.Vector3(0, 2.5, 3));
  whaleLight.intensity += (22 - whaleLight.intensity) * Math.min(1, dt * 2);
  // 꿀꺽
  const eatR = 1.25 + uOpen.value * .5;
  for (const f of F) {
    if (f.dead) continue;
    if (f.p.distanceToSquared(W.mouth) < eatR * eatR) {
      f.dead = true; f.respawnAt = 0; W.eaten++;
      emitSpark(f.p, 8, .25);
    }
  }
  if (Math.random() < dt * 14) emitSpark(new THREE.Vector3().copy(W.p).addScaledVector(W.dir, -rand(0, 2)), 1, .6);
  if (W.state === 'hunt') {
    const left = F.reduce((n, f) => n + (f.dead ? 0 : 1), 0);
    whaleHud(`Whale · ${W.eaten} caught · ${left} left`);
  }
}

/* ---------------- 해저 지형 ---------------- */
const FLOOR_Y = -46;
{
  const g = new THREE.PlaneGeometry(120, 70, 160, 90);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const h = Math.sin(x * .18) * Math.cos(z * .22) * 1.4 + Math.sin(x * .55 + z * .4) * .45 + Math.sin(x * 1.7 - z * 1.3) * .12 + Math.max(0, Math.sin(x * .07 + 1.2)) * 3.0;
    p.setY(i, h);
  }
  g.computeVertexNormals();
  const floor = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x0b1d24, roughness: .95, metalness: 0 }));
  floor.position.set(0, FLOOR_Y, -14);
  scene.add(floor);
  // 열수구 발광 군락
  const ventMat = new THREE.MeshBasicMaterial({ color: 0x5ff2e6 });
  const ventGeo = new THREE.CylinderGeometry(.03, .05, 1, 6); ventGeo.translate(0, .5, 0);
  const tips = new THREE.InstancedMesh(ventGeo, ventMat, 220);
  for (let i = 0; i < 220; i++) {
    const cx = (i % 4 - 1.5) * 9 + rand(-2.5, 2.5), cz = -8 - rand(0, 10);
    tmpM.compose(new THREE.Vector3(cx, FLOOR_Y + .6, cz), new THREE.Quaternion().setFromEuler(new THREE.Euler(rand(-.3, .3), 0, rand(-.3, .3))), new THREE.Vector3(1, rand(.4, 1.6), 1));
    tips.setMatrixAt(i, tmpM);
    tips.setColorAt(i, new THREE.Color().setHSL(rand(.45, .55), .9, rand(.55, .8)));
  }
  scene.add(tips);
}

/* ---------------- 발광 플랑크톤 · 먹이 · 충격파 ---------------- */
const SPARK = 260;
const spGeo = new THREE.BufferGeometry();
const spPos = new Float32Array(SPARK * 3), spLife = new Float32Array(SPARK);
spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
spGeo.setAttribute('aLife', new THREE.BufferAttribute(spLife, 1));
const spVel = Array.from({ length: SPARK }, () => new THREE.Vector3());
const spMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { uPR: { value: renderer.getPixelRatio() } },
  vertexShader: `attribute float aLife; uniform float uPR; varying float vL; void main(){ vL = aLife; vec4 mv = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * mv; gl_PointSize = (2. + 6. * aLife) * uPR * (10. / -mv.z); }`,
  fragmentShader: `varying float vL; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(.4,1.,.95) * smoothstep(.5,0.,d) * vL * 1.6, 1.); }`,
});
const sparks = new THREE.Points(spGeo, spMat); sparks.frustumCulled = false; scene.add(sparks);
let spHead = 0;
function emitSpark(p, n = 2, spread = .3) {
  for (let k = 0; k < n; k++) {
    const i = spHead = (spHead + 1) % SPARK;
    spPos[i * 3] = p.x + rand(-spread, spread); spPos[i * 3 + 1] = p.y + rand(-spread, spread); spPos[i * 3 + 2] = p.z + rand(-spread, spread);
    spVel[i].set(rand(-.3, .3), rand(-.1, .4), rand(-.3, .3));
    spLife[i] = 1;
  }
}

const foods = [];
const foodGeo = new THREE.SphereGeometry(.06, 8, 8);
const foodMat = new THREE.MeshBasicMaterial({ color: 0xffd9a0 });
function dropFood(at) {
  for (let i = 0; i < 14; i++) {
    const m = new THREE.Mesh(foodGeo, foodMat);
    m.position.set(at.x + rand(-1.6, 1.6), at.y + rand(2, 5), at.z + rand(-1, 1));
    m.userData.vy = rand(-.4, -.2);
    scene.add(m); foods.push(m);
  }
}

const rings = [];
const ringGeo = new THREE.RingGeometry(.96, 1, 96);
function shock(at) {
  const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0x8ff7ff, transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  m.position.copy(at); m.lookAt(camera.position); m.userData.t = 0;
  scene.add(m); rings.push(m);
  for (const f of F) {
    d.subVectors(f.p, at); const L = d.length();
    if (L < 6) f.v.addScaledVector(d.normalize(), (6 - L) * 1.6);
  }
  emitSpark(at, 30, .8);
}

/* ---------------- 포스트 프로세싱 ---------------- */
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), lowPower ? .45 : .5, .5, .28);
composer.addPass(bloom);
composer.addPass(new OutputPass());

/* ---------------- 입력 / 스크롤 ---------------- */
const pointer = new THREE.Vector2(0, 0), pointerS = new THREE.Vector2(0, 0);
let pointerMoved = 0;
const ray = new THREE.Raycaster();
const pointerWorld = new THREE.Vector3();
const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
addEventListener('pointermove', (e) => {
  pointer.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  pointerMoved = 1;
}, { passive: true });
function worldAtPointer(z = 0) {
  plane.constant = -z;
  ray.setFromCamera(pointer, camera);
  ray.ray.intersectPlane(plane, pointerWorld);
  return pointerWorld;
}
addEventListener('pointerdown', (e) => {
  if (e.target.closest('a,button,input,select,textarea,summary,[role=button],.demo-modal,.lightbox')) return;
  shock(worldAtPointer(0).clone());
});
addEventListener('keydown', (e) => {
  if (e.target.closest('input,textarea,select,[contenteditable]') || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'f' || e.key === 'F') dropFood(worldAtPointer(0).clone());
  if (e.key === 'w' || e.key === 'W' || e.key === 'ㅈ') summonWhale();
});
document.querySelectorAll('[data-whale]').forEach((b) => b.addEventListener('click', summonWhale));
document.querySelectorAll('[data-feed]').forEach((b) => b.addEventListener('click', () => dropFood(new THREE.Vector3(rand(-3, 3), camY, 0))));

let scrollP = 0;
const readScroll = () => {
  const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
  scrollP = Math.min(1, Math.max(0, scrollY / max));
};
addEventListener('scroll', readScroll, { passive: true });

const depthEl = document.querySelector('[data-depth]');
const depthBar = document.querySelector('[data-depth-bar]');

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  composer.setSize(w, h);
  bloom.resolution.set(w * (lowPower ? .5 : .75), h * (lowPower ? .5 : .75));
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  readScroll();
}
addEventListener('resize', resize);
resize();

/* ---------------- 루프 ---------------- */
let camY = 0, last = performance.now(), running = true;
const heroAnchor = new THREE.Vector3();
const drag = new THREE.Vector3();

function heroTarget(t) {
  // 데스크톱: 히어로 오른쪽, 하위 페이지: 오른쪽 위 멀리 / 모바일: 중앙 뒤쪽
  const aspect = camera.aspect;
  const xOff = small ? 0 : Math.min(6.2, 3.0 * aspect);
  const base = small ? new THREE.Vector3(2.8, isHome ? 4.6 : 2.6, -10)
    : isHome ? new THREE.Vector3(xOff + 1.6, 2.2, -8) : new THREE.Vector3(xOff + 1, 1.6, -4);
  if (!isHome) base.y += camY;
  base.x += Math.sin(t * .21) * .5;
  base.y += Math.sin(t * .33) * .35;
  return base;
}

function step(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  uTime.value += dt;
  const t = uTime.value;

  // 카메라: 스크롤로 하강, 포인터로 시차
  const targetY = -scrollP * (Math.abs(FLOOR_Y) - 8);
  camY += (targetY - camY) * Math.min(1, dt * 3.2);
  pointerS.lerp(pointer, Math.min(1, dt * 2.5));
  camera.position.set(pointerS.x * 1.4, camY + pointerS.y * .8, 14);
  camera.lookAt(pointerS.x * .4, camY + pointerS.y * .25, 0);
  dome.position.copy(camera.position);
  dome.material.uniforms.uDepth.value = scrollP;
  snowMat.uniforms.uCamY.value = camY;
  scene.fog.density = .042 + scrollP * .02;
  rayMat.uniforms.uFade.value = 1 - Math.min(1, scrollP * 1.8);
  rays.children.forEach((r) => { r.rotation.z += Math.sin(t * .2 + r.userData.sway) * .0006; });
  sun.intensity = .9 * (1 - scrollP * .7);

  if (depthEl) depthEl.textContent = String(Math.round(200 + scrollP * 3800)).padStart(4, '0');
  if (depthBar) depthBar.style.transform = `scaleY(${scrollP})`;

  // 해파리: 수축 펄스 + 추진
  for (const j of jellies) {
    const u = j.userData;
    const cyc = (t * .55 + u.phase) % 1;
    const pulse = cyc < .32 ? Math.sin(cyc / .32 * Math.PI * .5) : Math.pow(1 - (cyc - .32) / .68, 2);
    u.uPulse.value = pulse;
    if (j === hero) {
      const tgt = heroTarget(t);
      if (pointerMoved && !small) {
        const w = worldAtPointer(0);
        tgt.x += (w.x - tgt.x) * .08; tgt.y += (w.y - tgt.y) * .08;
      }
      tgt.y += pulse * .25;
      drag.subVectors(tgt, j.position);
      j.position.addScaledVector(drag, Math.min(1, dt * 1.4));
      u.tMat.uniforms.uDrag.value.lerp(drag.clone().multiplyScalar(-.35).clampLength(0, 1.4), Math.min(1, dt * 2));
      j.rotation.z = -drag.x * .06 + Math.sin(t * .4) * .05;
      j.rotation.x = drag.y * .03;
      j.rotation.y += dt * .08;
      jellyLight.position.copy(j.position).add(new THREE.Vector3(0, -.4, 1));
      jellyLight.intensity = 16 + pulse * 14;
    } else {
      j.position.set(u.base.x + Math.sin(t * .15 + u.phase) * 1.2, u.base.y + Math.sin(t * .23 + u.phase) * .8 + pulse * .2, u.base.z);
      j.rotation.y += dt * .1;
      j.rotation.z = Math.sin(t * .3 + u.phase) * .12;
    }
  }

  // boids
  const center = hero.position;
  for (let i = 0; i < FISH; i++) {
    const f = F[i];
    if (f.dead) {
      if (f.respawnAt && t > f.respawnAt && W.state === 'off') {
        const side = Math.random() < .5 ? -1 : 1;
        f.dead = false; f.respawnAt = 0;
        f.p.set(side * 16, camY + rand(-6, 6), rand(-12, -3));
        f.v.set(-side * 1.5, rand(-.2, .2), rand(-.3, .3));
      } else { tmpM.makeScale(0, 0, 0); fish.setMatrixAt(i, tmpM); continue; }
    }
    acc.set(0, 0, 0); coh.set(0, 0, 0); ali.set(0, 0, 0); sep.set(0, 0, 0);
    let n = 0;
    for (let k = 0; k < FISH; k++) {
      if (k === i) continue;
      const o = F[k];
      if (o.dead) continue;
      d.subVectors(f.p, o.p);
      const L2 = d.lengthSq();
      if (L2 < 9) {
        n++; coh.add(o.p); ali.add(o.v);
        if (L2 < .8) sep.addScaledVector(d, 1 / (L2 + .05));
      }
    }
    if (n) {
      coh.divideScalar(n).sub(f.p).multiplyScalar(.35);
      ali.divideScalar(n).sub(f.v).multiplyScalar(.5);
      acc.add(coh).add(ali);
    }
    acc.addScaledVector(sep, .9);
    // 해파리 회피(쏘임!) + 주변 순환 흐름
    d.subVectors(f.p, center); const Lc = d.length();
    if (Lc < 3.2) acc.addScaledVector(d.normalize(), (3.2 - Lc) * 3);
    // 고래: 몸통에서는 도망, 입 앞에서는 빨려 들어감
    let panic = 1;
    if (W.state !== 'off') {
      d.subVectors(f.p, W.p); const Lw = d.length();
      if (Lw < 7) { acc.addScaledVector(d.normalize(), (7 - Lw) * 2.2); panic = 1.9; }
      d.subVectors(W.mouth, f.p); const Lm = d.length();
      if (Lm < 3.2 && uOpen.value > .3) acc.addScaledVector(d.normalize(), (3.2 - Lm) * 9 * uOpen.value);
    }
    // 먹이 추적
    let best = null, bd = 49;
    for (const m of foods) { const q = f.p.distanceToSquared(m.position); if (q < bd) { bd = q; best = m; } }
    if (best) { d.subVectors(best.position, f.p); acc.addScaledVector(d.normalize(), 3.2); if (bd < .09) best.userData.eaten = true; }
    // 경계: 카메라 주변 박스로 부드럽게 되돌림
    const by = camY - 2;
    if (f.p.x > 15) acc.x -= (f.p.x - 15); if (f.p.x < -15) acc.x -= (f.p.x + 15);
    if (f.p.z > -1) acc.z -= (f.p.z + 1) * 2; if (f.p.z < -14) acc.z -= (f.p.z + 14);
    if (f.p.y > by + 9) acc.y -= (f.p.y - by - 9) * .4; if (f.p.y < by - 9) acc.y -= (f.p.y - by + 9) * .4;
    if (f.p.y < FLOOR_Y + 2) acc.y += 2;
    acc.y -= f.v.y * .6; // 수평 유영 선호
    f.v.addScaledVector(acc, dt);
    const sp = f.v.length();
    if (sp > f.maxV * panic) f.v.multiplyScalar(f.maxV * panic / sp);
    if (sp < .5) f.v.multiplyScalar(.5 / Math.max(sp, .001));
    f.p.addScaledVector(f.v, dt);
    tmpQ.setFromUnitVectors(X, d.copy(f.v).normalize());
    tmpS.setScalar(f.s);
    tmpM.compose(f.p, tmpQ, tmpS);
    fish.setMatrixAt(i, tmpM);
  }
  fish.instanceMatrix.needsUpdate = true;
  stepWhale(dt, t);
  stepAmbient(dt, t);

  // 먹이
  for (let i = foods.length - 1; i >= 0; i--) {
    const m = foods[i];
    m.position.y += m.userData.vy * dt; m.position.x += Math.sin(t * 2 + i) * dt * .1;
    if (m.userData.eaten || m.position.y < camY - 12) { emitSpark(m.position, 4, .1); scene.remove(m); foods.splice(i, 1); }
  }

  // 포인터 궤적 발광 플랑크톤
  for (let i = 0; i < SPARK; i++) {
    if (spLife[i] <= 0) continue;
    spLife[i] = Math.max(0, spLife[i] - dt * .9);
    spPos[i * 3] += spVel[i].x * dt; spPos[i * 3 + 1] += spVel[i].y * dt; spPos[i * 3 + 2] += spVel[i].z * dt;
  }
  spGeo.attributes.position.needsUpdate = true; spGeo.attributes.aLife.needsUpdate = true;

  // 충격파
  for (let i = rings.length - 1; i >= 0; i--) {
    const r = rings[i]; r.userData.t += dt;
    const k = r.userData.t / 1.2;
    r.scale.setScalar(.2 + k * 6); r.material.opacity = .8 * (1 - k);
    if (k >= 1) { scene.remove(r); r.material.dispose(); rings.splice(i, 1); }
  }

  composer.render();
}

function loop(now) {
  if (!running) return;
  step(now);
  requestAnimationFrame(loop);
}
document.addEventListener('visibilitychange', () => {
  running = !document.hidden && !reduce;
  if (running) { last = performance.now(); requestAnimationFrame(loop); }
});
if (reduce) { uTime.value = 3; step(performance.now()); step(performance.now() + 16); }
else requestAnimationFrame(loop);
canvas.classList.add('ready');
