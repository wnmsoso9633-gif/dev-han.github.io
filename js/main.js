// dev-han portfolio — Deep Sea (Mature / Scientific Silhouette Edition)
// 화면 전체가 심해: 아귀 · 랜턴피시 · 손도끼고기 · 독사고기 · 흑룡어 · 해파리 · 빗해파리 · 심해새우 · 고래
// 유아틱한 원색/눈 하이라이트/게임적 요소를 덜어내고, 묵직한 실루엣과 절제된 생물발광·음향탐지(탐조등) 톤으로 정제
(function () {
  "use strict";

  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var TAU = Math.PI * 2;
  var depthP = 0;
  var rnd = function (a, b) { return a + Math.random() * (b - a); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var pick = function (a) { return a[(Math.random() * a.length) | 0]; };

  var softDot = function (g, x, y, r, rgb, a) {
    if (!(r > 0)) return;
    var gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, "rgba(" + rgb + "," + a + ")");
    gr.addColorStop(1, "rgba(" + rgb + ",0)");
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  };

  /* ======================================================
     물고기 — 해부학적 실루엣 & 생물발광 렌더러
     ====================================================== */
  var SEG = 18;
  var rgba = function (rgb, a) {
    return "rgba(" + rgb + "," + (a < 0 ? 0 : a > 1 ? 1 : a).toFixed(3) + ")";
  };

  var bakeProfile = function (pts) {
    var out = new Float32Array(SEG + 1), i, j, s;
    for (i = 0; i <= SEG; i++) {
      s = i / SEG;
      out[i] = pts[pts.length - 1][1];
      for (j = 1; j < pts.length; j++) {
        if (s <= pts[j][0]) {
          var a = pts[j - 1], b = pts[j];
          out[i] = a[1] + (b[1] - a[1]) * (s - a[0]) / ((b[0] - a[0]) || 1);
          break;
        }
      }
    }
    var sm = out.slice();
    for (i = 1; i < SEG; i++) sm[i] = out[i - 1] * 0.25 + out[i] * 0.5 + out[i + 1] * 0.25;
    return sm;
  };

  var glowCache = {};
  var glow = function (g, x, y, r, rgb, a) {
    if (!(r > 0) || !(a > 0)) return;
    var c = glowCache[rgb];
    if (!c) {
      c = document.createElement("canvas");
      c.width = c.height = 64;
      var x2 = c.getContext("2d"), gr = x2.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, "rgba(" + rgb + ",1)");
      gr.addColorStop(0.22, "rgba(" + rgb + ",0.45)");
      gr.addColorStop(0.55, "rgba(" + rgb + ",0.1)");
      gr.addColorStop(1, "rgba(" + rgb + ",0)");
      x2.fillStyle = gr;
      x2.fillRect(0, 0, 64, 64);
      glowCache[rgb] = c;
    }
    var pa = g.globalAlpha;
    g.globalAlpha = pa * Math.min(1, a);
    g.drawImage(c, x - r, y - r, r * 2, r * 2);
    g.globalAlpha = pa;
  };

  var TEX = {};
  var texture = function (name) {
    if (TEX[name]) return TEX[name];
    var c = document.createElement("canvas"), x = c.getContext("2d"), i, j;
    if (name === "scales") {
      c.width = 10; c.height = 12; x.strokeStyle = "rgba(180,215,230,0.6)"; x.lineWidth = 0.6;
      for (i = -1; i <= 2; i++) for (j = -1; j <= 2; j++) {
        x.beginPath(); x.arc(i * 10, j * 12, 6.4, Math.PI * 0.5, Math.PI * 1.5); x.stroke();
        x.beginPath(); x.arc(i * 10 + 5, j * 12 + 6, 6.4, Math.PI * 0.5, Math.PI * 1.5); x.stroke();
      }
    } else {
      c.width = c.height = 64;
      for (i = 0; i < 1100; i++) {
        x.fillStyle = Math.random() < 0.25 ? "rgba(180,210,225,0.14)" : "rgba(0,0,0,0.6)";
        x.fillRect(Math.random() * 64, Math.random() * 64, 1, 1);
      }
    }
    return (TEX[name] = c);
  };

  var patternOf = function (g, name, k) {
    var key = "_pat_" + name;
    if (!g[key]) g[key] = g.createPattern(texture(name), "repeat");
    var p = g[key];
    if (p && p.setTransform && window.DOMMatrix) p.setTransform(new DOMMatrix([k, 0, 0, k, 0, 0]));
    return p;
  };

  var finShape = function (sh, u) {
    if (sh === "tri") return u < 0.2 ? 0.45 + u * 2.75 : 1 - (u - 0.2) * 0.85;
    if (sh === "even") return Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.04)), 0.3) * (0.8 + 0.2 * (1 - u));
    return Math.pow(Math.sin(Math.PI * u), 0.75);
  };

  var fang = function (g, x0, y0, x1, y1, w) {
    var gr = g.createLinearGradient(x0, y0, x1, y1), mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    gr.addColorStop(0, "rgba(210,225,232,0.68)");
    gr.addColorStop(1, "rgba(210,225,232,0.08)");
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(x0 - w, y0);
    g.quadraticCurveTo(mx - w * 0.5, my, x1, y1);
    g.quadraticCurveTo(mx + w * 0.7, my, x0 + w, y0);
    g.closePath();
    g.fill();
  };

  /* 종 정의 — 채도를 낮춘 딥 슬레이트·먹빛 팔레트와 절제된 발광 컬러 */
  var SPECIES = {
    lantern: {
      len: [15, 22], speed: [26, 40], bf: 0.8,
      top: [[0, 0.004], [0.05, 0.048], [0.18, 0.082], [0.38, 0.094], [0.62, 0.08], [0.86, 0.044], [1, 0.03]],
      bot: [[0, 0.012], [0.06, 0.05], [0.22, 0.082], [0.46, 0.085], [0.72, 0.058], [0.9, 0.032], [1, 0.028]],
      col: ["#070d14", "#182633", "#364958"], silver: 0.42, irid: 0.12, scales: 0.1, ss: 0.07,
      eye: { s: 0.1, y: 0.014, r: 0.044, iris: "rgba(95,125,135,0.45)" }, mouth: 0.15, gill: 0.21,
      tail: { type: "fork", len: 0.24, h: 0.12 }, fin: "110,150,170", finA: 0.22,
      fins: [
        { k: "d", a: 0.36, b: 0.56, h: 0.072, shape: "tri" },
        { k: "d", a: 0.78, b: 0.84, h: 0.02, shape: "round", flesh: 1 },
        { k: "a", a: 0.58, b: 0.8, h: 0.048, shape: "tri" },
        { k: "a", a: 0.42, b: 0.48, h: 0.032, shape: "tri" }
      ],
      pec: { s: 0.22, len: 0.13 },
      photo: [{ a: 0.12, b: 0.8, n: 9, at: 0.86 }, { a: 0.26, b: 0.62, n: 4, at: 0.42 }],
      pr: 0.01, glow: "143,233,225"
    },
    hatchet: {
      len: [22, 30], speed: [12, 20], bf: 0.82,
      top: [[0, 0.01], [0.06, 0.072], [0.2, 0.15], [0.4, 0.19], [0.55, 0.16], [0.7, 0.072], [0.84, 0.034], [1, 0.032]],
      bot: [[0, 0.03], [0.07, 0.11], [0.2, 0.3], [0.36, 0.38], [0.52, 0.34], [0.66, 0.15], [0.8, 0.048], [1, 0.032]],
      col: ["#091017", "#2a3a47", "#526573"], silver: 0.85, irid: 0.08, scales: 0.04, ss: 0.05,
      eye: { s: 0.16, y: 0.1, r: 0.052, tube: 1 }, mouth: 0.08, gill: 0.26,
      tail: { type: "fork", len: 0.18, h: 0.12 }, fin: "130,160,180", finA: 0.2,
      fins: [
        { k: "d", a: 0.46, b: 0.58, h: 0.075, shape: "tri" },
        { k: "d", a: 0.75, b: 0.8, h: 0.018, shape: "round", flesh: 1 },
        { k: "a", a: 0.62, b: 0.76, h: 0.045, shape: "even" }
      ],
      pec: { s: 0.3, len: 0.12 },
      photo: [{ a: 0.14, b: 0.6, n: 11, at: 0.96 }, { a: 0.64, b: 0.8, n: 4, at: 0.92 }],
      pr: 0.011, glow: "143,233,225"
    },
    viper: {
      len: [56, 78], speed: [16, 26], bf: 0.9,
      top: [[0, 0.004], [0.03, 0.032], [0.1, 0.05], [0.3, 0.052], [0.6, 0.042], [0.86, 0.022], [1, 0.015]],
      bot: [[0, 0.015], [0.04, 0.046], [0.12, 0.056], [0.3, 0.052], [0.6, 0.04], [0.86, 0.022], [1, 0.015]],
      col: ["#04070a", "#0e1720", "#1b2733"], silver: 0.22, irid: 0.2, scales: 0.12, ss: 0.028,
      eye: { s: 0.055, y: 0.016, r: 0.02, iris: "rgba(90,120,130,0.4)" }, mouth: 0.12, gill: 0.13,
      tail: { type: "fork", len: 0.1, h: 0.058 }, fin: "85,115,135", finA: 0.22,
      fins: [
        { k: "d", a: 0.12, b: 0.19, h: 0.048, shape: "tri" },
        { k: "d", a: 0.88, b: 0.91, h: 0.011, shape: "round", flesh: 1 },
        { k: "a", a: 0.8, b: 0.9, h: 0.038, shape: "tri" },
        { k: "a", a: 0.47, b: 0.52, h: 0.028, shape: "tri" }
      ],
      pec: { s: 0.13, len: 0.07 }, fangs: 1, filament: 1,
      photo: [{ a: 0.09, b: 0.93, n: 15, at: 0.86 }, { a: 0.14, b: 0.6, n: 6, at: 0.5 }],
      pr: 0.006, glow: "130,215,235", post: { s: 0.085, rgb: "143,233,225" }
    },
    dragon: {
      len: [46, 64], speed: [14, 22], bf: 0.92,
      top: [[0, 0.003], [0.03, 0.028], [0.1, 0.04], [0.5, 0.038], [0.85, 0.026], [1, 0.013]],
      bot: [[0, 0.013], [0.04, 0.034], [0.1, 0.042], [0.5, 0.038], [0.85, 0.026], [1, 0.013]],
      col: ["#020406", "#070b10", "#0d131a"], silver: 0, irid: 0.05, velvet: 0.16,
      eye: { s: 0.05, y: 0.014, r: 0.018, iris: "rgba(80,100,110,0.35)" }, mouth: 0.1, gill: 0.12,
      tail: { type: "fork", len: 0.08, h: 0.048 }, fin: "70,90,105", finA: 0.24,
      fins: [
        { k: "d", a: 0.72, b: 0.9, h: 0.032, shape: "even" },
        { k: "a", a: 0.66, b: 0.9, h: 0.032, shape: "even" },
        { k: "a", a: 0.5, b: 0.53, h: 0.026, shape: "tri" }
      ],
      barbel: { len: 0.32, rgb: "143,233,225" },
      photo: [{ a: 0.07, b: 0.95, n: 15, at: 0.82 }],
      pr: 0.0055, glow: "120,185,220", post: { s: 0.075, rgb: "231,184,115" }
    },
    grenadier: {
      len: [90, 130], speed: [16, 25], bf: 1,
      top: [[0, 0.004], [0.03, 0.038], [0.1, 0.082], [0.2, 0.095], [0.35, 0.07], [0.6, 0.036], [0.85, 0.012], [1, 0.002]],
      bot: [[0, 0.02], [0.05, 0.068], [0.15, 0.082], [0.3, 0.06], [0.55, 0.032], [0.85, 0.01], [1, 0.002]],
      col: ["#121820", "#29333d", "#3c4752"], silver: 0.18, irid: 0.04, scales: 0.18, ss: 0.034,
      eye: { s: 0.085, y: 0.026, r: 0.038, iris: "rgba(100,115,115,0.4)" }, mouth: 0.13, mouthStart: 0.045, mouthOff: [0.85, 0.75], gill: 0.17,
      tail: null, fin: "95,115,130", finA: 0.2,
      fins: [
        { k: "d", a: 0.19, b: 0.26, h: 0.1, shape: "tri", rake: 0.25 },
        { k: "d", a: 0.32, b: 1, h: 0.02, shape: "even" },
        { k: "a", a: 0.3, b: 1, h: 0.025, shape: "even" },
        { k: "a", a: 0.22, b: 0.26, h: 0.045, shape: "tri" }
      ],
      pec: { s: 0.2, len: 0.1 }, barbel: { len: 0.05 }
    },
    angler: {
      len: [48, 68], speed: [8, 13], bf: 0.8,
      top: [[0, 0.07], [0.05, 0.15], [0.18, 0.25], [0.4, 0.28], [0.62, 0.22], [0.82, 0.1], [1, 0.055]],
      bot: [[0, 0.15], [0.05, 0.22], [0.22, 0.28], [0.46, 0.25], [0.7, 0.15], [0.88, 0.065], [1, 0.05]],
      col: ["#0a0d11", "#161d24", "#222b33"], silver: 0, irid: 0, velvet: 0.2,
      eye: { s: 0.2, y: 0.13, r: 0.015, iris: "rgba(90,105,100,0.35)" }, gill: 0.42, gillA: 0.14,
      tail: { type: "round", len: 0.2, h: 0.12 }, fin: "65,80,90", finA: 0.32,
      fins: [
        { k: "d", a: 0.7, b: 0.86, h: 0.065, shape: "round" },
        { k: "a", a: 0.7, b: 0.84, h: 0.05, shape: "round" }
      ],
      pec: { s: 0.45, len: 0.1 }, angler: 1, glow: "143,233,225"
    }
  };

  Object.keys(SPECIES).forEach(function (k) {
    var S = SPECIES[k];
    S.T = bakeProfile(S.top);
    S.B = bakeProfile(S.bot);
    S.mT = Math.max.apply(null, S.T);
    S.mB = Math.max.apply(null, S.B);
  });

  var makeFish = function (type, z, x, y) {
    var S = SPECIES[type], len = rnd(S.len[0], S.len[1]);
    return {
      kind: "fish", type: type, sp: S, len: len, base: len, z: z,
      scale: [0.55, 1, 1.3][z], x: x, y: y,
      vx: rnd(-1, 1) * S.speed[0], vy: 0, face: Math.random() < 0.5 ? -1 : 1,
      pitch: 0, phase: rnd(0, TAU), tx: x, ty: y, retarget: 0,
      speed: rnd(S.speed[0], S.speed[1]), gulp: 0, flee: 0, seed: Math.random() * 1000,
      amp: 0.32, bend: 0, pp: 0
    };
  };

  var BUF = {
    px: new Float32Array(SEG + 1), py: new Float32Array(SEG + 1),
    nx: new Float32Array(SEG + 1), ny: new Float32Array(SEG + 1),
    tx: new Float32Array(SEG + 1), ty: new Float32Array(SEG + 1),
    bx: new Float32Array(SEG + 1), by: new Float32Array(SEG + 1),
    q: { x: 0, y: 0, nx: 0, ny: 0, t: 0, b: 0 }
  };

  var LOD_CAP = 2;
  var drawFish = function (g, f, light) {
    var S = f.sp, L = f.len * f.scale;
    if (!(L > 1.5)) return;
    var fs = f.face >= 0 ? Math.max(0.12, f.face) : Math.min(-0.12, f.face), sg = fs < 0 ? -1 : 1;
    var lod = Math.min(LOD_CAP, L < 20 ? 0 : L < 44 ? 1 : 2), i, j, k, s, u, q, gr;
    var px = BUF.px, py = BUF.py, nx = BUF.nx, ny = BUF.ny, X = BUF.tx, Y = BUF.ty, X2 = BUF.bx, Y2 = BUF.by, T = S.T, B = S.B, Q = BUF.q;
    var Lb = L * S.bf, beat = f.phase, amp = f.amp || 0.32, bend = clamp((f.bend || 0) * sg, -0.25, 0.25), ang = f.pitch * sg;
    var finRGB = S.fin, fA = S.finA, pul = 0.75 + 0.25 * Math.sin(f.seed * 3 + beat * 0.04);

    g.save();
    g.translate(f.x, f.y);
    g.rotate(ang);
    g.scale(fs, 1);

    // 1) 척추
    var ds = Lb / SEG, x = L * 0.5, y = 0;
    for (i = 0; i <= SEG; i++) {
      s = i / SEG;
      if (i) {
        var w = s * s, ph = beat - s * 2.5;
        x -= ds * Math.cos(amp * w * Math.sin(ph));
        y += ds * (bend * s * 1.3 + Math.cos(ph) * w * amp * 0.045);
      }
      px[i] = x; py[i] = y;
    }
    for (i = 0; i <= SEG; i++) {
      var a0 = i ? i - 1 : 0, a1 = i < SEG ? i + 1 : SEG, dx = px[a1] - px[a0], dy = py[a1] - py[a0], dl = Math.hypot(dx, dy) || 1;
      nx[i] = -dy / dl; ny[i] = dx / dl;
      X[i] = px[i] + nx[i] * T[i] * L; Y[i] = py[i] + ny[i] * T[i] * L;
      X2[i] = px[i] - nx[i] * B[i] * L; Y2[i] = py[i] - ny[i] * B[i] * L;
    }
    var sp = function (s2) {
      var f2 = clamp(s2, 0, 1) * SEG, i0 = Math.min(SEG - 1, f2 | 0), t2 = f2 - i0, i1 = i0 + 1;
      Q.x = px[i0] + (px[i1] - px[i0]) * t2; Q.y = py[i0] + (py[i1] - py[i0]) * t2;
      Q.nx = nx[i0] + (nx[i1] - nx[i0]) * t2; Q.ny = ny[i0] + (ny[i1] - ny[i0]) * t2;
      Q.t = (T[i0] + (T[i1] - T[i0]) * t2) * L; Q.b = (B[i0] + (B[i1] - B[i0]) * t2) * L;
      return Q;
    };

    // 2) 몸 윤곽
    var body = new Path2D(), ridge = new Path2D();
    body.moveTo(X[0], Y[0]); ridge.moveTo(X[0], Y[0]);
    for (i = 1; i < SEG; i++) {
      var mx = (X[i] + X[i + 1]) / 2, my = (Y[i] + Y[i + 1]) / 2;
      body.quadraticCurveTo(X[i], Y[i], mx, my);
      ridge.quadraticCurveTo(X[i], Y[i], mx, my);
    }
    body.lineTo(X[SEG], Y[SEG]); ridge.lineTo(X[SEG], Y[SEG]); body.lineTo(X2[SEG], Y2[SEG]);
    for (i = SEG - 1; i >= 1; i--) body.quadraticCurveTo(X2[i], Y2[i], (X2[i] + X2[i - 1]) / 2, (Y2[i] + Y2[i - 1]) / 2);
    body.quadraticCurveTo(px[0] + (T[0] + B[0]) * L * 0.55 + L * 0.012, (Y[0] + Y2[0]) / 2, X[0], Y[0]);
    body.closePath();

    var esx = 0, esy = 0, epl = 0;
    if (S.angler) {
      esx = px[0] + L * 0.2 + Math.sin(beat * 0.25 + f.seed) * L * 0.025;
      esy = py[0] - L * 0.5 + Math.cos(beat * 0.2) * L * 0.02;
      epl = 0.8 + 0.2 * Math.sin(beat * 0.8 + f.seed);
    }

    // 3) 꼬리지느러미
    if (S.tail) {
      var fore = 1 - amp * 0.9 * Math.abs(Math.sin(beat - 2.5)), tl = S.tail.len * L, th = S.tail.h * L, hb = Math.max(T[SEG], B[SEG]) * L * 1.15, cp = new Path2D();
      g.save();
      g.translate(px[SEG], py[SEG]);
      g.rotate(Math.atan2(py[SEG] - py[SEG - 1], px[SEG] - px[SEG - 1]));
      g.scale(fore, 1);
      if (S.tail.type === "fork") {
        cp.moveTo(-2, -hb);
        cp.quadraticCurveTo(tl * 0.45, -th * 0.42, tl, -th);
        cp.quadraticCurveTo(tl * 0.68, -th * 0.32, tl * 0.5, 0);
        cp.quadraticCurveTo(tl * 0.68, th * 0.32, tl, th);
        cp.quadraticCurveTo(tl * 0.45, th * 0.42, -2, hb);
      } else {
        cp.moveTo(-2, -hb);
        cp.bezierCurveTo(tl * 0.35, -th * 1.05, tl, -th * 0.9, tl * 1.04, 0);
        cp.bezierCurveTo(tl, th * 0.9, tl * 0.35, th * 1.05, -2, hb);
      }
      cp.closePath();
      var ca = fA * (1.2 - 0.2 * fore);
      gr = g.createLinearGradient(0, 0, tl, 0);
      gr.addColorStop(0, rgba(finRGB, Math.min(0.85, ca * 1.6)));
      gr.addColorStop(1, rgba(finRGB, ca * 0.25));
      g.fillStyle = gr;
      g.fill(cp);
      if (lod === 2) {
        g.strokeStyle = rgba(finRGB, ca * 0.8);
        g.lineWidth = Math.max(0.3, L * 0.0028);
        g.beginPath();
        for (k = -5; k <= 5; k++) {
          var v = k / 5, ue = S.tail.type === "fork" ? tl * (0.5 + 0.5 * Math.abs(v)) : tl * Math.sqrt(1 - v * v * 0.7);
          g.moveTo(0, v * hb * 0.8);
          g.lineTo(ue * 0.96, v * th * 0.94);
        }
        g.stroke();
      }
      g.restore();
    }

    // 4) 등·뒷·배지느러미
    if (lod && S.fins) for (k = 0; k < S.fins.length; k++) {
      var fn = S.fins[k], n = 8, side = fn.k === "a" ? -1 : 1, rake = fn.rake == null ? 0.45 : fn.rake, fbx = [], fby = [], fex = [], fey = [];
      for (j = 0; j <= n; j++) {
        u = j / n; q = sp(fn.a + (fn.b - fn.a) * u);
        var off = side > 0 ? q.t : q.b, h = fn.h * L * finShape(fn.shape, u), mnx = q.nx * side, mny = q.ny * side;
        fbx.push(q.x + mnx * off * 0.82); fby.push(q.y + mny * off * 0.82);
        fex.push(q.x + mnx * (off + h) + q.ny * h * rake); fey.push(q.y + mny * (off + h) - q.nx * h * rake);
      }
      var fp = new Path2D();
      fp.moveTo(fbx[0], fby[0]); fp.lineTo(fex[0], fey[0]);
      for (j = 1; j < n; j++) fp.quadraticCurveTo(fex[j], fey[j], (fex[j] + fex[j + 1]) / 2, (fey[j] + fey[j + 1]) / 2);
      fp.lineTo(fex[n], fey[n]); fp.lineTo(fbx[n], fby[n]);
      for (j = n - 1; j >= 0; j--) fp.lineTo(fbx[j], fby[j]);
      fp.closePath();
      if (fn.flesh) g.fillStyle = S.col[1];
      else {
        gr = g.createLinearGradient(fbx[4], fby[4], fex[4], fey[4]);
        gr.addColorStop(0, rgba(finRGB, Math.min(0.8, fA * 1.5)));
        gr.addColorStop(1, rgba(finRGB, fA * 0.25));
        g.fillStyle = gr;
      }
      g.fill(fp);
      if (lod === 2 && !fn.flesh) {
        g.strokeStyle = rgba(finRGB, fA * 0.75);
        g.lineWidth = Math.max(0.3, L * 0.0025);
        g.beginPath();
        for (j = 0; j <= n; j++) {
          g.moveTo(fbx[j], fby[j]);
          g.lineTo(fex[j] * 0.96 + fbx[j] * 0.04, fey[j] * 0.96 + fby[j] * 0.04);
        }
        g.stroke();
      }
    }

    // 5) 몸통 채색 · 질감 · 조명
    var mT = S.mT * L, mB = S.mB * L, rx = Math.min(px[SEG], px[0]) - L * 0.08, rw = Math.abs(px[0] - px[SEG]) + L * 0.2,
        ry = -mT - L * 0.35, rh = mT + mB + L * 0.7;
    g.save();
    g.clip(body);
    gr = g.createLinearGradient(0, -mT, 0, mB);
    gr.addColorStop(0, S.col[0]); gr.addColorStop(0.5, S.col[1]); gr.addColorStop(1, S.col[2]);
    g.fillStyle = gr;
    g.fillRect(rx, ry, rw, rh);

    if (lod) {
      if (S.scales) {
        g.globalAlpha = S.scales;
        g.fillStyle = patternOf(g, "scales", Math.max(0.12, L * S.ss / 12));
        g.fillRect(rx, ry, rw, rh);
        g.globalAlpha = 1;
      }
      if (S.velvet) {
        g.globalAlpha = S.velvet;
        g.fillStyle = patternOf(g, "noise", Math.max(0.3, L / 420));
        g.fillRect(rx, ry, rw, rh);
        g.globalAlpha = 1;
      }
      g.globalCompositeOperation = "screen";
      if (S.silver) {
        gr = g.createLinearGradient(0, -mT, 0, mB);
        gr.addColorStop(0.16, "rgba(180,210,225,0)");
        gr.addColorStop(0.38, "rgba(180,210,225," + (S.silver * 0.18).toFixed(3) + ")");
        gr.addColorStop(0.52, "rgba(180,210,225,0)");
        gr.addColorStop(0.75, "rgba(195,220,232," + (S.silver * 0.14).toFixed(3) + ")");
        gr.addColorStop(0.96, "rgba(180,210,225,0)");
        g.fillStyle = gr;
        g.fillRect(rx, ry, rw, rh);
      }
      if (S.irid) {
        var hue = 185 + f.face * 12 + f.pitch * 40, ia = S.irid * 0.1;
        gr = g.createLinearGradient(px[0], 0, px[SEG], 0);
        gr.addColorStop(0, "hsla(" + hue + ",45%,50%," + ia + ")");
        gr.addColorStop(0.5, "hsla(" + (hue + 20) + ",45%,50%," + ia + ")");
        gr.addColorStop(1, "hsla(" + (hue - 15) + ",45%,45%," + ia * 0.6 + ")");
        g.fillStyle = gr;
        g.fillRect(rx, ry, rw, rh);
      }
      g.globalCompositeOperation = "source-over";
      gr = g.createLinearGradient(0, -mT, 0, mB);
      gr.addColorStop(0, "rgba(0,0,0,0.62)");
      gr.addColorStop(0.25, "rgba(0,0,0,0)");
      gr.addColorStop(0.78, "rgba(0,0,0,0)");
      gr.addColorStop(1, "rgba(0,0,0,0.55)");
      g.fillStyle = gr;
      g.fillRect(rx, ry, rw, rh);
    }

    if (light) {
      var ldx = light.x - f.x, ldy = light.y - f.y, ld = Math.hypot(ldx, ldy), LR = light.r || 360;
      if (ld < LR) {
        var ca2 = Math.cos(ang), sa2 = Math.sin(ang), llx = (ldx * ca2 + ldy * sa2) / fs, lly = -ldx * sa2 + ldy * ca2, li = Math.pow(1 - ld / LR, 2) * (light.k || 0.55);
        g.globalCompositeOperation = "lighter";
        gr = g.createRadialGradient(llx, lly, 0, llx, lly, LR * 0.9);
        gr.addColorStop(0, "rgba(143,233,225," + li.toFixed(3) + ")");
        gr.addColorStop(1, "rgba(143,233,225,0)");
        g.fillStyle = gr;
        g.fillRect(rx, ry, rw, rh);
        g.globalCompositeOperation = "source-over";
      }
    }
    if (S.angler) {
      g.globalCompositeOperation = "lighter";
      gr = g.createRadialGradient(esx, esy, 0, esx, esy, L * 0.85);
      gr.addColorStop(0, rgba(S.glow, 0.22 * epl));
      gr.addColorStop(1, rgba(S.glow, 0));
      g.fillStyle = gr;
      g.fillRect(rx, ry, rw, rh);
      g.globalCompositeOperation = "source-over";
    }
    g.restore();

    // 6) 등선 림라이트 · 아가미덮개 · 측선 (계기판/도면 느낌의 정밀한 선)
    if (lod) {
      g.strokeStyle = "rgba(143,233,225,0.22)";
      g.lineWidth = Math.max(0.45, L * 0.0075);
      g.stroke(ridge);
      if (S.gill) {
        q = sp(S.gill);
        var gx = q.x, gy = q.y, gt = q.t * 0.8, gb = q.b * 0.8, gnx = q.nx, gny = q.ny, gd = (gt + gb) * 0.36;
        var gp = new Path2D();
        gp.moveTo(gx + gnx * gt, gy + gny * gt);
        gp.quadraticCurveTo(gx + gny * gd, gy - gnx * gd, gx - gnx * gb, gy - gny * gb);
        g.strokeStyle = "rgba(0,0,0," + (S.gillA || 0.45) + ")";
        g.lineWidth = Math.max(0.5, L * 0.011);
        g.stroke(gp);
        if (lod === 2) {
          g.save();
          g.translate(L * 0.006, 0);
          g.strokeStyle = "rgba(143,233,225,0.12)";
          g.lineWidth = Math.max(0.3, L * 0.005);
          g.stroke(gp);
          g.restore();
        }
      }
      if (lod === 2 && S.scales) {
        g.beginPath();
        for (j = 0; j <= 14; j++) {
          q = sp((S.gill || 0.2) + 0.03 + j / 14 * (0.95 - (S.gill || 0.2)));
          var llx2 = q.x + q.nx * q.t * 0.32, lly2 = q.y + q.ny * q.t * 0.32;
          if (j) g.lineTo(llx2, lly2); else g.moveTo(llx2, lly2);
        }
        g.setLineDash([L * 0.014, L * 0.01]);
        g.strokeStyle = "rgba(143,233,225,0.16)";
        g.lineWidth = Math.max(0.3, L * 0.004);
        g.stroke();
        g.setLineDash([]);
      }
    }

    // 7) 입
    if (S.mouth) {
      var mo = S.mouthOff || [0.35, 0.25];
      q = sp(S.mouthStart || 0);
      var m0x = q.x + L * 0.002, m0y = q.y - q.ny * q.b * mo[0];
      q = sp(S.mouth);
      var m1x = q.x - q.nx * q.b * mo[1], m1y = q.y - q.ny * q.b * mo[1], open = f.gulp > 0 ? L * 0.02 : 0;
      g.strokeStyle = "rgba(0,0,0,0.7)";
      g.lineWidth = Math.max(0.4, L * 0.007);
      g.beginPath();
      g.moveTo(m0x, m0y);
      g.quadraticCurveTo((m0x + m1x) / 2, Math.max(m0y, m1y) + L * 0.006 + open, m1x, m1y);
      g.stroke();
    }
    if (S.angler) {
      var ax = px[0], ay = py[0], op = 0.5 + 0.5 * Math.sin(beat * 0.2 + f.seed);
      var ux = ax - L * 0.005, uy = ay - L * 0.045, cx = ax - L * 0.19, cy = ay + L * 0.05, lx = ax + L * 0.035, ly = ay + L * 0.13 + op * L * 0.04;
      g.beginPath();
      g.moveTo(ux, uy);
      g.quadraticCurveTo(ax - L * 0.1, ay - L * 0.02, cx, cy);
      g.quadraticCurveTo(ax - L * 0.08, ay + L * 0.12, lx, ly);
      g.quadraticCurveTo(ax + L * 0.03, ay + L * 0.04, ux, uy);
      g.closePath();
      g.fillStyle = "#030507";
      g.fill();
      g.strokeStyle = "rgba(110,130,140,0.2)";
      g.lineWidth = Math.max(0.4, L * 0.007);
      g.stroke();
      for (k = 0; k < 7; k++) {
        u = k / 7;
        var tx3 = ux + (cx - ux) * u, ty3 = uy + (cy - uy) * u + L * 0.004, tln = L * (0.072 - u * 0.048);
        fang(g, tx3, ty3, tx3 - tln * 0.18, ty3 + tln, Math.max(0.3, L * 0.004));
      }
      for (k = 0; k < 6; k++) {
        u = k / 6;
        var tx4 = lx + (cx - lx) * u, ty4 = ly + (cy - ly) * u - L * 0.004, tln2 = L * (0.095 - u * 0.06);
        fang(g, tx4, ty4, tx4 - tln2 * 0.25 + L * 0.01, ty4 - tln2, Math.max(0.3, L * 0.0045));
      }
    }

    // 8) 눈 — 유아틱한 흰색 하이라이트 점을 제거하고, 어두운 심해 반사층만 표현
    q = sp(S.eye.s);
    var er = Math.max(0.7, S.eye.r * L), ex = q.x + q.nx * S.eye.y * L, ey = q.y + q.ny * S.eye.y * L;
    if (S.eye.tube) {
      g.fillStyle = "#04070a";
      g.beginPath();
      g.ellipse(ex, ey, er * 0.75, er * 1.2, 0, 0, TAU);
      g.fill();
      if (lod) {
        g.strokeStyle = "rgba(143,233,225,0.25)";
        g.lineWidth = Math.max(0.4, er * 0.12);
        g.stroke();
        g.fillStyle = "rgba(143,233,225,0.16)";
        g.beginPath();
        g.ellipse(ex, ey - er * 0.78, er * 0.5, er * 0.25, 0, 0, TAU);
        g.fill();
      }
    } else {
      g.fillStyle = "#030508";
      g.beginPath();
      g.arc(ex, ey, er, 0, TAU);
      g.fill();
      if (lod) {
        g.strokeStyle = "rgba(143,233,225,0.22)";
        g.lineWidth = Math.max(0.35, er * 0.12);
        g.stroke();
        g.globalCompositeOperation = "lighter";
        glow(g, ex + er * 0.1, ey + er * 0.1, er * 0.85, "143,233,225", 0.22);
        g.globalCompositeOperation = "source-over";
      }
    }

    // 9) 송곳니 · 가슴지느러미
    if (S.fangs && lod) {
      var sx = px[0], sy = py[0];
      fang(g, sx - L * 0.012, sy + L * 0.03, sx - L * 0.02, sy - L * 0.07, Math.max(0.4, L * 0.005));
      fang(g, sx - L * 0.035, sy + L * 0.036, sx - L * 0.045, sy - L * 0.045, Math.max(0.35, L * 0.004));
      fang(g, sx - L * 0.022, sy - L * 0.01, sx - L * 0.03, sy + L * 0.045, Math.max(0.3, L * 0.0035));
    }
    if (lod && S.pec) {
      q = sp(S.pec.s);
      var pbx = q.x - q.nx * q.b * 0.15, pby = q.y - q.ny * q.b * 0.15, fl = Math.sin(beat * 1.1 + f.seed), pl = S.pec.len * L;
      g.save();
      g.translate(pbx, pby);
      g.rotate(Math.atan2(-q.nx, q.ny) - 0.35 + fl * 0.18);
      g.scale(1, 0.5 + 0.5 * Math.abs(Math.cos(beat * 0.55 + f.seed)));
      var pp = new Path2D();
      pp.moveTo(0, -pl * 0.07);
      pp.quadraticCurveTo(pl * 0.55, -pl * 0.2, pl, -pl * 0.02);
      pp.quadraticCurveTo(pl * 0.7, pl * 0.16, 0, pl * 0.07);
      pp.closePath();
      gr = g.createLinearGradient(0, 0, pl, 0);
      gr.addColorStop(0, rgba(finRGB, Math.min(0.75, fA * 1.4)));
      gr.addColorStop(1, rgba(finRGB, fA * 0.2));
      g.fillStyle = gr;
      g.fill(pp);
      g.restore();
    }

    // 10) 발광기
    if (S.photo) {
      var pr = Math.max(0.5, S.pr * L), ppx = [], ppy = [];
      for (k = 0; k < S.photo.length; k++) {
        var row = S.photo[k];
        for (j = 0; j < row.n; j++) {
          q = sp(row.a + (row.b - row.a) * (row.n > 1 ? j / (row.n - 1) : 0));
          ppx.push(q.x - q.nx * q.b * row.at);
          ppy.push(q.y - q.ny * q.b * row.at);
        }
      }
      g.globalCompositeOperation = "lighter";
      for (j = 0; j < ppx.length; j++) {
        glow(g, ppx[j], ppy[j], Math.max(2, pr * 4.5), S.glow, 0.26 * pul * (0.65 + 0.35 * Math.sin(j * 1.7 + f.seed)));
      }
      g.fillStyle = rgba(S.glow, 0.75);
      g.beginPath();
      for (j = 0; j < ppx.length; j++) {
        g.moveTo(ppx[j] + pr * 0.5, ppy[j]);
        g.arc(ppx[j], ppy[j], pr * 0.5, 0, TAU);
      }
      g.fill();
      g.globalCompositeOperation = "source-over";
    }
    if (S.post) {
      q = sp(S.post.s);
      var pox = q.x, poy = q.y + q.b * 0.05;
      g.globalCompositeOperation = "lighter";
      glow(g, pox, poy, Math.max(3, L * 0.045), S.post.rgb, 0.5 * pul);
      glow(g, pox, poy, Math.max(1, L * 0.011), S.post.rgb, 0.9);
      g.globalCompositeOperation = "source-over";
    }

    // 11) 턱수염 · 등지느러미 실 · 아귀 낚싯대
    if (S.barbel && lod) {
      q = sp(0.03);
      var b0x = q.x - q.nx * q.b * 0.9, b0y = q.y - q.ny * q.b * 0.9, bl = S.barbel.len * L, bsw = Math.sin(beat * 0.3 + f.seed) * bl * 0.1, b1x = b0x - bl * 0.3 + bsw, b1y = b0y + bl;
      g.strokeStyle = "rgba(110,140,155,0.38)";
      g.lineWidth = Math.max(0.35, L * 0.0032);
      g.beginPath();
      g.moveTo(b0x, b0y);
      g.bezierCurveTo(b0x + bl * 0.05, b0y + bl * 0.4, b1x + bl * 0.15, b1y - bl * 0.35, b1x, b1y);
      g.stroke();
      if (S.barbel.rgb) {
        g.globalCompositeOperation = "lighter";
        glow(g, b1x, b1y, Math.max(3, L * 0.065), S.barbel.rgb, 0.65 * pul);
        glow(g, b1x, b1y, Math.max(1, L * 0.012), S.barbel.rgb, 0.95);
        g.globalCompositeOperation = "source-over";
      }
    }
    if (S.filament && lod) {
      q = sp(0.125);
      var f0x = q.x + q.nx * q.t, f0y = q.y + q.ny * q.t, flen = L * 0.3, fsw = Math.sin(beat * 0.28 + f.seed) * flen * 0.07, f1x = f0x - flen * 0.75, f1y = f0y - flen * 0.45 + fsw;
      g.strokeStyle = "rgba(110,145,165,0.32)";
      g.lineWidth = Math.max(0.3, L * 0.0028);
      g.beginPath();
      g.moveTo(f0x, f0y);
      g.bezierCurveTo(f0x - flen * 0.1, f0y - flen * 0.5, f1x + flen * 0.2, f1y - flen * 0.1, f1x, f1y);
      g.stroke();
      g.globalCompositeOperation = "lighter";
      glow(g, f1x, f1y, Math.max(2, L * 0.028), "143,233,225", 0.55 * pul);
      g.globalCompositeOperation = "source-over";
    }
    if (S.angler) {
      q = sp(0.12);
      var i0x = q.x + q.nx * q.t * 0.95, i0y = q.y + q.ny * q.t * 0.95;
      gr = g.createLinearGradient(i0x, i0y, esx, esy);
      gr.addColorStop(0, "rgba(30,38,44,1)");
      gr.addColorStop(1, "rgba(100,140,145,0.55)");
      g.strokeStyle = gr;
      g.lineWidth = Math.max(0.6, L * 0.01);
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(i0x, i0y);
      g.quadraticCurveTo(i0x + L * 0.08, i0y - L * 0.42, esx, esy + L * 0.02);
      g.stroke();
      var er2 = L * 0.028;
      g.fillStyle = "rgba(180,245,238,0.85)";
      g.beginPath();
      g.arc(esx, esy, er2, 0, TAU);
      g.fill();
      g.globalCompositeOperation = "lighter";
      glow(g, esx, esy, L * 0.6 * epl, S.glow, 0.26);
      glow(g, esx, esy, L * 0.12, "200,255,248", 0.8);
      g.globalCompositeOperation = "source-over";
    }
    g.restore();
  };

  /* ---------------- 해파리 (시안·슬레이트 톤으로 통일) ---------------- */
  var JELLY_COLORS = ["143,233,225", "110,185,215", "130,210,210"];
  var makeJelly = function (z, x, y, comb) {
    return {
      kind: "jelly", comb: !!comb, z: z, scale: [0.55, 1, 1.25][z], x: x, y: y,
      r: comb ? rnd(10, 16) : rnd(14, 30), c: pick(JELLY_COLORS), ph: rnd(0, TAU),
      vx: rnd(-3.5, 3.5), tent: 8 + ((Math.random() * 5) | 0)
    };
  };

  var drawComb = function (g, j, t) {
    var R = j.r * j.scale, k, s;
    g.save();
    g.translate(j.x, j.y);
    g.rotate(Math.sin(t * 0.25 + j.ph) * 0.2);
    g.globalCompositeOperation = "lighter";
    var bg = g.createRadialGradient(0, -R * 0.2, R * 0.1, 0, 0, R * 1.2);
    bg.addColorStop(0, "rgba(160,220,235,0.16)");
    bg.addColorStop(1, "rgba(100,160,190,0.02)");
    g.fillStyle = bg;
    g.beginPath();
    g.ellipse(0, 0, R * 0.68, R * 1.1, 0, 0, TAU);
    g.fill();
    g.strokeStyle = "rgba(143,233,225,0.28)";
    g.lineWidth = 0.7;
    g.stroke();
    for (k = 0; k < 6; k++) {
      var ang = -Math.PI / 2 + (k - 2.5) * 0.42;
      for (s = 0; s < 8; s++) {
        var u = s / 7 - 0.5, px = Math.sin(ang + Math.PI / 2) * R * 0.64 * Math.cos(u * Math.PI) * (k < 3 ? -1 : 1) * (Math.abs(k - 2.5) / 2.5), py = u * R * 2;
        g.fillStyle = "rgba(143,233,225," + (0.18 + 0.2 * Math.sin(t * 3 + s + k)).toFixed(2) + ")";
        g.fillRect(px - 1, py, 2, 1.2);
      }
    }
    g.restore();
  };

  var drawJelly = function (g, j, t) {
    if (j.comb) { drawComb(g, j, t); return; }
    var R = j.r * j.scale, p = 0.5 + 0.5 * Math.sin(j.ph), bw = R * (1.06 - 0.14 * p), bh = R * (0.72 + 0.12 * p), k, s;
    g.save();
    g.translate(j.x, j.y);
    g.globalCompositeOperation = "lighter";
    g.strokeStyle = "rgba(" + j.c + ",0.22)";
    g.lineWidth = Math.max(0.45, 0.7 * j.scale);
    for (k = 0; k < j.tent; k++) {
      var x0 = -bw * 0.88 + k * (1.76 * bw / (j.tent - 1)), len = R * (2.1 + (k % 3) * 0.45);
      g.beginPath();
      g.moveTo(x0, 0);
      for (s = 1; s <= 12; s++) g.lineTo(x0 + Math.sin(t * 1.2 + s * 0.5 + k) * R * 0.18 * s / 12, s / 12 * len);
      g.stroke();
    }
    var bg = g.createRadialGradient(0, -bh * 0.55, R * 0.05, 0, -bh * 0.3, bw);
    bg.addColorStop(0, "rgba(210,245,245,0.34)");
    bg.addColorStop(0.5, "rgba(" + j.c + ",0.2)");
    bg.addColorStop(1, "rgba(" + j.c + ",0.04)");
    g.fillStyle = bg;
    g.beginPath();
    g.moveTo(-bw, 0);
    g.bezierCurveTo(-bw, -bh * 1.35, bw, -bh * 1.35, bw, 0);
    for (k = 0; k < 8; k++) g.quadraticCurveTo(bw - (k + 0.5) * bw / 4, bh * 0.14, bw - (k + 1) * bw / 4, 0);
    g.closePath();
    g.fill();
    g.strokeStyle = "rgba(" + j.c + ",0.42)";
    g.lineWidth = Math.max(0.5, 0.75 * j.scale);
    g.stroke();
    g.restore();
  };

  /* ---------------- 심해 새우 (반투명 고스트 & 다크 앰버 톤) ---------------- */
  var SHRIMP = {
    ghost: { body: "rgba(143,233,225,0.12)", seg: "rgba(143,233,225,0.45)", leg: "rgba(143,233,225,0.22)", dots: 1 },
    amber: { body: "rgba(95,62,38,0.65)", seg: "rgba(231,184,115,0.35)", leg: "rgba(120,82,52,0.5)" }
  };
  var makeShrimp = function (x, y) {
    return {
      kind: "shrimp", x: x, y: y, gy: 0, vyh: 0, len: rnd(15, 23),
      face: pick([-1, 1]), vx: 0, state: "idle", timer: rnd(1.5, 4.5),
      ph: rnd(0, TAU), col: SHRIMP[pick(["ghost", "ghost", "amber"])], gulp: 0
    };
  };
  var drawShrimp = function (g, s, t) {
    var L = s.len, C = s.col, k;
    g.save();
    g.translate(s.x, s.y - L * 0.18 + s.gy);
    g.scale(s.face, 1);
    g.strokeStyle = C.leg;
    g.lineWidth = Math.max(0.45, L * 0.022);
    g.lineCap = "round";
    for (k = 0; k < 5; k++) {
      var lx = L * (0.28 - k * 0.07), sw = Math.sin(t * (s.vx ? 10 : 2.2) + k * 1.3) * L * 0.04;
      g.beginPath();
      g.moveTo(lx, L * 0.05);
      g.lineTo(lx + sw, L * 0.2);
      g.stroke();
    }
    g.lineWidth = Math.max(0.35, L * 0.013);
    [[-0.25, 1.5], [-0.55, 1.2]].forEach(function (a, i) {
      var ang = a[0] + Math.sin(t * 1.1 + i + s.ph) * 0.1, x = L * 0.4, y = -L * 0.06;
      g.beginPath();
      g.moveTo(x, y);
      for (var q = 1; q <= 10; q++) {
        ang += 0.07;
        x += Math.cos(ang) * L * a[1] / 10;
        y += Math.sin(ang) * L * a[1] / 10;
        g.lineTo(x, y);
      }
      g.stroke();
    });
    g.fillStyle = C.body;
    g.beginPath();
    g.moveTo(-L * 0.44, L * 0.06);
    g.lineTo(-L * 0.62, -L * 0.04);
    g.lineTo(-L * 0.6, L * 0.14);
    g.lineTo(-L * 0.52, L * 0.2);
    g.closePath();
    g.fill();
    for (k = 5; k >= 0; k--) {
      var cx = -L * (0.04 + k * 0.075), cy = L * (0.02 + k * k * 0.006), rr = L * (0.12 - k * 0.01);
      g.fillStyle = C.body;
      g.beginPath();
      g.ellipse(cx, cy, rr * 0.75, rr, -0.2 - k * 0.08, 0, TAU);
      g.fill();
      g.strokeStyle = C.seg;
      g.lineWidth = Math.max(0.35, L * 0.018);
      g.stroke();
    }
    g.fillStyle = C.body;
    g.beginPath();
    g.ellipse(L * 0.18, -L * 0.01, L * 0.24, L * 0.12, -0.08, 0, TAU);
    g.fill();
    g.strokeStyle = C.seg;
    g.stroke();
    g.restore();
  };

  /* ---------------- 고래(먼 배경 실루엣) ---------------- */
  var drawWhale = function (g, m, t) {
    var S = m.span, f = Math.sin(t * 0.65 + m.ph) * S * 0.04;
    g.save();
    g.translate(m.x, m.y);
    g.scale(m.dir, 1);
    g.fillStyle = "rgba(8,22,34,0.5)";
    g.beginPath();
    g.moveTo(S * 0.5, -S * 0.02);
    g.bezierCurveTo(S * 0.5, -S * 0.12, S * 0.2, -S * 0.13, -S * 0.1, -S * 0.08);
    g.bezierCurveTo(-S * 0.3, -S * 0.05, -S * 0.4, -S * 0.02, -S * 0.44, f * 0.3);
    g.lineTo(-S * 0.56, -S * 0.08 + f);
    g.lineTo(-S * 0.52, f * 0.4);
    g.lineTo(-S * 0.56, S * 0.08 + f);
    g.lineTo(-S * 0.44, S * 0.02 + f * 0.3);
    g.bezierCurveTo(-S * 0.3, S * 0.06, S * 0.1, S * 0.1, S * 0.42, S * 0.06);
    g.quadraticCurveTo(S * 0.52, S * 0.04, S * 0.5, -S * 0.02);
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(S * 0.18, S * 0.07);
    g.quadraticCurveTo(S * 0.1, S * 0.2 + f, S * 0.02, S * 0.18 + f);
    g.quadraticCurveTo(S * 0.1, S * 0.1, S * 0.1, S * 0.07);
    g.fill();
    g.restore();
  };

  /* ======================================================
     심해 수조 (화면 전체 배경)
     ====================================================== */
  var tank = document.getElementById("tank");
  if (tank) (function () {
    var g = tank.getContext("2d"), DPR = Math.min(window.devicePixelRatio || 1, 1.5);
    var W = 0, H = 0, floorY = 0, bgC = document.createElement("canvas"), floorC = document.createElement("canvas");
    var FAR = 0.5, farC = document.createElement("canvas"), farG = farC.getContext("2d");
    var fish = [], jellies = [], shrimps = [], schools = [], whips = [], vents = [];
    var pellets = [], bubbles = [], snow = [], sparks = [], smoke = [], surf = [], whale = null, nextWhale = 12, lastT = 0, eaten = 0;
    var mouse = { x: null, y: null }, running = false, keepAlive = 0;

    var build = function () {
      bgC.width = tank.width; bgC.height = tank.height;
      var b = bgC.getContext("2d");
      b.setTransform(DPR, 0, 0, DPR, 0, 0);
      var gr = b.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, "#04121f");
      gr.addColorStop(0.4, "#020b14");
      gr.addColorStop(1, "#010408");
      b.fillStyle = gr;
      b.fillRect(0, 0, W, H);
      softDot(b, W * 0.5, -H * 0.2, H * 0.8, "35,80,115", 0.14);

      b.save();
      b.globalCompositeOperation = "lighter";
      for (var r = 0; r < 4; r++) {
        var rx = W * (0.2 + r * 0.2) + rnd(-30, 30), rw = rnd(60, 140), lean = rnd(0.12, 0.28) * H;
        var rg2 = b.createLinearGradient(0, 0, 0, H * 0.72);
        rg2.addColorStop(0, "rgba(110,175,195," + rnd(0.025, 0.045).toFixed(3) + ")");
        rg2.addColorStop(1, "rgba(110,175,195,0)");
        b.fillStyle = rg2;
        b.beginPath();
        b.moveTo(rx, 0);
        b.lineTo(rx + rw, 0);
        b.lineTo(rx + rw * 1.8 + lean, H * 0.72);
        b.lineTo(rx + lean, H * 0.72);
        b.closePath();
        b.fill();
      }
      b.restore();

      var vg = b.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.25, W / 2, H * 0.5, Math.max(W, H) * 0.75);
      vg.addColorStop(0, "rgba(0,0,0,0)");
      vg.addColorStop(1, "rgba(0,0,0,0.65)");
      b.fillStyle = vg;
      b.fillRect(0, 0, W, H);

      var fh = H - floorY + 40, i, q;
      floorC.width = Math.round(W * DPR); floorC.height = Math.round(fh * DPR);
      var f = floorC.getContext("2d");
      f.setTransform(DPR, 0, 0, DPR, 0, 0);
      var dune = function (x) { return 34 + Math.sin(x * 0.008) * 8 + Math.sin(x * 0.025 + 1) * 3; };
      var sg = f.createLinearGradient(0, 20, 0, fh);
      sg.addColorStop(0, "#121820");
      sg.addColorStop(1, "#05070a");
      f.fillStyle = sg;
      f.beginPath();
      f.moveTo(0, fh);
      for (var x = 0; x <= W; x += 8) f.lineTo(x, dune(x));
      f.lineTo(W, fh);
      f.closePath();
      f.fill();

      for (i = 0; i < W / 4; i++) {
        var px = Math.random() * W, py = dune(px) + 4 + Math.random() * (fh - 40), pr = rnd(0.6, 2.2);
        f.fillStyle = pick(["#1d242c", "#12171d", "#262e38", "#0c1014"]);
        f.beginPath();
        f.ellipse(px, py, pr * 1.3, pr, Math.random() * 3, 0, TAU);
        f.fill();
      }

      var rock = function (rx, rw, rh) {
        var ry = dune(rx) + 10, rg = f.createLinearGradient(rx, ry - rh, rx, ry + 10);
        rg.addColorStop(0, "#1f262e");
        rg.addColorStop(1, "#080b0f");
        f.fillStyle = rg;
        f.beginPath();
        f.moveTo(rx - rw / 2, ry + 8);
        f.bezierCurveTo(rx - rw * 0.5, ry - rh * 0.8, rx - rw * 0.1, ry - rh * 1.1, rx + rw * 0.15, ry - rh);
        f.bezierCurveTo(rx + rw * 0.45, ry - rh * 0.9, rx + rw * 0.55, ry - rh * 0.2, rx + rw / 2, ry + 8);
        f.closePath();
        f.fill();
        f.strokeStyle = "rgba(143,233,225,0.1)";
        f.lineWidth = 1;
        f.stroke();
      };
      var rocks = Math.max(2, Math.round(W / 460));
      for (i = 0; i < rocks; i++) rock((i + 0.5) * W / rocks + rnd(-80, 80), rnd(50, 110), rnd(25, 55));

      vents = [];
      var ventXs = W > 900 ? [W * 0.13, W * 0.88] : [W * 0.82];
      ventXs.forEach(function (vx) {
        var vy = dune(vx) + 12, vh = rnd(70, 105), vw = rnd(26, 34);
        var cg = f.createLinearGradient(vx - vw, 0, vx + vw, 0);
        cg.addColorStop(0, "#090c10");
        cg.addColorStop(0.5, "#1f252c");
        cg.addColorStop(1, "#07090c");
        f.fillStyle = cg;
        f.beginPath();
        f.moveTo(vx - vw, vy);
        f.bezierCurveTo(vx - vw * 0.7, vy - vh * 0.4, vx - vw * 0.45, vy - vh * 0.8, vx - vw * 0.25, vy - vh);
        f.lineTo(vx + vw * 0.25, vy - vh);
        f.bezierCurveTo(vx + vw * 0.45, vy - vh * 0.8, vx + vw * 0.7, vy - vh * 0.4, vx + vw, vy);
        f.closePath();
        f.fill();
        softDot(f, vx, vy - vh, vw * 0.45, "231,184,115", 0.2);
        vents.push({ x: vx, y: floorY - 40 + vy - vh });
      });

      f.globalCompositeOperation = "source-atop";
      f.fillStyle = "rgba(2,8,16,0.35)";
      f.fillRect(0, 0, W, fh);
    };

    var populate = function () {
      // 개체 수를 절제하여 여백과 고요함 확보
      var area = clamp(W * H / (1440 * 900), 0.35, 1.3), n = function (k) { return Math.max(1, Math.round(k * area)); };
      var top = 60, bot = floorY - 30, Y = function () { return rnd(top, bot); }, X = function () { return rnd(0, W); }, k;
      fish = []; schools = [];
      var add = function (type, cnt, zs) { for (var i = 0; i < n(cnt); i++) fish.push(makeFish(type, pick(zs), X(), Y())); };
      add("grenadier", 1, [0]);
      add("lantern", 3, [0]);
      add("hatchet", 1, [0]);
      add("hatchet", 2, [1, 2]);
      add("viper", 1, [1, 2]);
      add("dragon", 1, [1, 2]);
      add("grenadier", 1, [1]);
      fish.push(makeFish("angler", 1, X(), rnd(bot * 0.65, bot)));
      if (W > 900) fish.push(makeFish("angler", 2, X(), rnd(bot * 0.55, bot)));

      for (var s = 0; s < n(1); s++) {
        var c = { x: X(), y: rnd(top, bot * 0.75), vx: 0, vy: 0, tx: X(), ty: Y(), retarget: 0, speed: rnd(22, 32) }, z = 1;
        schools.push(c);
        for (var m = 0; m < n(7); m++) {
          var tt = makeFish("lantern", z, c.x + rnd(-45, 45), c.y + rnd(-22, 22));
          tt.school = c;
          tt.ox = rnd(-55, 55);
          tt.oy = rnd(-28, 28);
          fish.push(tt);
        }
      }

      jellies = [];
      for (k = 0; k < n(2); k++) jellies.push(makeJelly(pick([0, 1, 2]), X(), Y()));
      for (k = 0; k < n(1); k++) jellies.push(makeJelly(pick([0, 1]), X(), Y(), true));
      shrimps = [];
      for (k = 0; k < n(3); k++) shrimps.push(makeShrimp(X(), floorY + rnd(14, 26)));
      whips = [];
      for (k = 0; k < Math.round(W / 180); k++) whips.push({ x: rnd(0, W), h: rnd(40, 120), ph: rnd(0, TAU), c: pick(["143,233,225", "110,185,215"]) });
      snow = [];
      for (k = 0; k < W / 14; k++) snow.push({ x: X(), y: rnd(0, H), r: rnd(0.4, 1.3), vy: rnd(3, 9), ph: rnd(0, TAU), a: rnd(0.12, 0.35) });
    };

    var resize = function () {
      var nw = window.innerWidth, nh = window.innerHeight;
      if (!nw || !nh) return;
      if (nw === W && Math.abs(nh - H) < 140 && fish.length) return;
      W = nw; H = nh; floorY = H - clamp(H * 0.1, 54, 110);
      tank.width = Math.round(W * DPR); tank.height = Math.round(H * DPR);
      farC.width = Math.max(1, Math.round(W * DPR * FAR)); farC.height = Math.max(1, Math.round(H * DPR * FAR));
      build(); populate();
      frame(performance.now());
    };

    var nearest = function (x, y, maxD, onlyFloor) {
      var best = null, bd = maxD * maxD;
      for (var i = 0; i < pellets.length; i++) {
        var p = pellets[i];
        if (onlyFloor && !p.floor) continue;
        var d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
        if (d < bd) { bd = d; best = p; }
      }
      return best;
    };

    var eat = function (p, who) {
      var i = pellets.indexOf(p);
      if (i < 0) return;
      pellets.splice(i, 1);
      eaten++;
      who.gulp = 0.25;
      // 게임처럼 몸집이 커지는 연출 제거 (성숙하고 일관된 비율 유지)
      sparks.push({ x: p.x, y: p.y, t: lastT, c: "231,184,115", r: 14 });
      updateBadge();
    };

    var steer = function (f, dt, t) {
      var sc = f.scale, top = f.z === 0 ? 70 : 50, bot = floorY - (f.z === 0 ? 70 : 24) - f.len * sc * 0.3;
      var food = f.z > 0 && pellets.length ? nearest(f.x, f.y, 650) : null, tx, ty, spd = f.speed * (f.z === 0 ? 0.65 : 1);
      if (f.flee > 0) { f.flee -= dt; tx = f.fx; ty = f.fy; spd *= 2.1; }
      else if (food) { tx = food.x; ty = food.y; spd *= 1.65; }
      else if (f.school) {
        tx = f.school.x + f.ox + Math.sin(t * 0.6 + f.seed) * 10;
        ty = f.school.y + f.oy + Math.cos(t * 0.5 + f.seed) * 6;
        spd = f.school.speed * 1.15;
      } else {
        f.retarget -= dt;
        if (f.retarget <= 0 || Math.abs(f.tx - f.x) + Math.abs(f.ty - f.y) < 30) {
          f.tx = rnd(-80, W + 80);
          f.ty = rnd(top, bot);
          f.retarget = rnd(5, 12);
        }
        tx = f.tx; ty = f.ty;
      }
      var dx = tx - f.x, dy = ty - f.y, d = Math.hypot(dx, dy) || 1, k = Math.min(1, dt * (food || f.flee > 0 ? 2.1 : 0.9));
      if (f.school && !food && f.flee <= 0) spd *= clamp(d / 65, 0.4, 1.4);
      f.vx += (dx / d * spd - f.vx) * k;
      f.vy += (dy / d * spd * 0.55 - f.vy) * k;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.y = clamp(f.y, top, bot);
      if (f.x < -160) f.x = W + 150; else if (f.x > W + 160) f.x = -150;
      if (Math.abs(f.vx) > 2.5) f.face += ((f.vx >= 0 ? 1 : -1) - f.face) * Math.min(1, dt * 2.5);
      f.pitch = clamp(Math.atan2(f.vy, Math.abs(f.vx) + 8) * 0.65, -0.4, 0.4);
      var spd2 = Math.hypot(f.vx, f.vy);
      f.phase += dt * (3.8 + spd2 / (f.len * sc) * 4.8);
      f.amp += (clamp(0.24 + spd2 / (f.speed * 2.6), 0.24, 0.58) - f.amp) * Math.min(1, dt * 1.8);
      f.bend += (clamp((f.pitch - f.pp) / (dt || 0.016) * 0.3, -0.25, 0.25) - f.bend) * Math.min(1, dt * 4);
      f.pp = f.pitch;
      if (f.gulp > 0) f.gulp -= dt;
      if (food) {
        var mx = f.x + (f.face >= 0 ? 1 : -1) * f.len * sc * 0.5;
        if (Math.hypot(food.x - mx, food.y - f.y) < 6 + f.len * sc * 0.18) eat(food, f);
      }
    };

    var moveSchool = function (c, dt) {
      c.retarget -= dt;
      if (c.retarget <= 0 || Math.abs(c.tx - c.x) + Math.abs(c.ty - c.y) < 40) {
        c.tx = rnd(40, W - 40);
        c.ty = rnd(70, floorY - 80);
        c.retarget = rnd(6, 13);
      }
      var dx = c.tx - c.x, dy = c.ty - c.y, d = Math.hypot(dx, dy) || 1, k = Math.min(1, dt * 0.7);
      c.vx += (dx / d * c.speed - c.vx) * k;
      c.vy += (dy / d * c.speed * 0.5 - c.vy) * k;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
    };

    var moveJelly = function (j, dt) {
      j.ph += dt * (j.comb ? 0.75 : 1.35);
      var thrust = Math.max(0, Math.sin(j.ph));
      thrust *= thrust;
      j.y += (j.comb ? -3 + Math.sin(j.ph) * 4.5 : 5.5 - (13 + j.r * 0.4) * thrust) * dt * j.scale;
      j.x += (j.vx + Math.sin(j.ph * 0.2) * 2.5) * dt;
      if (j.y < -j.r * 4) { j.y = floorY + j.r; j.x = rnd(0, W); }
      if (j.y > floorY - j.r) j.y = floorY - j.r;
      if (j.x < -80) j.x = W + 60; else if (j.x > W + 80) j.x = -60;
    };

    var moveShrimp = function (s, dt) {
      var food = pellets.length ? nearest(s.x, s.y, 260, true) : null;
      if (food) {
        s.state = "walk"; s.face = food.x > s.x ? 1 : -1; s.vx = s.face * 20;
        if (Math.abs(food.x - s.x) < s.len * 0.5) { eat(food, s); s.vx = 0; s.state = "idle"; s.timer = 1.5; }
      } else {
        s.timer -= dt;
        if (s.timer <= 0) {
          if (s.state === "idle") {
            s.state = "walk"; s.face = Math.random() < 0.5 ? -1 : 1;
            s.vx = s.face * rnd(6, 13); s.timer = rnd(1.5, 4);
          } else {
            s.state = "idle"; s.vx = 0; s.timer = rnd(1.5, 5);
          }
        }
      }
      s.x += s.vx * dt;
      if (s.x < 10 || s.x > W - 10) { s.face *= -1; s.vx = -s.vx; s.x = clamp(s.x, 10, W - 10); }
    };

    var drawWhip = function (p, t) {
      var sw = Math.sin(t * 0.5 + p.ph) * p.h * 0.07, bx = p.x, by = floorY + 30, tx = p.x + sw, ty = by - p.h;
      g.strokeStyle = "rgba(110,150,175,0.22)";
      g.lineWidth = 1.2;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(bx, by);
      g.quadraticCurveTo(bx + sw * 0.3, by - p.h * 0.5, tx, ty);
      g.stroke();
      g.globalCompositeOperation = "lighter";
      softDot(g, tx, ty, 8, p.c, 0.18 + 0.14 * Math.sin(t * 1.2 + p.ph));
      g.globalCompositeOperation = "source-over";
    };

    var drawPellet = function (p) {
      g.globalCompositeOperation = "lighter";
      softDot(g, p.x, p.y, p.r * 3.5, "231,184,115", 0.3);
      g.globalCompositeOperation = "source-over";
      g.fillStyle = "#e7b873";
      g.beginPath();
      g.arc(p.x, p.y, p.r * 0.7, 0, TAU);
      g.fill();
    };

    var frame = function (ms) {
      var t = ms / 1000, dt = clamp(t - lastT || 0.016, 0, 0.05), i;
      lastT = t;
      if (!W || !H) return;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = "source-over";
      g.globalAlpha = 1;
      g.drawImage(bgC, 0, 0);
      if (depthP > 0) {
        g.fillStyle = "rgba(0,2,5," + (depthP * 0.62).toFixed(3) + ")";
        g.fillRect(0, 0, tank.width, tank.height);
      }
      g.setTransform(DPR, 0, 0, DPR, 0, 0);

      if (!reduce && !whale && t > nextWhale) {
        var dir = Math.random() < 0.5 ? 1 : -1;
        whale = { dir: dir, x: dir > 0 ? -320 : W + 320, y: rnd(H * 0.15, H * 0.4), span: rnd(280, 440), ph: rnd(0, TAU) };
      }
      if (whale) {
        whale.x += whale.dir * 14 * dt;
        drawWhale(g, whale, t);
        if (whale.x < -480 || whale.x > W + 480) { whale = null; nextWhale = t + rnd(40, 65); }
      }

      for (i = 0; i < schools.length; i++) moveSchool(schools[i], dt);
      for (i = 0; i < fish.length; i++) steer(fish[i], dt, t);
      for (i = 0; i < jellies.length; i++) moveJelly(jellies[i], dt);
      for (i = 0; i < shrimps.length; i++) moveShrimp(shrimps[i], dt);

      var lamp = mouse.x != null ? { x: mouse.x, y: mouse.y, r: 360, k: 0.42 } : null;
      var layer = function (z, ctx) {
        for (var q = 0; q < jellies.length; q++) if (jellies[q].z === z) drawJelly(ctx, jellies[q], t);
        for (q = 0; q < fish.length; q++) if (fish[q].z === z) drawFish(ctx, fish[q], z ? lamp : null);
      };

      farG.setTransform(1, 0, 0, 1, 0, 0);
      farG.clearRect(0, 0, farC.width, farC.height);
      farG.setTransform(DPR * FAR, 0, 0, DPR * FAR, 0, 0);
      layer(0, farG);
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.drawImage(farC, 0, 0, tank.width, tank.height);
      g.setTransform(DPR, 0, 0, DPR, 0, 0);
      g.fillStyle = "rgba(1,5,10,0.48)";
      g.fillRect(0, 0, W, H);

      for (i = 0; i < whips.length; i++) drawWhip(whips[i], t);
      layer(1, g);
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.drawImage(floorC, 0, Math.round((floorY - 40) * DPR));
      g.setTransform(DPR, 0, 0, DPR, 0, 0);

      for (i = 0; i < pellets.length; i++) if (pellets[i].floor) drawPellet(pellets[i]);
      for (i = 0; i < shrimps.length; i++) drawShrimp(g, shrimps[i], t);
      layer(2, g);

      for (i = pellets.length - 1; i >= 0; i--) {
        var p = pellets[i];
        if (!p.floor) {
          p.y += p.vy * dt;
          p.x += Math.sin(t * 1.8 + p.ph) * 8 * dt;
          if (p.y >= floorY + 26) { p.floor = true; p.y = floorY + rnd(24, 34); }
          drawPellet(p);
        } else {
          p.life -= dt;
          if (p.life <= 0) pellets.splice(i, 1);
        }
      }

      if (!reduce) for (i = 0; i < vents.length; i++) if (Math.random() < 0.4) smoke.push({ x: vents[i].x + rnd(-4, 4), y: vents[i].y, r: rnd(4, 8), vy: rnd(14, 24), vx: rnd(-3, 3), life: 1 });
      for (i = smoke.length - 1; i >= 0; i--) {
        var sm = smoke[i];
        sm.y -= sm.vy * dt; sm.x += sm.vx * dt; sm.r += 7 * dt; sm.life -= 0.25 * dt;
        if (sm.life <= 0) { smoke.splice(i, 1); continue; }
        softDot(g, sm.x, sm.y, sm.r, "55,68,80", 0.1 * sm.life);
      }

      for (i = bubbles.length - 1; i >= 0; i--) {
        var bb = bubbles[i];
        bb.y -= bb.vy * dt; bb.x += Math.sin(t * 2.5 + bb.ph) * 10 * dt;
        if (bb.y < -10) { bubbles.splice(i, 1); continue; }
        g.strokeStyle = "rgba(143,233,225,0.28)";
        g.lineWidth = 0.7;
        g.beginPath();
        g.arc(bb.x, bb.y, bb.r, 0, TAU);
        g.stroke();
      }

      for (i = 0; i < snow.length; i++) {
        var sn = snow[i];
        sn.y += sn.vy * dt; sn.x += Math.sin(t * 0.4 + sn.ph) * 3.5 * dt;
        if (sn.y > floorY + 20) { sn.y = -4; sn.x = rnd(0, W); }
        g.fillStyle = "rgba(196,226,240," + sn.a + ")";
        g.fillRect(sn.x, sn.y, sn.r, sn.r);
      }

      g.globalCompositeOperation = "lighter";
      if (!reduce && Math.random() < 0.025) sparks.push({ x: rnd(0, W), y: rnd(60, floorY), t: t, c: pick(["143,233,225", "110,185,215"]), r: rnd(4, 10) });
      for (i = sparks.length - 1; i >= 0; i--) {
        var sp = sparks[i], age = Math.max(0, t - sp.t);
        if (age > 1.2) { sparks.splice(i, 1); continue; }
        softDot(g, sp.x, sp.y, sp.r * (1 + age), sp.c, 0.55 * (1 - age / 1.2));
      }
      if (mouse.x != null) softDot(g, mouse.x, mouse.y, 240, "143,233,225", 0.06);
      for (i = surf.length - 1; i >= 0; i--) {
        var sf = surf[i], ag = Math.max(0, t - sf.t);
        if (ag > 1.4) { surf.splice(i, 1); continue; }
        softDot(g, sf.x, 0, 40 + ag * 110, "231,184,115", 0.2 * (1 - ag / 1.4));
      }
      g.globalCompositeOperation = "source-over";
    };

    var loop = function (ms) {
      if (!document.body.classList.contains("lock")) {
        var w0 = performance.now();
        frame(ms);
        work = work * 0.96 + (performance.now() - w0) * 0.04;
        frames++;
        if (frames > 90) {
          if (work > 22) LOD_CAP = 0;
          else if (work > 13 && LOD_CAP > 1) LOD_CAP = 1;
        }
      }
      if (!reduce || pellets.length || performance.now() < keepAlive) requestAnimationFrame(loop);
      else running = false;
    };
    var work = 0, frames = 0;
    var run = function () {
      if (!running) {
        running = true;
        lastT = performance.now() / 1000;
        requestAnimationFrame(loop);
      }
    };

    /* ---------------- 먹이 주기 ---------------- */
    var btn = document.createElement("button"), toast = document.createElement("div");
    btn.type = "button";
    btn.className = "feed-btn";
    btn.setAttribute("aria-label", "유기물 투하 (단축키 F)");
    btn.innerHTML = '<span class="feed-dot" aria-hidden="true"></span><span>먹이 주기</span><kbd>F</kbd><b class="feed-count" aria-hidden="true"></b>';
    toast.className = "toast";
    toast.setAttribute("role", "status");
    document.body.appendChild(btn);
    document.body.appendChild(toast);

    var toastT;
    var say = function (msg) {
      toast.textContent = msg;
      toast.classList.add("on");
      clearTimeout(toastT);
      toastT = setTimeout(function () { toast.classList.remove("on"); }, 1800);
    };
    var updateBadge = function () { btn.querySelector(".feed-count").textContent = eaten ? eaten : ""; };
    var lastFeed = 0, feeds = 0;
    var feed = function (x) {
      var now = performance.now();
      if (now - lastFeed < 250) return;
      lastFeed = now;
      if (x == null) x = mouse.x != null ? mouse.x : rnd(W * 0.25, W * 0.75);
      x = clamp(x, 30, W - 30);
      for (var i = 0; i < 10; i++) pellets.push({ x: x + rnd(-50, 50), y: rnd(-30, -4), vy: rnd(15, 26), ph: rnd(0, TAU), floor: false, life: 10, r: rnd(2, 3) });
      if (pellets.length > 120) pellets.splice(0, pellets.length - 120);
      surf.push({ x: x, t: now / 1000 });
      feeds++;
      say(feeds === 1 ? "유기물(플랑크톤)을 투하했습니다" : "유기물을 추가 투하했습니다");
      keepAlive = now + 12000;
      run();
    };

    btn.addEventListener("click", function () { feed(rnd(W * 0.2, W * 0.8)); });
    window.addEventListener("keydown", function (e) {
      if (e.code !== "KeyF" || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      var el = document.activeElement;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable)) return;
      if (document.body.classList.contains("lock")) return;
      e.preventDefault();
      feed();
    });
    window.addEventListener("pointermove", function (e) { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });
    window.addEventListener("pointerdown", function (e) {
      if (e.target.closest("a,button,input,textarea,select,summary,iframe,.world,.item,.principle,.essay,.spec,.demo-modal")) return;
      var x = e.clientX, y = e.clientY, i;
      for (i = 0; i < fish.length; i++) {
        var f = fish[i], dx = f.x - x, dy = f.y - y, d = Math.hypot(dx, dy);
        if (d < 220 && f.z > 0) {
          f.flee = 0.8;
          f.fx = f.x + dx / (d || 1) * 300;
          f.fy = f.y + dy / (d || 1) * 180;
        }
      }
      for (i = 0; i < 5; i++) bubbles.push({ x: x + rnd(-8, 8), y: y + rnd(-6, 6), r: rnd(1.5, 3), vy: rnd(32, 65), ph: rnd(0, TAU) });
      keepAlive = performance.now() + 3000;
      run();
    });

    var rT;
    window.addEventListener("resize", function () { clearTimeout(rT); rT = setTimeout(resize, 150); });
    resize();
    if (!reduce) run();
  })();

  /* ======================================================
     카드 속 작은 수조 (관측창 표본)
     ====================================================== */
  var SPECIMEN = {
    lantern: ["Myctophidae", "샛비늘치과"],
    angler: ["Lophiiformes", "아귀목"],
    hatchet: ["Sternoptychidae", "손도끼고기과"],
    viper: ["Chauliodus sloani", "독사고기"],
    jelly: ["Scyphozoa", "해파리강"]
  };
  document.querySelectorAll(".art[data-species]").forEach(function (el) {
    var type = el.getAttribute("data-species"), c = document.createElement("canvas"), g = c.getContext("2d");
    el.insertBefore(c, el.firstChild);
    if (SPECIMEN[type] && !el.querySelector(".specimen")) {
      var lab = document.createElement("span");
      lab.className = "specimen";
      lab.setAttribute("aria-hidden", "true");
      lab.innerHTML = "<b>" + SPECIMEN[type][0] + "</b>" + SPECIMEN[type][1];
      el.appendChild(lab);
    }
    var W = 0, H = 0, DPR = Math.min(window.devicePixelRatio || 1, 2), list = [], bubbles = [], visible = false, lastT = 0;
    var draw = function (ms) {
      var t = ms / 1000, dt = clamp(t - lastT || 0.016, 0, 0.05), i, x;
      lastT = t;
      if (!W) return;
      g.setTransform(DPR, 0, 0, DPR, 0, 0);
      var gr = g.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, "#04101b");
      gr.addColorStop(1, "#010408");
      g.fillStyle = gr;
      g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = "lighter";
      softDot(g, W * 0.5, H * 0.45, Math.max(W, H) * 0.5, "143,233,225", 0.06);
      for (i = 0; i < 3; i++) softDot(g, (Math.sin(t * 0.08 + i * 2.3) * 0.5 + 0.5) * W, (Math.cos(t * 0.1 + i) * 0.4 + 0.45) * H, 2, "143,233,225", 0.25 + 0.2 * Math.sin(t * 1.5 + i));
      g.globalCompositeOperation = "source-over";
      g.fillStyle = "#080d12";
      g.beginPath();
      g.moveTo(0, H);
      for (x = 0; x <= W; x += 10) g.lineTo(x, H - 16 - Math.sin(x * 0.03) * 4);
      g.lineTo(W, H);
      g.closePath();
      g.fill();

      for (i = 0; i < list.length; i++) {
        var o = list[i];
        if (o.kind === "jelly") {
          o.ph += dt * 1.3;
          var th = Math.max(0, Math.sin(o.ph));
          o.y += (5 - 18 * th * th) * dt;
          if (o.y < -40) o.y = H + 20;
          drawJelly(g, o, t);
        } else {
          o.x += o.vx * dt;
          o.y += Math.sin(t * 0.6 + o.seed) * 4.5 * dt;
          if (o.x > W + 60) o.x = -60;
          if (o.x < -60) o.x = W + 60;
          o.phase += dt * (o.type === "angler" ? 3.2 : 5.2);
          drawFish(g, o, { x: W * 0.3, y: -H * 0.25, r: Math.max(W, H) * 1.3, k: 0.35 });
        }
      }
      if (Math.random() < 0.04) bubbles.push({ x: rnd(10, W - 10), y: H - 14, r: rnd(1, 2.2), vy: rnd(16, 32) });
      g.strokeStyle = "rgba(143,233,225,0.18)";
      g.lineWidth = 0.6;
      for (i = bubbles.length - 1; i >= 0; i--) {
        var b = bubbles[i];
        b.y -= b.vy * dt;
        if (b.y < -5) { bubbles.splice(i, 1); continue; }
        g.beginPath();
        g.arc(b.x, b.y, b.r, 0, TAU);
        g.stroke();
      }
    };

    var size = function () {
      W = el.clientWidth; H = el.clientHeight;
      if (!W) return;
      c.width = Math.round(W * DPR); c.height = Math.round(H * DPR);
      list = [];
      var i;
      if (type === "jelly") {
        for (i = 0; i < 2; i++) {
          var j = makeJelly(1, rnd(W * 0.25, W * 0.75), rnd(H * 0.3, H * 0.7));
          j.r = rnd(18, 26); j.scale = 1.15;
          list.push(j);
        }
      } else {
        var S = SPECIES[type], cnt = type === "lantern" ? 6 : type === "angler" ? 1 : 2;
        for (i = 0; i < cnt; i++) {
          var f = makeFish(type, 1, rnd(0, W), rnd(H * 0.3, H * 0.65));
          f.scale = (type === "hatchet" ? 46 : 58) / ((S.len[0] + S.len[1]) / 2) * (i ? 0.75 : 1);
          f.vx = (i % 2 ? -1 : 1) * rnd(10, 16);
          f.face = f.vx > 0 ? 1 : -1;
          list.push(f);
        }
      }
      draw(performance.now());
    };

    var loop = function (ms) { if (!visible || reduce) return; draw(ms); requestAnimationFrame(loop); };
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (en) {
        var was = visible;
        visible = en[0].isIntersecting;
        if (visible && !was) { lastT = performance.now() / 1000; requestAnimationFrame(loop); }
      }).observe(el);
    }
    var rT;
    window.addEventListener("resize", function () { clearTimeout(rT); rT = setTimeout(size, 150); });
    size();
  });

  /* ---------------- 헤더 / 메뉴 / 수심계 ---------------- */
  var header = document.querySelector(".site-header");
  var gauge = document.createElement("div"), gMark, gVal, gZone;
  gauge.className = "gauge";
  gauge.setAttribute("aria-hidden", "true");
  gauge.innerHTML = '<span class="g-zone"></span><div class="g-track"><i class="g-mark"></i></div><span class="g-val"></span>';
  document.body.appendChild(gauge);
  gMark = gauge.querySelector(".g-mark");
  gVal = gauge.querySelector(".g-val");
  gZone = gauge.querySelector(".g-zone");
  var lastZone = "";

  var onScroll = function () {
    var y = window.pageYOffset, max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    if (header) header.classList.toggle("scrolled", y > 24);
    depthP = clamp(y / max, 0, 1);
    var m = Math.round((320 + depthP * 3880) / 10) * 10;
    var zone = m < 1000 ? "Mesopelagic" : m < 4000 ? "Bathypelagic" : "Abyssopelagic";
    gMark.style.top = (depthP * 100) + "%";
    gVal.innerHTML = m.toLocaleString("en-US") + "<small>m</small>";
    if (zone !== lastZone) { gZone.textContent = zone; lastZone = zone; }
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  var toggle = document.querySelector(".nav-toggle");
  var menu = document.querySelector(".menu");
  if (toggle && menu) {
    toggle.addEventListener("click", function () {
      var open = menu.classList.toggle("open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }

  /* ---------------- 스크롤 등장 ---------------- */
  var targets = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
      });
    }, { threshold: 0.12 });
    targets.forEach(function (el, i) { el.style.setProperty("--d", ((i % 3) * 0.1) + "s"); io.observe(el); });
  } else {
    targets.forEach(function (el) { el.classList.add("in"); });
  }

  /* ---------------- 프로젝트 필터 ---------------- */
  var chips = document.querySelectorAll(".chip[data-filter]");
  var items = document.querySelectorAll(".item[data-tags]");
  chips.forEach(function (chip) {
    chip.addEventListener("click", function () {
      var f = chip.getAttribute("data-filter");
      chips.forEach(function (c) { c.classList.toggle("on", c === chip); });
      items.forEach(function (it) {
        var tags = it.getAttribute("data-tags").split(" ");
        it.classList.toggle("hidden", f !== "all" && tags.indexOf(f) < 0);
      });
    });
  });

  /* ---------------- 라이브 데모 모달 ---------------- */
  var modal = document.querySelector(".demo-modal");
  if (modal) {
    var frameEl = modal.querySelector("iframe"), ttl = modal.querySelector(".ttl"), ext = modal.querySelector(".ext"), lastFocus = null;
    var open = function (src, title) {
      lastFocus = document.activeElement;
      frameEl.src = src; ttl.textContent = title; ext.href = src;
      modal.classList.add("open"); document.body.classList.add("lock");
      modal.querySelector(".close").focus();
    };
    var close = function () {
      modal.classList.remove("open"); document.body.classList.remove("lock"); frameEl.src = "about:blank";
      if (history.replaceState && location.hash.indexOf("#demo-") === 0) history.replaceState(null, "", location.pathname);
      if (lastFocus) lastFocus.focus();
    };
    modal.querySelector(".close").addEventListener("click", close);
    modal.addEventListener("click", function (e) { if (e.target === modal) close(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && modal.classList.contains("open")) close(); });
    document.querySelectorAll("[data-demo]").forEach(function (w) {
      var go = function (e) {
        if (e && e.target.closest("a[target]")) return;
        open(w.getAttribute("data-demo"), w.getAttribute("data-title"));
      };
      w.addEventListener("click", go);
      w.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(e); } });
    });
    var m = location.hash.match(/^#demo-(\w+)/);
    if (m) {
      var tgt = document.querySelector('[data-demo-id="' + m[1] + '"]');
      if (tgt) open(tgt.getAttribute("data-demo"), tgt.getAttribute("data-title"));
    }
  }

  var y = document.getElementById("year");
  if (y) y.textContent = new Date().getFullYear();
})();