// dev-han portfolio — Deep Sea (refined)
// 화면 전체가 심해: 아귀 · 랜턴피시 · 손도끼고기 · 독사고기 · 흑룡어 · 해파리 · 빗해파리 · 심해새우 · 고래
// 만화풍 대신 실루엣 + 생물발광 위주로 그리고, 스크롤할수록 깊어지며 어두워짐(우측 수심계)
// F 키 / 먹이 버튼으로 먹이 주기, 빈 곳 클릭 시 물고기가 놀라 흩어짐
// 메뉴, 등장 효과, 프로젝트 필터, 라이브 데모 모달
(function () {
  "use strict";

  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var TAU = Math.PI * 2;
  var depthP = 0;   // 스크롤 진행도(0~1) — 깊이 내려갈수록 배경이 어두워짐
  var rnd = function (a, b) { return a + Math.random() * (b - a); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var pick = function (a) { return a[(Math.random() * a.length) | 0]; };

  var softDot = function (g, x, y, r, rgb, a) {
    if (!(r > 0)) return;
    var gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, "rgba(" + rgb + "," + a + ")"); gr.addColorStop(1, "rgba(" + rgb + ",0)");
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  };
  /* ======================================================
     물고기 — 실사형 절차적 렌더러
     · 몸: 척추(spine) 위에 종별 실측 비율의 등·배 윤곽을 얹어 만든다
     · 헤엄: 옆에서 보면 꼬리는 위아래가 아니라 앞뒤(관찰자 쪽)로 흔들리므로,
            꼬리와 몸 뒷부분이 원근으로 짧아졌다 길어지는 방식으로 표현하고
            진행 방향이 바뀌는 만큼 몸 전체가 휜다
     · 표면: 비늘 질감 · 은빛 반사 띠 · 보는 각도에 따라 변하는 무지갯빛 · 아가미덮개 · 측선
     · 지느러미: 반투명 막 + 기조(ray) / 눈: 홍채 · 동공 · 반사층(eyeshine) · 하이라이트
     · 조명: 커서 탐조등이 닿는 곳만 밝게, 아귀는 자기 미끼 빛이 얼굴을 비춘다
     ====================================================== */
  var SEG = 18;
  var rgba = function (rgb, a) { return "rgba(" + rgb + "," + (a < 0 ? 0 : a > 1 ? 1 : a).toFixed(3) + ")"; };

  // 윤곽 제어점 → SEG 간격 표본 (선형 보간 후 한 번 부드럽게)
  var bakeProfile = function (pts) {
    var out = new Float32Array(SEG + 1), i, j, s;
    for (i = 0; i <= SEG; i++) {
      s = i / SEG; out[i] = pts[pts.length - 1][1];
      for (j = 1; j < pts.length; j++) if (s <= pts[j][0]) { var a = pts[j - 1], b = pts[j]; out[i] = a[1] + (b[1] - a[1]) * (s - a[0]) / ((b[0] - a[0]) || 1); break; }
    }
    var sm = out.slice();
    for (i = 1; i < SEG; i++) sm[i] = out[i - 1] * .25 + out[i] * .5 + out[i + 1] * .25;
    return sm;
  };

  // 발광 스프라이트(방사형 그라디언트를 매번 만들지 않도록 색별로 한 번만 그림)
  var glowCache = {};
  var glow = function (g, x, y, r, rgb, a) {
    if (!(r > 0) || !(a > 0)) return;
    var c = glowCache[rgb];
    if (!c) {
      c = document.createElement("canvas"); c.width = c.height = 64;
      var x2 = c.getContext("2d"), gr = x2.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, "rgba(" + rgb + ",1)"); gr.addColorStop(.22, "rgba(" + rgb + ",.5)"); gr.addColorStop(.55, "rgba(" + rgb + ",.12)"); gr.addColorStop(1, "rgba(" + rgb + ",0)");
      x2.fillStyle = gr; x2.fillRect(0, 0, 64, 64); glowCache[rgb] = c;
    }
    var pa = g.globalAlpha; g.globalAlpha = pa * Math.min(1, a);
    g.drawImage(c, x - r, y - r, r * 2, r * 2); g.globalAlpha = pa;
  };

  // 비늘(겹친 반원 격자) · 벨벳 피부(미세 잡티) 텍스처
  var TEX = {};
  var texture = function (name) {
    if (TEX[name]) return TEX[name];
    var c = document.createElement("canvas"), x = c.getContext("2d"), i, j;
    if (name === "scales") {
      c.width = 10; c.height = 12; x.strokeStyle = "#fff"; x.lineWidth = .7;
      for (i = -1; i <= 2; i++) for (j = -1; j <= 2; j++) {
        x.beginPath(); x.arc(i * 10, j * 12, 6.4, Math.PI * .5, Math.PI * 1.5); x.stroke();
        x.beginPath(); x.arc(i * 10 + 5, j * 12 + 6, 6.4, Math.PI * .5, Math.PI * 1.5); x.stroke();
      }
    } else {
      c.width = c.height = 64;
      for (i = 0; i < 1100; i++) { x.fillStyle = Math.random() < .3 ? "rgba(255,255,255,.22)" : "rgba(0,0,0,.55)"; x.fillRect(Math.random() * 64, Math.random() * 64, 1, 1); }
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

  // 지느러미 높이 분포: tri(앞이 높고 뒤로 낮아짐) · even(길고 낮은 띠) · round(둥근 막)
  var finShape = function (sh, u) {
    if (sh === "tri") return u < .2 ? .45 + u * 2.75 : 1 - (u - .2) * .85;
    if (sh === "even") return Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.04)), .3) * (.8 + .2 * (1 - u));
    return Math.pow(Math.sin(Math.PI * u), .75);
  };
  // 가늘고 끝으로 갈수록 투명해지는 이빨
  var fang = function (g, x0, y0, x1, y1, w) {
    var gr = g.createLinearGradient(x0, y0, x1, y1), mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    gr.addColorStop(0, "rgba(232,234,226,.78)"); gr.addColorStop(1, "rgba(232,234,226,.12)");
    g.fillStyle = gr; g.beginPath(); g.moveTo(x0 - w, y0);
    g.quadraticCurveTo(mx - w * .5, my, x1, y1); g.quadraticCurveTo(mx + w * .7, my, x0 + w, y0); g.closePath(); g.fill();
  };

  /* 종 정의 — 윤곽은 몸길이(L) 대비 비율. top/bot: 척추에서 등/배까지 높이
     col: [등, 옆구리, 배] · silver: 은빛 반사 · irid: 무지갯빛 · scales/ss: 비늘 진하기/크기 · velvet: 비늘 없는 피부
     fins: k(d=등쪽, a=배쪽) · a~b 위치 · h 높이 / photo: 발광기 줄(a~b 구간 n개, at=배 쪽 깊이) */
  var SPECIES = {
    // 샛비늘치(랜턴피시): 방추형, 큰 눈, 배 쪽 발광기 줄, 은청색 광택
    lantern: { len: [14, 20], speed: [40, 60], bf: .8,
      top: [[0, .004], [.05, .05], [.18, .088], [.38, .1], [.62, .084], [.86, .046], [1, .032]],
      bot: [[0, .012], [.06, .052], [.22, .088], [.46, .09], [.72, .06], [.9, .034], [1, .03]],
      col: ["#111922", "#33424e", "#6a7984"], silver: .55, irid: .5, scales: .13, ss: .07,
      eye: { s: .1, y: .014, r: .05, iris: "rgba(150,165,170,.65)" }, mouth: .15, gill: .21,
      tail: { type: "fork", len: .24, h: .13 }, fin: "120,150,172", finA: .3,
      fins: [{ k: "d", a: .36, b: .56, h: .075, shape: "tri" }, { k: "d", a: .78, b: .84, h: .022, shape: "round", flesh: 1 },
             { k: "a", a: .58, b: .8, h: .05, shape: "tri" }, { k: "a", a: .42, b: .48, h: .035, shape: "tri" }],
      pec: { s: .22, len: .13 },
      photo: [{ a: .12, b: .8, n: 9, at: .86 }, { a: .26, b: .62, n: 4, at: .42 }], pr: .012, glow: "120,220,255" },
    // 손도끼고기: 옆으로 납작하고 배가 도끼날처럼 깊음, 거울 같은 은빛, 위를 보는 관 모양 눈
    hatchet: { len: [20, 28], speed: [16, 26], bf: .82,
      top: [[0, .01], [.06, .075], [.2, .16], [.4, .2], [.55, .17], [.7, .075], [.84, .036], [1, .034]],
      bot: [[0, .03], [.07, .12], [.2, .32], [.36, .4], [.52, .36], [.66, .16], [.8, .05], [1, .034]],
      col: ["#121a22", "#566673", "#8d9ca7"], silver: 1, irid: .3, scales: .05, ss: .05,
      eye: { s: .16, y: .1, r: .06, tube: 1 }, mouth: .08, gill: .26,
      tail: { type: "fork", len: .18, h: .13 }, fin: "150,175,195", finA: .26,
      fins: [{ k: "d", a: .46, b: .58, h: .08, shape: "tri" }, { k: "d", a: .75, b: .8, h: .02, shape: "round", flesh: 1 },
             { k: "a", a: .62, b: .76, h: .05, shape: "even" }],
      pec: { s: .3, len: .12 },
      photo: [{ a: .14, b: .6, n: 11, at: .96 }, { a: .64, b: .8, n: 4, at: .92 }], pr: .014, glow: "130,205,255" },
    // 독사고기: 가늘고 긴 몸, 눈 위까지 솟는 송곳니, 등지느러미 첫 기조가 긴 실처럼 뻗음
    viper: { len: [50, 70], speed: [22, 34], bf: .9,
      top: [[0, .004], [.03, .034], [.1, .054], [.3, .055], [.6, .045], [.86, .024], [1, .016]],
      bot: [[0, .016], [.04, .05], [.12, .06], [.3, .055], [.6, .044], [.86, .024], [1, .016]],
      col: ["#05080c", "#16212b", "#283440"], silver: .3, irid: .75, scales: .15, ss: .028,
      eye: { s: .055, y: .016, r: .022, iris: "rgba(120,150,160,.55)" }, mouth: .12, gill: .13,
      tail: { type: "fork", len: .1, h: .06 }, fin: "90,120,145", finA: .28,
      fins: [{ k: "d", a: .12, b: .19, h: .05, shape: "tri" }, { k: "d", a: .88, b: .91, h: .012, shape: "round", flesh: 1 },
             { k: "a", a: .8, b: .9, h: .04, shape: "tri" }, { k: "a", a: .47, b: .52, h: .03, shape: "tri" }],
      pec: { s: .13, len: .07 }, fangs: 1, filament: 1,
      photo: [{ a: .09, b: .93, n: 15, at: .86 }, { a: .14, b: .6, n: 6, at: .5 }], pr: .007, glow: "100,190,255", post: { s: .085, rgb: "120,200,255" } },
    // 검은 용고기: 비늘 없는 벨벳 같은 검은 몸, 턱수염 끝 발광, 눈 뒤 붉은 발광기
    dragon: { len: [40, 56], speed: [18, 28], bf: .92,
      top: [[0, .003], [.03, .03], [.1, .042], [.5, .04], [.85, .028], [1, .014]],
      bot: [[0, .014], [.04, .036], [.1, .045], [.5, .04], [.85, .028], [1, .014]],
      col: ["#020304", "#090c10", "#0f1318"], silver: 0, irid: .18, velvet: .18,
      eye: { s: .05, y: .014, r: .02, iris: "rgba(90,110,120,.45)" }, mouth: .1, gill: .12,
      tail: { type: "fork", len: .08, h: .05 }, fin: "70,90,105", finA: .3,
      fins: [{ k: "d", a: .72, b: .9, h: .035, shape: "even" }, { k: "a", a: .66, b: .9, h: .035, shape: "even" }, { k: "a", a: .5, b: .53, h: .028, shape: "tri" }],
      barbel: { len: .32, rgb: "170,215,255" },
      photo: [{ a: .07, b: .95, n: 15, at: .82 }], pr: .006, glow: "110,165,255", post: { s: .075, rgb: "255,80,110" } },
    // 민태(꼬리민태류): 큰 머리와 눈, 꼬리지느러미 없이 쥐꼬리처럼 가늘어지는 몸
    grenadier: { len: [80, 120], speed: [24, 36], bf: 1,
      top: [[0, .004], [.03, .04], [.1, .085], [.2, .1], [.35, .074], [.6, .038], [.85, .013], [1, .002]],
      bot: [[0, .02], [.05, .07], [.15, .085], [.3, .064], [.55, .034], [.85, .011], [1, .002]],
      col: ["#20272e", "#46505a", "#5c666f"], silver: .22, irid: .08, scales: .22, ss: .034,
      eye: { s: .085, y: .026, r: .042, iris: "rgba(140,150,140,.55)" }, mouth: .13, mouthStart: .045, mouthOff: [.85, .75], gill: .17,
      tail: null, fin: "110,125,138", finA: .24,
      fins: [{ k: "d", a: .19, b: .26, h: .11, shape: "tri", rake: .25 }, { k: "d", a: .32, b: 1, h: .022, shape: "even" },
             { k: "a", a: .3, b: 1, h: .028, shape: "even" }, { k: "a", a: .22, b: .26, h: .05, shape: "tri" }],
      pec: { s: .2, len: .1 }, barbel: { len: .05 } },
    // 아귀(초롱아귀류): 둥근 몸, 바늘 같은 반투명 이빨, 이마의 낚싯대 끝 발광 미끼
    angler: { len: [44, 64], speed: [10, 16], bf: .8,
      top: [[0, .07], [.05, .16], [.18, .26], [.4, .3], [.62, .24], [.82, .11], [1, .06]],
      bot: [[0, .15], [.05, .23], [.22, .3], [.46, .27], [.7, .16], [.88, .07], [1, .055]],
      col: ["#110c0a", "#251b17", "#332721"], silver: 0, irid: 0, velvet: .22,
      eye: { s: .2, y: .13, r: .017, iris: "rgba(110,120,110,.45)" }, gill: .42, gillA: .14,
      tail: { type: "round", len: .2, h: .13 }, fin: "75,58,50", finA: .42,
      fins: [{ k: "d", a: .7, b: .86, h: .07, shape: "round" }, { k: "a", a: .7, b: .84, h: .055, shape: "round" }],
      pec: { s: .45, len: .1 }, angler: 1, glow: "120,255,215" }
  };
  Object.keys(SPECIES).forEach(function (k) {
    var S = SPECIES[k]; S.T = bakeProfile(S.top); S.B = bakeProfile(S.bot);
    S.mT = Math.max.apply(null, S.T); S.mB = Math.max.apply(null, S.B);
  });

  var makeFish = function (type, z, x, y) {
    var S = SPECIES[type], len = rnd(S.len[0], S.len[1]);
    return { kind: "fish", type: type, sp: S, len: len, base: len, z: z, scale: [.55, 1, 1.35][z], x: x, y: y,
             vx: rnd(-1, 1) * S.speed[0], vy: 0, face: Math.random() < .5 ? -1 : 1, pitch: 0, phase: rnd(0, TAU),
             tx: x, ty: y, retarget: 0, speed: rnd(S.speed[0], S.speed[1]), gulp: 0, flee: 0, seed: Math.random() * 1000,
             amp: .4, bend: 0, pp: 0 };
  };

  var BUF = { px: new Float32Array(SEG + 1), py: new Float32Array(SEG + 1), nx: new Float32Array(SEG + 1), ny: new Float32Array(SEG + 1),
              tx: new Float32Array(SEG + 1), ty: new Float32Array(SEG + 1), bx: new Float32Array(SEG + 1), by: new Float32Array(SEG + 1),
              q: { x: 0, y: 0, nx: 0, ny: 0, t: 0, b: 0 } };

  var LOD_CAP = 2;   // 느린 기기에서는 수조가 스스로 세부 묘사 단계를 낮춤
  // light: { x, y, r, k } — 같은 캔버스 좌표의 조명 위치(없으면 null)
  var drawFish = function (g, f, light) {
    var S = f.sp, L = f.len * f.scale;
    if (!(L > 1.5)) return;
    var fs = f.face >= 0 ? Math.max(.12, f.face) : Math.min(-.12, f.face), sg = fs < 0 ? -1 : 1;
    var lod = Math.min(LOD_CAP, L < 20 ? 0 : L < 44 ? 1 : 2), i, j, k, s, u, q, gr;
    var px = BUF.px, py = BUF.py, nx = BUF.nx, ny = BUF.ny, X = BUF.tx, Y = BUF.ty, X2 = BUF.bx, Y2 = BUF.by, T = S.T, B = S.B, Q = BUF.q;
    var Lb = L * S.bf, beat = f.phase, amp = f.amp || .4, bend = clamp((f.bend || 0) * sg, -.3, .3), ang = f.pitch * sg;
    var finRGB = S.fin, fA = S.finA, pul = .72 + .28 * Math.sin(f.seed * 3 + beat * .05);
    g.save(); g.translate(f.x, f.y); g.rotate(ang); g.scale(fs, 1);

    // 1) 척추 — 머리(+x)에서 꼬리(−x)로. 뒤로 갈수록 꼬리짓(원근 단축)이 커지고 진행 방향 변화만큼 휜다
    var ds = Lb / SEG, x = L * .5, y = 0;
    for (i = 0; i <= SEG; i++) {
      s = i / SEG;
      if (i) { var w = s * s, ph = beat - s * 2.6; x -= ds * Math.cos(amp * w * Math.sin(ph)); y += ds * (bend * s * 1.4 + Math.cos(ph) * w * amp * .05); }
      px[i] = x; py[i] = y;
    }
    for (i = 0; i <= SEG; i++) {
      var a0 = i ? i - 1 : 0, a1 = i < SEG ? i + 1 : SEG, dx = px[a1] - px[a0], dy = py[a1] - py[a0], dl = Math.hypot(dx, dy) || 1;
      nx[i] = -dy / dl; ny[i] = dx / dl;   // 등 쪽을 향하는 법선
      X[i] = px[i] + nx[i] * T[i] * L; Y[i] = py[i] + ny[i] * T[i] * L;
      X2[i] = px[i] - nx[i] * B[i] * L; Y2[i] = py[i] - ny[i] * B[i] * L;
    }
    var sp = function (s2) {   // 척추 위 임의 위치 보간
      var f2 = clamp(s2, 0, 1) * SEG, i0 = Math.min(SEG - 1, f2 | 0), t2 = f2 - i0, i1 = i0 + 1;
      Q.x = px[i0] + (px[i1] - px[i0]) * t2; Q.y = py[i0] + (py[i1] - py[i0]) * t2;
      Q.nx = nx[i0] + (nx[i1] - nx[i0]) * t2; Q.ny = ny[i0] + (ny[i1] - ny[i0]) * t2;
      Q.t = (T[i0] + (T[i1] - T[i0]) * t2) * L; Q.b = (B[i0] + (B[i1] - B[i0]) * t2) * L;
      return Q;
    };

    // 2) 몸 윤곽
    var body = new Path2D(), ridge = new Path2D();
    body.moveTo(X[0], Y[0]); ridge.moveTo(X[0], Y[0]);
    for (i = 1; i < SEG; i++) { var mx = (X[i] + X[i + 1]) / 2, my = (Y[i] + Y[i + 1]) / 2; body.quadraticCurveTo(X[i], Y[i], mx, my); ridge.quadraticCurveTo(X[i], Y[i], mx, my); }
    body.lineTo(X[SEG], Y[SEG]); ridge.lineTo(X[SEG], Y[SEG]); body.lineTo(X2[SEG], Y2[SEG]);
    for (i = SEG - 1; i >= 1; i--) body.quadraticCurveTo(X2[i], Y2[i], (X2[i] + X2[i - 1]) / 2, (Y2[i] + Y2[i - 1]) / 2);
    body.quadraticCurveTo(px[0] + (T[0] + B[0]) * L * .55 + L * .012, (Y[0] + Y2[0]) / 2, X[0], Y[0]);
    body.closePath();

    // 아귀 미끼 위치(몸 조명에 쓰므로 먼저 계산)
    var esx = 0, esy = 0, epl = 0;
    if (S.angler) { esx = px[0] + L * .2 + Math.sin(beat * .28 + f.seed) * L * .03; esy = py[0] - L * .5 + Math.cos(beat * .23) * L * .025; epl = .78 + .22 * Math.sin(beat * .9 + f.seed); }

    // 3) 꼬리지느러미 — 꼬리가 관찰자 쪽으로 돌수록 짧아 보임
    if (S.tail) {
      var fore = 1 - amp * .95 * Math.abs(Math.sin(beat - 2.6)), tl = S.tail.len * L, th = S.tail.h * L, hb = Math.max(T[SEG], B[SEG]) * L * 1.15, cp = new Path2D();
      g.save(); g.translate(px[SEG], py[SEG]); g.rotate(Math.atan2(py[SEG] - py[SEG - 1], px[SEG] - px[SEG - 1])); g.scale(fore, 1);
      if (S.tail.type === "fork") {
        cp.moveTo(-2, -hb); cp.quadraticCurveTo(tl * .45, -th * .42, tl, -th); cp.quadraticCurveTo(tl * .68, -th * .32, tl * .5, 0);
        cp.quadraticCurveTo(tl * .68, th * .32, tl, th); cp.quadraticCurveTo(tl * .45, th * .42, -2, hb);
      } else {
        cp.moveTo(-2, -hb); cp.bezierCurveTo(tl * .35, -th * 1.05, tl, -th * .9, tl * 1.04, 0); cp.bezierCurveTo(tl, th * .9, tl * .35, th * 1.05, -2, hb);
      }
      cp.closePath();
      var ca = fA * (1.25 - .25 * fore);
      gr = g.createLinearGradient(0, 0, tl, 0); gr.addColorStop(0, rgba(finRGB, Math.min(.9, ca * 1.7))); gr.addColorStop(1, rgba(finRGB, ca * .35));
      g.fillStyle = gr; g.fill(cp);
      if (lod === 2) {
        g.strokeStyle = rgba(finRGB, ca * .9); g.lineWidth = Math.max(.3, L * .003); g.beginPath();
        for (k = -5; k <= 5; k++) { var v = k / 5, ue = S.tail.type === "fork" ? tl * (.5 + .5 * Math.abs(v)) : tl * Math.sqrt(1 - v * v * .7); g.moveTo(0, v * hb * .8); g.lineTo(ue * .96, v * th * .94); }
        g.stroke();
      }
      g.restore();
    }

    // 4) 등·뒷·배·기름지느러미 (몸 뒤)
    if (lod && S.fins) for (k = 0; k < S.fins.length; k++) {
      var fn = S.fins[k], n = 8, side = fn.k === "a" ? -1 : 1, rake = fn.rake == null ? .45 : fn.rake, fbx = [], fby = [], fex = [], fey = [];
      for (j = 0; j <= n; j++) {
        u = j / n; q = sp(fn.a + (fn.b - fn.a) * u);
        var off = side > 0 ? q.t : q.b, h = fn.h * L * finShape(fn.shape, u), mnx = q.nx * side, mny = q.ny * side;
        fbx.push(q.x + mnx * off * .82); fby.push(q.y + mny * off * .82);
        fex.push(q.x + mnx * (off + h) + q.ny * h * rake); fey.push(q.y + mny * (off + h) - q.nx * h * rake);
      }
      var fp = new Path2D(); fp.moveTo(fbx[0], fby[0]); fp.lineTo(fex[0], fey[0]);
      for (j = 1; j < n; j++) fp.quadraticCurveTo(fex[j], fey[j], (fex[j] + fex[j + 1]) / 2, (fey[j] + fey[j + 1]) / 2);
      fp.lineTo(fex[n], fey[n]); fp.lineTo(fbx[n], fby[n]);
      for (j = n - 1; j >= 0; j--) fp.lineTo(fbx[j], fby[j]);
      fp.closePath();
      if (fn.flesh) g.fillStyle = S.col[1];
      else { gr = g.createLinearGradient(fbx[4], fby[4], fex[4], fey[4]); gr.addColorStop(0, rgba(finRGB, Math.min(.85, fA * 1.6))); gr.addColorStop(1, rgba(finRGB, fA * .3)); g.fillStyle = gr; }
      g.fill(fp);
      if (lod === 2 && !fn.flesh) {
        g.strokeStyle = rgba(finRGB, fA * .85); g.lineWidth = Math.max(.3, L * .0028); g.beginPath();
        for (j = 0; j <= n; j++) { g.moveTo(fbx[j], fby[j]); g.lineTo(fex[j] * .96 + fbx[j] * .04, fey[j] * .96 + fby[j] * .04); }
        g.stroke();
      }
    }

    // 5) 몸통 채색 · 질감 · 조명 (몸 안쪽으로 잘라서)
    var mT = S.mT * L, mB = S.mB * L, rx = Math.min(px[SEG], px[0]) - L * .08, rw = Math.abs(px[0] - px[SEG]) + L * .2,
        ry = -mT - L * .35, rh = mT + mB + L * .7;
    g.save(); g.clip(body);
    gr = g.createLinearGradient(0, -mT, 0, mB);
    gr.addColorStop(0, S.col[0]); gr.addColorStop(.48, S.col[1]); gr.addColorStop(1, S.col[2]);
    g.fillStyle = gr; g.fillRect(rx, ry, rw, rh);
    if (lod) {
      if (S.scales) { g.globalAlpha = S.scales; g.fillStyle = patternOf(g, "scales", Math.max(.12, L * S.ss / 12)); g.fillRect(rx, ry, rw, rh); g.globalAlpha = 1; }
      if (S.velvet) { g.globalAlpha = S.velvet; g.fillStyle = patternOf(g, "noise", Math.max(.3, L / 420)); g.fillRect(rx, ry, rw, rh); g.globalAlpha = 1; }
      g.globalCompositeOperation = "screen";
      if (S.silver) {   // 거울 같은 은빛 반사 띠
        gr = g.createLinearGradient(0, -mT, 0, mB);
        gr.addColorStop(.16, "rgba(210,225,235,0)"); gr.addColorStop(.36, "rgba(210,225,235," + (S.silver * .24).toFixed(3) + ")");
        gr.addColorStop(.5, "rgba(210,225,235,0)"); gr.addColorStop(.74, "rgba(228,236,242," + (S.silver * .18).toFixed(3) + ")"); gr.addColorStop(.96, "rgba(210,225,235,0)");
        g.fillStyle = gr; g.fillRect(rx, ry, rw, rh);
      }
      if (S.irid) {   // 보는 각도(방향·기울기)에 따라 색이 미묘하게 바뀌는 무지갯빛
        var hue = 195 + f.face * 22 + f.pitch * 90 + Math.sin(f.seed) * 18, ia = S.irid * .15;
        gr = g.createLinearGradient(px[0], 0, px[SEG], 0);
        gr.addColorStop(0, "hsla(" + hue + ",70%,55%," + ia + ")"); gr.addColorStop(.5, "hsla(" + (hue + 55) + ",65%,55%," + ia + ")"); gr.addColorStop(1, "hsla(" + (hue - 45) + ",70%,50%," + ia * .6 + ")");
        g.fillStyle = gr; g.fillRect(rx, ry, rw, rh);
      }
      g.globalCompositeOperation = "source-over";
      gr = g.createLinearGradient(0, -mT, 0, mB);   // 원통형 입체감: 등·배 가장자리로 갈수록 어둡게
      gr.addColorStop(0, "rgba(0,0,0,.5)"); gr.addColorStop(.24, "rgba(0,0,0,0)"); gr.addColorStop(.8, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(0,0,0,.42)");
      g.fillStyle = gr; g.fillRect(rx, ry, rw, rh);
    }
    if (light) {   // 탐조등
      var ldx = light.x - f.x, ldy = light.y - f.y, ld = Math.hypot(ldx, ldy), LR = light.r || 340;
      if (ld < LR) {
        var ca2 = Math.cos(ang), sa2 = Math.sin(ang), llx = (ldx * ca2 + ldy * sa2) / fs, lly = -ldx * sa2 + ldy * ca2, li = Math.pow(1 - ld / LR, 2) * (light.k || .5);
        g.globalCompositeOperation = "lighter";
        gr = g.createRadialGradient(llx, lly, 0, llx, lly, LR * .9); gr.addColorStop(0, "rgba(130,180,205," + li.toFixed(3) + ")"); gr.addColorStop(1, "rgba(130,180,205,0)");
        g.fillStyle = gr; g.fillRect(rx, ry, rw, rh); g.globalCompositeOperation = "source-over";
      }
    }
    if (S.angler) {   // 미끼 빛이 머리를 비춤
      g.globalCompositeOperation = "lighter";
      gr = g.createRadialGradient(esx, esy, 0, esx, esy, L * .9); gr.addColorStop(0, rgba(S.glow, .26 * epl)); gr.addColorStop(1, rgba(S.glow, 0));
      g.fillStyle = gr; g.fillRect(rx, ry, rw, rh); g.globalCompositeOperation = "source-over";
    }
    g.restore();

    // 6) 등선 림라이트 · 아가미덮개 · 측선
    if (lod) {
      g.strokeStyle = "rgba(165,205,225,.15)"; g.lineWidth = Math.max(.4, L * .007); g.stroke(ridge);
      if (S.gill) {
        q = sp(S.gill); var gx = q.x, gy = q.y, gt = q.t * .8, gb = q.b * .8, gnx = q.nx, gny = q.ny, gd = (gt + gb) * .36;
        var gp = new Path2D(); gp.moveTo(gx + gnx * gt, gy + gny * gt); gp.quadraticCurveTo(gx + gny * gd, gy - gnx * gd, gx - gnx * gb, gy - gny * gb);
        g.strokeStyle = "rgba(0,0,0," + (S.gillA || .34) + ")"; g.lineWidth = Math.max(.5, L * .011); g.stroke(gp);
        if (lod === 2) { g.save(); g.translate(L * .006, 0); g.strokeStyle = "rgba(190,215,230,.08)"; g.lineWidth = Math.max(.3, L * .005); g.stroke(gp); g.restore(); }
      }
      if (lod === 2 && S.scales) {
        g.beginPath();
        for (j = 0; j <= 14; j++) { q = sp((S.gill || .2) + .03 + j / 14 * (.95 - (S.gill || .2))); var llx2 = q.x + q.nx * q.t * .32, lly2 = q.y + q.ny * q.t * .32; if (j) g.lineTo(llx2, lly2); else g.moveTo(llx2, lly2); }
        g.setLineDash([L * .012, L * .009]); g.strokeStyle = "rgba(190,215,230,.14)"; g.lineWidth = Math.max(.3, L * .004); g.stroke(); g.setLineDash([]);
      }
    }

    // 7) 입
    if (S.mouth) {
      var mo = S.mouthOff || [.35, .25];
      q = sp(S.mouthStart || 0); var m0x = q.x + L * .002, m0y = q.y - q.ny * q.b * mo[0];
      q = sp(S.mouth); var m1x = q.x - q.nx * q.b * mo[1], m1y = q.y - q.ny * q.b * mo[1], open = f.gulp > 0 ? L * .025 : 0;
      g.strokeStyle = "rgba(0,0,0,.62)"; g.lineWidth = Math.max(.4, L * .007);
      g.beginPath(); g.moveTo(m0x, m0y); g.quadraticCurveTo((m0x + m1x) / 2, Math.max(m0y, m1y) + L * .006 + open, m1x, m1y); g.stroke();
      if (lod === 2) { g.strokeStyle = "rgba(190,210,222,.1)"; g.lineWidth = Math.max(.3, L * .004); g.beginPath(); g.moveTo(m0x, m0y + L * .008); g.quadraticCurveTo((m0x + m1x) / 2, Math.max(m0y, m1y) + L * .015 + open, m1x, m1y + L * .005); g.stroke(); }
    }
    if (S.angler) {   // 아귀: 위로 벌린 큰 입, 안쪽으로 휜 바늘 이빨
      var ax = px[0], ay = py[0], op = .5 + .5 * Math.sin(beat * .22 + f.seed);
      var ux = ax - L * .005, uy = ay - L * .045, cx = ax - L * .19, cy = ay + L * .05, lx = ax + L * .035, ly = ay + L * .13 + op * L * .045;
      g.beginPath(); g.moveTo(ux, uy); g.quadraticCurveTo(ax - L * .1, ay - L * .02, cx, cy); g.quadraticCurveTo(ax - L * .08, ay + L * .12, lx, ly); g.quadraticCurveTo(ax + L * .03, ay + L * .04, ux, uy); g.closePath();
      gr = g.createRadialGradient(ax - L * .07, ay + L * .05, 0, ax - L * .07, ay + L * .05, L * .17); gr.addColorStop(0, "#2a0c0a"); gr.addColorStop(1, "#050202");
      g.fillStyle = gr; g.fill();
      g.strokeStyle = "rgba(120,100,88,.22)"; g.lineWidth = Math.max(.4, L * .008); g.beginPath(); g.moveTo(cx, cy); g.quadraticCurveTo(ax - L * .08, ay + L * .12, lx, ly); g.stroke();
      for (k = 0; k < 7; k++) { u = k / 7; var tx3 = ux + (cx - ux) * u, ty3 = uy + (cy - uy) * u + L * .004, tln = L * (.075 - u * .05) * (.8 + .4 * Math.abs(Math.sin(f.seed * 7 + k * 3))); fang(g, tx3, ty3, tx3 - tln * .18, ty3 + tln, Math.max(.3, L * .0045)); }
      for (k = 0; k < 6; k++) { u = k / 6; var tx4 = lx + (cx - lx) * u, ty4 = ly + (cy - ly) * u - L * .004, tln2 = L * (.1 - u * .065) * (.8 + .4 * Math.abs(Math.sin(f.seed * 5 + k * 2))); fang(g, tx4, ty4, tx4 - tln2 * .25 + L * .01, ty4 - tln2, Math.max(.3, L * .005)); }
    }

    // 8) 눈 — 흰자 없이 어두운 홍채와 동공, 심해어 특유의 반사층과 작은 하이라이트
    q = sp(S.eye.s); var er = Math.max(.7, S.eye.r * L), ex = q.x + q.nx * S.eye.y * L, ey = q.y + q.ny * S.eye.y * L;
    if (S.eye.tube) {   // 위를 향한 관 모양 눈
      g.fillStyle = "#05080b"; g.beginPath(); g.ellipse(ex, ey, er * .8, er * 1.25, 0, 0, TAU); g.fill();
      if (lod) {
        g.strokeStyle = "rgba(170,190,200,.22)"; g.lineWidth = Math.max(.4, er * .12); g.stroke();
        g.fillStyle = "rgba(140,200,205,.2)"; g.beginPath(); g.ellipse(ex, ey - er * .78, er * .55, er * .3, 0, 0, TAU); g.fill();
        g.fillStyle = "rgba(255,255,255,.7)"; g.beginPath(); g.ellipse(ex - er * .2, ey - er * .85, er * .16, er * .09, -.4, 0, TAU); g.fill();
      }
    } else {
      if (lod) {
        gr = g.createRadialGradient(ex, ey, er * .7, ex, ey, er * 1.8); gr.addColorStop(0, "rgba(0,0,0,.42)"); gr.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = gr; g.beginPath(); g.arc(ex, ey, er * 1.8, 0, TAU); g.fill();
        gr = g.createRadialGradient(ex - er * .25, ey - er * .25, er * .1, ex, ey, er); gr.addColorStop(0, S.eye.iris || "rgba(130,140,130,.5)"); gr.addColorStop(.65, "rgba(22,26,26,1)"); gr.addColorStop(1, "rgba(6,8,10,1)");
        g.fillStyle = gr;
      } else g.fillStyle = "#06090c";
      g.beginPath(); g.arc(ex, ey, er, 0, TAU); g.fill();
      if (lod) {
        g.fillStyle = "#020304"; g.beginPath(); g.arc(ex + er * .05, ey + er * .02, er * .56, 0, TAU); g.fill();
        g.globalCompositeOperation = "lighter"; glow(g, ex + er * .12, ey + er * .14, er * .9, "110,210,200", .25); g.globalCompositeOperation = "source-over";
        g.fillStyle = "rgba(255,255,255,.8)"; g.beginPath(); g.ellipse(ex - er * .32, ey - er * .34, er * .2, er * .12, -.6, 0, TAU); g.fill();
      } else { g.fillStyle = "rgba(170,230,235,.55)"; g.beginPath(); g.arc(ex - er * .25, ey - er * .25, er * .3, 0, TAU); g.fill(); }
    }

    // 9) 송곳니 · 가슴지느러미
    if (S.fangs && lod) {
      var sx = px[0], sy = py[0];
      fang(g, sx - L * .012, sy + L * .03, sx - L * .02, sy - L * .07, Math.max(.4, L * .0055));
      fang(g, sx - L * .035, sy + L * .036, sx - L * .045, sy - L * .045, Math.max(.35, L * .0045));
      fang(g, sx - L * .022, sy - L * .01, sx - L * .03, sy + L * .045, Math.max(.3, L * .004));
      for (k = 0; k < 4; k++) fang(g, sx - L * (.05 + k * .016), sy + L * .032, sx - L * (.053 + k * .016), sy + L * .014, Math.max(.25, L * .0025));
    }
    if (lod && S.pec) {
      q = sp(S.pec.s); var pbx = q.x - q.nx * q.b * .15, pby = q.y - q.ny * q.b * .15, fl = Math.sin(beat * 1.3 + f.seed), pl = S.pec.len * L;
      g.save(); g.translate(pbx, pby); g.rotate(Math.atan2(-q.nx, q.ny) - .35 + fl * .22); g.scale(1, .5 + .5 * Math.abs(Math.cos(beat * .65 + f.seed)));
      var pp = new Path2D(); pp.moveTo(0, -pl * .07); pp.quadraticCurveTo(pl * .55, -pl * .2, pl, -pl * .02); pp.quadraticCurveTo(pl * .7, pl * .16, 0, pl * .07); pp.closePath();
      gr = g.createLinearGradient(0, 0, pl, 0); gr.addColorStop(0, rgba(finRGB, Math.min(.8, fA * 1.5))); gr.addColorStop(1, rgba(finRGB, fA * .22));
      g.fillStyle = gr; g.fill(pp);
      if (lod === 2) { g.strokeStyle = rgba(finRGB, fA * .8); g.lineWidth = Math.max(.25, L * .0025); g.beginPath(); for (j = 0; j <= 5; j++) { var vv = j / 5 - .5; g.moveTo(0, vv * pl * .12); g.lineTo(pl * (.92 - Math.abs(vv) * .4), -pl * .02 + vv * pl * .26); } g.stroke(); }
      g.restore();
    }

    // 10) 발광기 — 색소 컵(어두운 테) + 반사판 + 발광 중심
    if (S.photo) {
      var pr = Math.max(.5, S.pr * L), ppx = [], ppy = [];
      for (k = 0; k < S.photo.length; k++) { var row = S.photo[k]; for (j = 0; j < row.n; j++) { q = sp(row.a + (row.b - row.a) * (row.n > 1 ? j / (row.n - 1) : 0)); ppx.push(q.x - q.nx * q.b * row.at); ppy.push(q.y - q.ny * q.b * row.at); } }
      if (lod) {
        g.fillStyle = "rgba(0,0,0,.42)"; g.beginPath(); for (j = 0; j < ppx.length; j++) { g.moveTo(ppx[j] + pr * 1.45, ppy[j]); g.arc(ppx[j], ppy[j], pr * 1.45, 0, TAU); } g.fill();
        if (lod === 2) { g.strokeStyle = "rgba(190,210,222,.1)"; g.lineWidth = Math.max(.25, pr * .3); g.stroke(); }
      }
      g.globalCompositeOperation = "lighter";
      for (j = 0; j < ppx.length; j++) glow(g, ppx[j], ppy[j], Math.max(2, pr * 5), S.glow, .3 * pul * (.6 + .4 * Math.sin(j * 1.7 + f.seed)));
      g.fillStyle = rgba(S.glow, .8); g.beginPath(); for (j = 0; j < ppx.length; j++) { g.moveTo(ppx[j] + pr * .55, ppy[j]); g.arc(ppx[j], ppy[j], pr * .55, 0, TAU); } g.fill();
      g.globalCompositeOperation = "source-over";
    }
    if (S.post) {   // 눈 뒤 발광기
      q = sp(S.post.s); var pox = q.x, poy = q.y + q.b * .05;
      g.globalCompositeOperation = "lighter"; glow(g, pox, poy, Math.max(3, L * .05), S.post.rgb, .55 * pul); glow(g, pox, poy, Math.max(1, L * .012), S.post.rgb, .95); g.globalCompositeOperation = "source-over";
    }

    // 11) 턱수염 · 등지느러미 실 · 아귀 낚싯대
    if (S.barbel && lod) {
      q = sp(.03); var b0x = q.x - q.nx * q.b * .9, b0y = q.y - q.ny * q.b * .9, bl = S.barbel.len * L, bsw = Math.sin(beat * .35 + f.seed) * bl * .12, b1x = b0x - bl * .3 + bsw, b1y = b0y + bl;
      g.strokeStyle = "rgba(120,140,155,.42)"; g.lineWidth = Math.max(.35, L * .0035);
      g.beginPath(); g.moveTo(b0x, b0y); g.bezierCurveTo(b0x + bl * .05, b0y + bl * .4, b1x + bl * .15, b1y - bl * .35, b1x, b1y); g.stroke();
      if (S.barbel.rgb) { g.globalCompositeOperation = "lighter"; glow(g, b1x, b1y, Math.max(3, L * .07), S.barbel.rgb, .7 * pul); glow(g, b1x, b1y, Math.max(1, L * .014), S.barbel.rgb, 1); g.globalCompositeOperation = "source-over"; }
    }
    if (S.filament && lod) {
      q = sp(.125); var f0x = q.x + q.nx * q.t, f0y = q.y + q.ny * q.t, flen = L * .3, fsw = Math.sin(beat * .3 + f.seed) * flen * .08, f1x = f0x - flen * .75, f1y = f0y - flen * .45 + fsw;
      g.strokeStyle = "rgba(120,150,170,.35)"; g.lineWidth = Math.max(.3, L * .003);
      g.beginPath(); g.moveTo(f0x, f0y); g.bezierCurveTo(f0x - flen * .1, f0y - flen * .5, f1x + flen * .2, f1y - flen * .1, f1x, f1y); g.stroke();
      g.globalCompositeOperation = "lighter"; glow(g, f1x, f1y, Math.max(2, L * .03), "120,200,255", .6 * pul); g.globalCompositeOperation = "source-over";
    }
    if (S.angler) {
      q = sp(.12); var i0x = q.x + q.nx * q.t * .95, i0y = q.y + q.ny * q.t * .95;
      gr = g.createLinearGradient(i0x, i0y, esx, esy); gr.addColorStop(0, "rgba(45,34,29,1)"); gr.addColorStop(1, "rgba(90,110,100,.6)");
      g.strokeStyle = gr; g.lineWidth = Math.max(.6, L * .012); g.lineCap = "round";
      g.beginPath(); g.moveTo(i0x, i0y); g.quadraticCurveTo(i0x + L * .08, i0y - L * .42, esx, esy + L * .02); g.stroke();
      var er2 = L * .032;
      gr = g.createRadialGradient(esx - er2 * .3, esy - er2 * .3, 0, esx, esy, er2); gr.addColorStop(0, "rgba(215,255,240,.9)"); gr.addColorStop(1, "rgba(70,140,125,.35)");
      g.fillStyle = gr; g.beginPath(); g.arc(esx, esy, er2, 0, TAU); g.fill();
      g.globalCompositeOperation = "lighter"; glow(g, esx, esy, L * .65 * epl, S.glow, .3); glow(g, esx, esy, L * .14, "200,255,235", .85); g.globalCompositeOperation = "source-over";
    }
    g.restore();
  };


  /* ---------------- 해파리 ---------------- */
  var JELLY_COLORS = ["110,180,240", "130,225,235", "150,140,240", "110,220,205"];
  var makeJelly = function (z, x, y, comb) {
    return { kind: "jelly", comb: !!comb, z: z, scale: [.55, 1, 1.3][z], x: x, y: y, r: comb ? rnd(10, 18) : rnd(14, 34), c: pick(JELLY_COLORS), ph: rnd(0, TAU), vx: rnd(-5, 5), tent: 10 + ((Math.random() * 6) | 0) };
  };
  // 빗해파리: 투명한 타원 몸에 무지갯빛 섬모 줄
  var drawComb = function (g, j, t) {
    var R = j.r * j.scale, k, s;
    g.save(); g.translate(j.x, j.y); g.rotate(Math.sin(t * .3 + j.ph) * .25); g.globalCompositeOperation = "lighter";
    var bg = g.createRadialGradient(0, -R * .2, R * .1, 0, 0, R * 1.2);
    bg.addColorStop(0, "rgba(200,230,255,.22)"); bg.addColorStop(1, "rgba(120,170,255,.03)");
    g.fillStyle = bg; g.beginPath(); g.ellipse(0, 0, R * .7, R * 1.1, 0, 0, TAU); g.fill();
    g.strokeStyle = "rgba(170,210,255,.35)"; g.lineWidth = .8; g.stroke();
    for (k = 0; k < 8; k++) {
      var ang = -Math.PI / 2 + (k - 3.5) * .38;
      for (s = 0; s < 9; s++) {
        var u = s / 8 - .5, px = Math.sin(ang + Math.PI / 2) * R * .66 * Math.cos(u * Math.PI) * (k < 4 ? -1 : 1) * (Math.abs(k - 3.5) / 3.5), py = u * R * 2;
        g.fillStyle = "hsla(" + ((t * 120 + s * 40 + k * 30) % 360) + ",80%,68%,.42)";
        g.fillRect(px - 1.2, py, 2.4, 1.4);
      }
    }
    g.restore();
  };
  var drawJelly = function (g, j, t) {
    if (j.comb) { drawComb(g, j, t); return; }
    var R = j.r * j.scale, p = .5 + .5 * Math.sin(j.ph), bw = R * (1.08 - .16 * p), bh = R * (.7 + .14 * p), k, s;
    g.save(); g.translate(j.x, j.y); g.globalCompositeOperation = "lighter";
    g.strokeStyle = "rgba(" + j.c + ",.32)"; g.lineWidth = Math.max(.5, .8 * j.scale);
    for (k = 0; k < j.tent; k++) {   // 촉수
      var x0 = -bw * .9 + k * (1.8 * bw / (j.tent - 1)), len = R * (2.2 + (k % 3) * .5);
      g.beginPath(); g.moveTo(x0, 0);
      for (s = 1; s <= 12; s++) g.lineTo(x0 + Math.sin(t * 1.6 + s * .55 + k) * R * .2 * s / 12, s / 12 * len);
      g.stroke();
    }
    g.lineWidth = Math.max(1.5, 3.2 * j.scale); g.strokeStyle = "rgba(" + j.c + ",.2)";
    for (k = 0; k < 4; k++) {   // 구완
      var ox = (k - 1.5) * bw * .22;
      g.beginPath(); g.moveTo(ox, 0);
      for (s = 1; s <= 10; s++) g.lineTo(ox + Math.sin(t * 1.2 + s * .7 + k * 1.3) * R * .14, s / 10 * R * 1.7);
      g.stroke();
    }
    var bg = g.createRadialGradient(0, -bh * .55, R * .05, 0, -bh * .3, bw);
    bg.addColorStop(0, "rgba(255,255,255,.5)"); bg.addColorStop(.45, "rgba(" + j.c + ",.32)"); bg.addColorStop(1, "rgba(" + j.c + ",.06)");
    g.fillStyle = bg; g.beginPath(); g.moveTo(-bw, 0); g.bezierCurveTo(-bw, -bh * 1.35, bw, -bh * 1.35, bw, 0);
    for (k = 0; k < 8; k++) g.quadraticCurveTo(bw - (k + .5) * bw / 4, bh * .16, bw - (k + 1) * bw / 4, 0);
    g.closePath(); g.fill();
    g.strokeStyle = "rgba(" + j.c + ",.55)"; g.lineWidth = Math.max(.5, .8 * j.scale); g.stroke();
    for (k = 0; k < 4; k++) softDot(g, (k - 1.5) * bw * .28, -bh * .35, R * .18, j.c, .35);
    g.restore();
  };

  /* ---------------- 새우 ---------------- */
  var SHRIMP = {
    crimson: { body: "rgba(112,22,28,.85)", seg: "rgba(50,6,8,.7)", leg: "rgba(120,30,34,.7)" },
    deepred: { body: "rgba(92,16,30,.85)", seg: "rgba(190,110,130,.35)", leg: "rgba(100,24,38,.7)", stripe: 1 },
    ghost: { body: "rgba(190,220,240,.16)", seg: "rgba(120,225,235,.7)", leg: "rgba(190,220,240,.25)", dots: 1 }
  };
  var makeShrimp = function (x, y) {
    return { kind: "shrimp", x: x, y: y, gy: 0, vyh: 0, len: rnd(16, 26), face: pick([-1, 1]), vx: 0, state: "idle", timer: rnd(1, 4), ph: rnd(0, TAU), col: SHRIMP[pick(["crimson", "crimson", "deepred", "ghost"])], gulp: 0 };
  };
  var drawShrimp = function (g, s, t) {
    var L = s.len, C = s.col, k;
    g.save(); g.translate(s.x, s.y - L * .18 + s.gy); g.scale(s.face, 1);
    g.strokeStyle = C.leg; g.lineWidth = Math.max(.5, L * .025); g.lineCap = "round";
    for (k = 0; k < 5; k++) {   // 다리
      var lx = L * (.28 - k * .07), sw = Math.sin(t * (s.vx ? 14 : 3) + k * 1.3) * L * .05;
      g.beginPath(); g.moveTo(lx, L * .05); g.lineTo(lx + sw, L * .2); g.stroke();
    }
    for (k = 0; k < 4; k++) { var px = -L * (.06 + k * .09); g.beginPath(); g.moveTo(px, L * .1); g.lineTo(px + Math.sin(t * 10 + k) * L * .03, L * .18); g.stroke(); }
    g.lineWidth = Math.max(.4, L * .014);   // 더듬이
    [[-.25, 1.6], [-.55, 1.25]].forEach(function (a, i) {
      var ang = a[0] + Math.sin(t * 1.3 + i + s.ph) * .12, x = L * .4, y = -L * .06;
      g.beginPath(); g.moveTo(x, y);
      for (var q = 1; q <= 10; q++) { ang += .07; x += Math.cos(ang) * L * a[1] / 10; y += Math.sin(ang) * L * a[1] / 10; g.lineTo(x, y); }
      g.stroke();
    });
    g.fillStyle = C.body;   // 꼬리 부채
    g.beginPath(); g.moveTo(-L * .44, L * .06); g.lineTo(-L * .62, -L * .04); g.lineTo(-L * .6, L * .14); g.lineTo(-L * .52, L * .2); g.closePath(); g.fill();
    for (k = 5; k >= 0; k--) {   // 배마디
      var cx = -L * (.04 + k * .075), cy = L * (.02 + k * k * .006), rr = L * (.12 - k * .01);
      g.fillStyle = C.body; g.beginPath(); g.ellipse(cx, cy, rr * .75, rr, -.2 - k * .08, 0, TAU); g.fill();
      g.strokeStyle = C.seg; g.lineWidth = Math.max(.4, L * .02); g.beginPath(); g.ellipse(cx, cy, rr * .75, rr, -.2 - k * .08, -1.2, 1.2); g.stroke();
    }
    g.fillStyle = C.body; g.beginPath(); g.ellipse(L * .18, -L * .01, L * .24, L * .12, -.08, 0, TAU); g.fill();   // 머리가슴
    if (C.stripe) { g.fillStyle = C.seg; g.fillRect(-L * .45, -L * .1, L * .85, L * .03); }
    if (C.dots) { g.fillStyle = C.seg; for (k = 0; k < 4; k++) { g.beginPath(); g.arc(-L * .3 + k * L * .18, L * .02, L * .025, 0, TAU); g.fill(); } }
    g.strokeStyle = C.seg; g.lineWidth = Math.max(.5, L * .025); g.beginPath(); g.moveTo(L * .36, -L * .05); g.lineTo(L * .56, -L * .11); g.stroke();   // 이마뿔
    g.fillStyle = "#07090b"; g.beginPath(); g.arc(L * .34, -L * .07, Math.max(.7, L * .028), 0, TAU); g.fill();
    g.restore();
  };

  /* ---------------- 고래(먼 배경 실루엣) ---------------- */
  var drawWhale = function (g, m, t) {
    var S = m.span, f = Math.sin(t * .8 + m.ph) * S * .05;
    g.save(); g.translate(m.x, m.y); g.scale(m.dir, 1); g.fillStyle = "rgba(10,26,40,.55)";
    g.beginPath(); g.moveTo(S * .5, -S * .02);
    g.bezierCurveTo(S * .5, -S * .12, S * .2, -S * .13, -S * .1, -S * .08);
    g.bezierCurveTo(-S * .3, -S * .05, -S * .4, -S * .02, -S * .44, f * .3);
    g.lineTo(-S * .56, -S * .08 + f); g.lineTo(-S * .52, f * .4); g.lineTo(-S * .56, S * .08 + f); g.lineTo(-S * .44, S * .02 + f * .3);
    g.bezierCurveTo(-S * .3, S * .06, S * .1, S * .1, S * .42, S * .06);
    g.quadraticCurveTo(S * .52, S * .04, S * .5, -S * .02); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(S * .18, S * .07); g.quadraticCurveTo(S * .1, S * .2 + f, S * .02, S * .18 + f); g.quadraticCurveTo(S * .1, S * .1, S * .1, S * .07); g.fill();
    g.restore();
  };

  /* ======================================================
     심해 수조 (화면 전체 배경)
     ====================================================== */
  var tank = document.getElementById("tank");
  if (tank) (function () {
    var g = tank.getContext("2d"), DPR = Math.min(window.devicePixelRatio || 1, 1.5);
    var W = 0, H = 0, floorY = 0, bgC = document.createElement("canvas"), floorC = document.createElement("canvas");
    var FAR = .5, farC = document.createElement("canvas"), farG = farC.getContext("2d");
    var fish = [], jellies = [], shrimps = [], schools = [], whips = [], vents = [];
    var pellets = [], bubbles = [], snow = [], sparks = [], smoke = [], surf = [], whale = null, nextWhale = 10, lastT = 0, eaten = 0;
    var mouse = { x: null, y: null }, running = false, keepAlive = 0;

    var build = function () {
      bgC.width = tank.width; bgC.height = tank.height;
      var b = bgC.getContext("2d"); b.setTransform(DPR, 0, 0, DPR, 0, 0);
      var gr = b.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, "#06192a"); gr.addColorStop(.35, "#030f1b"); gr.addColorStop(1, "#01050a");
      b.fillStyle = gr; b.fillRect(0, 0, W, H);
      softDot(b, W * .5, -H * .2, H * .8, "40,90,130", .18);   // 아주 먼 위쪽의 희미한 빛
      b.save(); b.globalCompositeOperation = "lighter";   // 수면에서 내려오는 희미한 빛줄기
      for (var r = 0; r < 5; r++) {
        var rx = W * (.18 + r * .16) + rnd(-40, 40), rw = rnd(50, 130), lean = rnd(.12, .3) * H;
        var rg2 = b.createLinearGradient(0, 0, 0, H * .75);
        rg2.addColorStop(0, "rgba(90,150,185," + rnd(.035, .06).toFixed(3) + ")"); rg2.addColorStop(1, "rgba(90,150,185,0)");
        b.fillStyle = rg2; b.beginPath(); b.moveTo(rx, 0); b.lineTo(rx + rw, 0); b.lineTo(rx + rw * 1.9 + lean, H * .75); b.lineTo(rx + lean, H * .75); b.closePath(); b.fill();
      }
      b.restore();
      var vg = b.createRadialGradient(W / 2, H * .45, Math.min(W, H) * .25, W / 2, H * .5, Math.max(W, H) * .75);
      vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,.6)");
      b.fillStyle = vg; b.fillRect(0, 0, W, H);
      // 바닥: 어두운 침전물 · 바위 · 열수구 · 관벌레 · 유리해면
      var fh = H - floorY + 40, i, q;
      floorC.width = Math.round(W * DPR); floorC.height = Math.round(fh * DPR);
      var f = floorC.getContext("2d"); f.setTransform(DPR, 0, 0, DPR, 0, 0);
      var dune = function (x) { return 34 + Math.sin(x * .008) * 8 + Math.sin(x * .025 + 1) * 3; };
      var sg = f.createLinearGradient(0, 20, 0, fh);
      sg.addColorStop(0, "#1c232b"); sg.addColorStop(1, "#080b0e");
      f.fillStyle = sg; f.beginPath(); f.moveTo(0, fh);
      for (var x = 0; x <= W; x += 8) f.lineTo(x, dune(x));
      f.lineTo(W, fh); f.closePath(); f.fill();
      for (i = 0; i < W / 3; i++) {
        var px = Math.random() * W, py = dune(px) + 4 + Math.random() * (fh - 40), pr = rnd(.6, 2.6);
        f.fillStyle = pick(["#2a313a", "#1a1f26", "#39414b", "#12161b"]);
        f.beginPath(); f.ellipse(px, py, pr * 1.3, pr, Math.random() * 3, 0, TAU); f.fill();
      }
      var rock = function (rx, rw, rh) {
        var ry = dune(rx) + 10, rg = f.createLinearGradient(rx, ry - rh, rx, ry + 10);
        rg.addColorStop(0, "#2b333c"); rg.addColorStop(1, "#0b0e12");
        f.fillStyle = rg; f.beginPath(); f.moveTo(rx - rw / 2, ry + 8);
        f.bezierCurveTo(rx - rw * .5, ry - rh * .8, rx - rw * .1, ry - rh * 1.1, rx + rw * .15, ry - rh); f.bezierCurveTo(rx + rw * .45, ry - rh * .9, rx + rw * .55, ry - rh * .2, rx + rw / 2, ry + 8);
        f.closePath(); f.fill();
        f.strokeStyle = "rgba(120,170,210,.12)"; f.lineWidth = 1; f.stroke();
      };
      var rocks = Math.max(2, Math.round(W / 420));
      for (i = 0; i < rocks; i++) rock((i + .5) * W / rocks + rnd(-80, 80), rnd(50, 110), rnd(25, 60));
      vents = [];
      var ventXs = W > 900 ? [W * .13, W * .88] : [W * .82];
      ventXs.forEach(function (vx) {   // 열수구 굴뚝
        var vy = dune(vx) + 12, vh = rnd(70, 110), vw = rnd(26, 36);
        var cg = f.createLinearGradient(vx - vw, 0, vx + vw, 0);
        cg.addColorStop(0, "#0d1014"); cg.addColorStop(.5, "#2a2f35"); cg.addColorStop(1, "#0b0d10");
        f.fillStyle = cg; f.beginPath(); f.moveTo(vx - vw, vy);
        f.bezierCurveTo(vx - vw * .7, vy - vh * .4, vx - vw * .45, vy - vh * .8, vx - vw * .25, vy - vh);
        f.lineTo(vx + vw * .25, vy - vh); f.bezierCurveTo(vx + vw * .45, vy - vh * .8, vx + vw * .7, vy - vh * .4, vx + vw, vy); f.closePath(); f.fill();
        softDot(f, vx, vy - vh, vw * .5, "255,120,60", .25);
        vents.push({ x: vx, y: floorY - 40 + vy - vh });
        for (q = 0; q < 14; q++) {   // 관벌레
          var tx = vx + rnd(-vw * 2.4, vw * 2.4); if (Math.abs(tx - vx) < vw) continue;
          var ty = dune(tx) + 14, th = rnd(14, 34), sw = rnd(-4, 4);
          f.strokeStyle = "rgba(150,146,134,.5)"; f.lineWidth = 2; f.lineCap = "round"; f.beginPath(); f.moveTo(tx, ty); f.quadraticCurveTo(tx + sw, ty - th * .5, tx + sw * .6, ty - th); f.stroke();
          f.fillStyle = "rgba(120,30,38,.7)"; f.beginPath(); f.ellipse(tx + sw * .6, ty - th - 1.5, 2.4, 3, 0, 0, TAU); f.fill();
        }
      });
      for (i = 0; i < Math.max(2, Math.round(W / 500)); i++) {   // 유리해면
        var sx = rnd(.05, .95) * W, sy = dune(sx) + 12, sh = rnd(26, 50), swd = sh * .32;
        f.strokeStyle = "rgba(200,225,240,.35)"; f.fillStyle = "rgba(170,205,225,.12)"; f.lineWidth = 1;
        f.beginPath(); f.moveTo(sx - swd * .4, sy); f.quadraticCurveTo(sx - swd * 1.1, sy - sh * .6, sx - swd * .7, sy - sh); f.lineTo(sx + swd * .7, sy - sh); f.quadraticCurveTo(sx + swd * 1.1, sy - sh * .6, sx + swd * .4, sy); f.closePath(); f.fill(); f.stroke();
        for (q = 1; q < 5; q++) { f.beginPath(); f.moveTo(sx - swd * (.5 + q * .05), sy - sh * q / 5); f.lineTo(sx + swd * (.5 + q * .05), sy - sh * q / 5); f.stroke(); }
      }
      f.globalCompositeOperation = "source-atop"; f.fillStyle = "rgba(2,10,20,.3)"; f.fillRect(0, 0, W, fh);
    };

    var populate = function () {
      var area = clamp(W * H / (1440 * 900), .35, 1.4), n = function (k) { return Math.max(1, Math.round(k * area)); };
      var top = 60, bot = floorY - 30, Y = function () { return rnd(top, bot); }, X = function () { return rnd(0, W); }, k;
      fish = []; schools = [];
      var add = function (type, cnt, zs) { for (var i = 0; i < n(cnt); i++) fish.push(makeFish(type, pick(zs), X(), Y())); };
      add("grenadier", 2, [0]); add("lantern", 5, [0]); add("hatchet", 2, [0]); add("viper", 1, [0]);
      add("hatchet", 2, [1, 2]); add("viper", 2, [1, 2]); add("dragon", 2, [1, 2]); add("grenadier", 1, [1]);
      fish.push(makeFish("angler", 1, X(), rnd(bot * .6, bot)));
      if (W > 700) fish.push(makeFish("angler", 2, X(), rnd(bot * .5, bot)));
      for (var s = 0; s < n(2); s++) {   // 랜턴피시 무리
        var c = { x: X(), y: rnd(top, bot * .8), vx: 0, vy: 0, tx: X(), ty: Y(), retarget: 0, speed: rnd(32, 44) }, z = s % 2 ? 1 : 2;
        schools.push(c);
        for (var m = 0; m < n(11); m++) { var tt = makeFish("lantern", z, c.x + rnd(-40, 40), c.y + rnd(-20, 20)); tt.school = c; tt.ox = rnd(-50, 50); tt.oy = rnd(-26, 26); fish.push(tt); }
      }
      jellies = [];
      for (k = 0; k < n(3); k++) jellies.push(makeJelly(pick([0, 1, 1, 2]), X(), Y()));
      for (k = 0; k < n(2); k++) jellies.push(makeJelly(pick([0, 1, 2]), X(), Y(), true));
      shrimps = []; for (k = 0; k < n(5); k++) shrimps.push(makeShrimp(X(), floorY + rnd(14, 26)));
      whips = []; for (k = 0; k < Math.round(W / 130); k++) whips.push({ x: rnd(0, W), h: rnd(40, 130), ph: rnd(0, TAU), c: pick(["120,225,235", "140,150,240", "110,220,205"]) });
      snow = []; for (k = 0; k < W / 10; k++) snow.push({ x: X(), y: rnd(0, H), r: rnd(.4, 1.4), vy: rnd(4, 12), ph: rnd(0, TAU), a: rnd(.15, .45) });
    };

    var resize = function () {
      var nw = window.innerWidth, nh = window.innerHeight;
      if (!nw || !nh) return;   // 숨겨진 탭 등 크기 0일 때 drawImage 예외 방지
      if (nw === W && Math.abs(nh - H) < 140 && fish.length) return;
      W = nw; H = nh; floorY = H - clamp(H * .1, 54, 110);
      tank.width = Math.round(W * DPR); tank.height = Math.round(H * DPR);
      farC.width = Math.max(1, Math.round(W * DPR * FAR)); farC.height = Math.max(1, Math.round(H * DPR * FAR));
      build(); populate();
      frame(performance.now());
    };

    var nearest = function (x, y, maxD, onlyFloor) {
      var best = null, bd = maxD * maxD;
      for (var i = 0; i < pellets.length; i++) {
        var p = pellets[i]; if (onlyFloor && !p.floor) continue;
        var d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
        if (d < bd) { bd = d; best = p; }
      }
      return best;
    };
    var eat = function (p, who) {
      var i = pellets.indexOf(p); if (i < 0) return;
      pellets.splice(i, 1); eaten++; who.gulp = .25;
      if (who.base) who.len = Math.min(who.base * 1.2, who.len + who.base * .012);
      sparks.push({ x: p.x, y: p.y, t: lastT, c: "255,200,120", r: 18 });
      updateBadge();
    };

    var steer = function (f, dt, t) {
      var sc = f.scale, top = f.z === 0 ? 70 : 50, bot = floorY - (f.z === 0 ? 70 : 24) - f.len * sc * .3;
      var food = f.z > 0 && pellets.length ? nearest(f.x, f.y, 700) : null, tx, ty, spd = f.speed * (f.z === 0 ? .7 : 1);
      if (f.flee > 0) { f.flee -= dt; tx = f.fx; ty = f.fy; spd *= 2.6; }
      else if (food) { tx = food.x; ty = food.y; spd *= 1.9; }
      else if (f.school) { tx = f.school.x + f.ox + Math.sin(t * .8 + f.seed) * 10; ty = f.school.y + f.oy + Math.cos(t * .6 + f.seed) * 6; spd = f.school.speed * 1.25; }
      else {
        f.retarget -= dt;
        if (f.retarget <= 0 || Math.abs(f.tx - f.x) + Math.abs(f.ty - f.y) < 30) { f.tx = rnd(-80, W + 80); f.ty = rnd(top, bot); f.retarget = rnd(4, 10); }
        tx = f.tx; ty = f.ty;
      }
      var dx = tx - f.x, dy = ty - f.y, d = Math.hypot(dx, dy) || 1, k = Math.min(1, dt * (food || f.flee > 0 ? 2.6 : 1.1));
      if (f.school && !food && f.flee <= 0) spd *= clamp(d / 60, .4, 1.6);
      f.vx += (dx / d * spd - f.vx) * k; f.vy += (dy / d * spd * .6 - f.vy) * k;
      f.x += f.vx * dt; f.y += f.vy * dt;
      f.y = clamp(f.y, top, bot);
      if (f.x < -160) f.x = W + 150; else if (f.x > W + 160) f.x = -150;
      if (Math.abs(f.vx) > 3) f.face += ((f.vx >= 0 ? 1 : -1) - f.face) * Math.min(1, dt * 3.2);
      f.pitch = clamp(Math.atan2(f.vy, Math.abs(f.vx) + 8) * .7, -.45, .45);
      var spd2 = Math.hypot(f.vx, f.vy);
      f.phase += dt * (5 + spd2 / (f.len * sc) * 6);
      f.amp += (clamp(.3 + spd2 / (f.speed * 2.4), .3, .72) - f.amp) * Math.min(1, dt * 2);   // 빠를수록 꼬리짓이 큼
      f.bend += (clamp((f.pitch - f.pp) / (dt || .016) * .35, -.3, .3) - f.bend) * Math.min(1, dt * 5);   // 방향을 틀 때 몸이 휨
      f.pp = f.pitch;
      if (f.gulp > 0) f.gulp -= dt;
      if (food) {
        var mx = f.x + (f.face >= 0 ? 1 : -1) * f.len * sc * .5;
        if (Math.hypot(food.x - mx, food.y - f.y) < 6 + f.len * sc * .18) eat(food, f);
      }
    };
    var moveSchool = function (c, dt) {
      c.retarget -= dt;
      if (c.retarget <= 0 || Math.abs(c.tx - c.x) + Math.abs(c.ty - c.y) < 40) { c.tx = rnd(40, W - 40); c.ty = rnd(70, floorY - 80); c.retarget = rnd(5, 11); }
      var dx = c.tx - c.x, dy = c.ty - c.y, d = Math.hypot(dx, dy) || 1, k = Math.min(1, dt * .8);
      c.vx += (dx / d * c.speed - c.vx) * k; c.vy += (dy / d * c.speed * .5 - c.vy) * k;
      c.x += c.vx * dt; c.y += c.vy * dt;
    };
    var moveJelly = function (j, dt) {
      j.ph += dt * (j.comb ? .9 : 1.7);
      var thrust = Math.max(0, Math.sin(j.ph)); thrust *= thrust;
      j.y += (j.comb ? -4 + Math.sin(j.ph) * 6 : 7 - (16 + j.r * .5) * thrust) * dt * j.scale; j.x += (j.vx + Math.sin(j.ph * .2) * 3) * dt;
      if (j.y < -j.r * 4) { j.y = floorY + j.r; j.x = rnd(0, W); }
      if (j.y > floorY - j.r) j.y = floorY - j.r;
      if (j.x < -80) j.x = W + 60; else if (j.x > W + 80) j.x = -60;
    };
    var moveShrimp = function (s, dt) {
      var food = pellets.length ? nearest(s.x, s.y, 280, true) : null;
      if (food) {
        s.state = "walk"; s.face = food.x > s.x ? 1 : -1; s.vx = s.face * 24;
        if (Math.abs(food.x - s.x) < s.len * .5) { eat(food, s); s.vx = 0; s.state = "idle"; s.timer = 1.2; }
      } else {
        s.timer -= dt;
        if (s.timer <= 0) {
          if (s.state === "idle") { s.state = "walk"; s.face = Math.random() < .5 ? -1 : 1; s.vx = s.face * rnd(8, 16); s.timer = rnd(1.5, 4); }
          else { s.state = "idle"; s.vx = 0; s.timer = rnd(1, 4); if (Math.random() < .25) s.vyh = -rnd(50, 80); }
        }
      }
      s.x += s.vx * dt; if (s.x < 10 || s.x > W - 10) { s.face *= -1; s.vx = -s.vx; s.x = clamp(s.x, 10, W - 10); }
      if (s.vyh || s.gy < 0) { s.vyh += 160 * dt; s.gy += s.vyh * dt; if (s.gy >= 0) { s.gy = 0; s.vyh = 0; } }
    };

    // 바다채찍(산호): 가는 줄기 끝에서 천천히 빛남
    var drawWhip = function (p, t) {
      var sw = Math.sin(t * .6 + p.ph) * p.h * .08, bx = p.x, by = floorY + 30, tx = p.x + sw, ty = by - p.h;
      g.strokeStyle = "rgba(110,150,180,.28)"; g.lineWidth = 1.4; g.lineCap = "round";
      g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(bx + sw * .3, by - p.h * .5, tx, ty); g.stroke();
      for (var k = 1; k < 7; k++) { var u = k / 7, x = bx + sw * u * u, y = by - p.h * u; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 4, y - 5); g.moveTo(x, y); g.lineTo(x + 4, y - 5); g.stroke(); }
      g.globalCompositeOperation = "lighter";
      softDot(g, tx, ty, 9, p.c, .22 + .18 * Math.sin(t * 1.4 + p.ph));
      g.globalCompositeOperation = "source-over";
    };
    var drawPellet = function (p) {
      g.globalCompositeOperation = "lighter";
      softDot(g, p.x, p.y, p.r * 4, "255,180,90", .35);
      g.globalCompositeOperation = "source-over";
      g.fillStyle = "#ffcf8a"; g.beginPath(); g.arc(p.x, p.y, p.r * .8, 0, TAU); g.fill();
    };

    var frame = function (ms) {
      var t = ms / 1000, dt = clamp(t - lastT || .016, 0, .05), i;
      lastT = t;
      if (!W || !H) return;
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
      g.drawImage(bgC, 0, 0);
      if (depthP > 0) { g.fillStyle = "rgba(0,2,5," + (depthP * .6).toFixed(3) + ")"; g.fillRect(0, 0, tank.width, tank.height); }   // 깊어질수록 어둡게
      g.setTransform(DPR, 0, 0, DPR, 0, 0);
      // 고래 (먼 배경)
      if (!reduce && !whale && t > nextWhale) { var dir = Math.random() < .5 ? 1 : -1; whale = { dir: dir, x: dir > 0 ? -320 : W + 320, y: rnd(H * .15, H * .4), span: rnd(260, 420), ph: rnd(0, TAU) }; }
      if (whale) { whale.x += whale.dir * 18 * dt; drawWhale(g, whale, t); if (whale.x < -460 || whale.x > W + 460) { whale = null; nextWhale = t + rnd(35, 60); } }
      for (i = 0; i < schools.length; i++) moveSchool(schools[i], dt);
      for (i = 0; i < fish.length; i++) steer(fish[i], dt, t);
      for (i = 0; i < jellies.length; i++) moveJelly(jellies[i], dt);
      for (i = 0; i < shrimps.length; i++) moveShrimp(shrimps[i], dt);
      var lamp = mouse.x != null ? { x: mouse.x, y: mouse.y, r: 340, k: .32 } : null;
      var layer = function (z, ctx) {
        for (var q = 0; q < jellies.length; q++) if (jellies[q].z === z) drawJelly(ctx, jellies[q], t);
        for (q = 0; q < fish.length; q++) if (fish[q].z === z) drawFish(ctx, fish[q], z ? lamp : null);
      };
      // 먼 층은 절반 해상도로 그려 확대 — 피사계 심도처럼 자연스럽게 흐려짐
      farG.setTransform(1, 0, 0, 1, 0, 0); farG.clearRect(0, 0, farC.width, farC.height);
      farG.setTransform(DPR * FAR, 0, 0, DPR * FAR, 0, 0);
      layer(0, farG);
      g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(farC, 0, 0, tank.width, tank.height); g.setTransform(DPR, 0, 0, DPR, 0, 0);
      g.fillStyle = "rgba(1,6,12,.45)"; g.fillRect(0, 0, W, H);   // 먼 어둠
      for (i = 0; i < whips.length; i++) drawWhip(whips[i], t);
      layer(1, g);
      g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(floorC, 0, Math.round((floorY - 40) * DPR)); g.setTransform(DPR, 0, 0, DPR, 0, 0);
      for (i = 0; i < pellets.length; i++) if (pellets[i].floor) drawPellet(pellets[i]);
      for (i = 0; i < shrimps.length; i++) drawShrimp(g, shrimps[i], t);
      layer(2, g);
      // 먹이 (빛나는 플랑크톤 알갱이)
      for (i = pellets.length - 1; i >= 0; i--) {
        var p = pellets[i];
        if (!p.floor) {
          p.y += p.vy * dt; p.x += Math.sin(t * 2 + p.ph) * 10 * dt;
          if (p.y >= floorY + 26) { p.floor = true; p.y = floorY + rnd(24, 34); }
          drawPellet(p);
        } else { p.life -= dt; if (p.life <= 0) pellets.splice(i, 1); }
      }
      // 열수구 연기
      if (!reduce) for (i = 0; i < vents.length; i++) if (Math.random() < .5) smoke.push({ x: vents[i].x + rnd(-4, 4), y: vents[i].y, r: rnd(4, 8), vy: rnd(18, 30), vx: rnd(-4, 4), life: 1 });
      for (i = smoke.length - 1; i >= 0; i--) {
        var sm = smoke[i]; sm.y -= sm.vy * dt; sm.x += sm.vx * dt; sm.r += 8 * dt; sm.life -= .25 * dt;
        if (sm.life <= 0) { smoke.splice(i, 1); continue; }
        softDot(g, sm.x, sm.y, sm.r, "70,80,92", .12 * sm.life);
      }
      for (i = bubbles.length - 1; i >= 0; i--) {
        var bb = bubbles[i]; bb.y -= bb.vy * dt; bb.x += Math.sin(t * 3 + bb.ph) * 12 * dt;
        if (bb.y < -10) { bubbles.splice(i, 1); continue; }
        g.strokeStyle = "rgba(160,205,235,.35)"; g.lineWidth = .8; g.beginPath(); g.arc(bb.x, bb.y, bb.r, 0, TAU); g.stroke();
      }
      for (i = 0; i < snow.length; i++) {   // 해양설
        var sn = snow[i]; sn.y += sn.vy * dt; sn.x += Math.sin(t * .5 + sn.ph) * 4 * dt;
        if (sn.y > floorY + 20) { sn.y = -4; sn.x = rnd(0, W); }
        g.fillStyle = "rgba(200,225,240," + sn.a + ")"; g.fillRect(sn.x, sn.y, sn.r, sn.r);
      }
      // 생물발광 반짝임 · 커서 손전등 · 먹이 투하 빛
      g.globalCompositeOperation = "lighter";
      if (!reduce && Math.random() < .035) sparks.push({ x: rnd(0, W), y: rnd(60, floorY), t: t, c: pick(["120,225,235", "120,170,240", "110,220,205"]), r: rnd(5, 12) });
      for (i = sparks.length - 1; i >= 0; i--) {
        var sp = sparks[i], age = Math.max(0, t - sp.t); if (age > 1.2) { sparks.splice(i, 1); continue; }
        softDot(g, sp.x, sp.y, sp.r * (1 + age), sp.c, .7 * (1 - age / 1.2));
      }
      if (mouse.x != null) softDot(g, mouse.x, mouse.y, 220, "70,140,175", .08);   // 잠수정 탐조등
      for (i = surf.length - 1; i >= 0; i--) {
        var sf = surf[i], ag = Math.max(0, t - sf.t); if (ag > 1.4) { surf.splice(i, 1); continue; }
        softDot(g, sf.x, 0, 40 + ag * 120, "255,190,110", .25 * (1 - ag / 1.4));
      }
      g.globalCompositeOperation = "source-over";
    };

    var loop = function (ms) {
      if (!document.body.classList.contains("lock")) {   // 데모 모달이 열려 있으면 그리기 쉼
        var w0 = performance.now(); frame(ms); work = work * .96 + (performance.now() - w0) * .04; frames++;
        if (frames > 90) { if (work > 22) LOD_CAP = 0; else if (work > 13 && LOD_CAP > 1) LOD_CAP = 1; }   // 프레임 작업 시간이 길면 묘사 단계↓
      }
      if (!reduce || pellets.length || performance.now() < keepAlive) requestAnimationFrame(loop);
      else running = false;
    };
    var work = 0, frames = 0;
    var run = function () { if (!running) { running = true; lastT = performance.now() / 1000; requestAnimationFrame(loop); } };

    /* ---------------- 먹이 주기 ---------------- */
    var btn = document.createElement("button"), toast = document.createElement("div");
    btn.type = "button"; btn.className = "feed-btn"; btn.setAttribute("aria-label", "물고기에게 먹이 주기 (단축키 F)");
    btn.innerHTML = '<span class="feed-dot" aria-hidden="true"></span><span>먹이 주기</span><kbd>F</kbd><b class="feed-count" aria-hidden="true"></b>';
    toast.className = "toast"; toast.setAttribute("role", "status");
    document.body.appendChild(btn); document.body.appendChild(toast);
    var toastT;
    var say = function (msg) { toast.textContent = msg; toast.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(function () { toast.classList.remove("on"); }, 1800); };
    var updateBadge = function () { btn.querySelector(".feed-count").textContent = eaten ? eaten : ""; };
    var lastFeed = 0, feeds = 0;
    var feed = function (x) {
      var now = performance.now(); if (now - lastFeed < 250) return; lastFeed = now;
      if (x == null) x = mouse.x != null ? mouse.x : rnd(W * .25, W * .75);
      x = clamp(x, 30, W - 30);
      for (var i = 0; i < 12; i++) pellets.push({ x: x + rnd(-55, 55), y: rnd(-30, -4), vy: rnd(18, 32), ph: rnd(0, TAU), floor: false, life: 10, r: rnd(2.2, 3.4) });
      if (pellets.length > 150) pellets.splice(0, pellets.length - 150);
      surf.push({ x: x, t: now / 1000 });
      feeds++;
      say(feeds === 1 ? "먹이를 뿌렸습니다 — 물고기들이 모여듭니다" : "먹이를 더 뿌렸습니다");
      keepAlive = now + 12000; run();
    };
    btn.addEventListener("click", function () { feed(rnd(W * .2, W * .8)); });
    window.addEventListener("keydown", function (e) {
      if (e.code !== "KeyF" || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      var el = document.activeElement;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable)) return;
      if (document.body.classList.contains("lock")) return;
      e.preventDefault(); feed();
    });
    window.addEventListener("pointermove", function (e) { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });
    window.addEventListener("pointerdown", function (e) {
      if (e.target.closest("a,button,input,textarea,select,summary,iframe,.world,.item,.principle,.essay,.spec,.demo-modal")) return;
      var x = e.clientX, y = e.clientY, i;
      for (i = 0; i < fish.length; i++) {
        var f = fish[i], dx = f.x - x, dy = f.y - y, d = Math.hypot(dx, dy);
        if (d < 220 && f.z > 0) { f.flee = .8; f.fx = f.x + dx / (d || 1) * 320; f.fy = f.y + dy / (d || 1) * 200; }
      }
      for (i = 0; i < 6; i++) bubbles.push({ x: x + rnd(-8, 8), y: y + rnd(-6, 6), r: rnd(1.5, 3.5), vy: rnd(40, 80), ph: rnd(0, TAU) });
      keepAlive = performance.now() + 3000; run();
    });

    var rT; window.addEventListener("resize", function () { clearTimeout(rT); rT = setTimeout(resize, 150); });
    resize();
    if (!reduce) run();
  })();

  /* ======================================================
     카드 속 작은 수조 (프로젝트별로 다른 생물)
     ====================================================== */
  var SPECIMEN = {
    lantern: ["Myctophidae", "샛비늘치과"], angler: ["Lophiiformes", "아귀목"], hatchet: ["Sternoptychidae", "손도끼고기과"],
    viper: ["Chauliodus sloani", "독사고기"], jelly: ["Scyphozoa", "해파리강"]
  };
  document.querySelectorAll(".art[data-species]").forEach(function (el) {
    var type = el.getAttribute("data-species"), c = document.createElement("canvas"), g = c.getContext("2d");
    el.insertBefore(c, el.firstChild);
    if (SPECIMEN[type] && !el.querySelector(".specimen")) {
      var lab = document.createElement("span"); lab.className = "specimen"; lab.setAttribute("aria-hidden", "true");
      lab.innerHTML = "<b>" + SPECIMEN[type][0] + "</b>" + SPECIMEN[type][1];
      el.appendChild(lab);
    }
    var W = 0, H = 0, DPR = Math.min(window.devicePixelRatio || 1, 2), list = [], bubbles = [], visible = false, lastT = 0;
    var draw = function (ms) {
      var t = ms / 1000, dt = clamp(t - lastT || .016, 0, .05), i, x; lastT = t;
      if (!W) return;
      g.setTransform(DPR, 0, 0, DPR, 0, 0);
      var gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "#061522"); gr.addColorStop(1, "#01050a");
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = "lighter";
      softDot(g, W * .5, H * .45, Math.max(W, H) * .5, "60,120,150", .08);   // 관측창 조명
      for (i = 0; i < 4; i++) softDot(g, (Math.sin(t * .1 + i * 2.3) * .5 + .5) * W, (Math.cos(t * .13 + i) * .4 + .45) * H, 2.5, "120,225,235", .3 + .3 * Math.sin(t * 2 + i));
      g.globalCompositeOperation = "source-over";
      g.fillStyle = "#0c1218"; g.beginPath(); g.moveTo(0, H); for (x = 0; x <= W; x += 10) g.lineTo(x, H - 16 - Math.sin(x * .03) * 4); g.lineTo(W, H); g.closePath(); g.fill();
      for (i = 0; i < list.length; i++) {
        var o = list[i];
        if (o.kind === "jelly") {
          o.ph += dt * 1.7; var th = Math.max(0, Math.sin(o.ph)); o.y += (6 - 22 * th * th) * dt; if (o.y < -40) o.y = H + 20; drawJelly(g, o, t);
        } else {
          o.x += o.vx * dt; o.y += Math.sin(t * .8 + o.seed) * 6 * dt;
          if (o.x > W + 60) o.x = -60; if (o.x < -60) o.x = W + 60;
          o.phase += dt * (o.type === "angler" ? 4 : 7); drawFish(g, o, { x: W * .3, y: -H * .25, r: Math.max(W, H) * 1.3, k: .32 });   // 관측창 위쪽 조명
        }
      }
      if (Math.random() < .06) bubbles.push({ x: rnd(10, W - 10), y: H - 14, r: rnd(1, 2.6), vy: rnd(20, 40) });
      g.strokeStyle = "rgba(200,230,240,.22)"; g.lineWidth = .7;
      for (i = bubbles.length - 1; i >= 0; i--) { var b = bubbles[i]; b.y -= b.vy * dt; if (b.y < -5) { bubbles.splice(i, 1); continue; } g.beginPath(); g.arc(b.x, b.y, b.r, 0, TAU); g.stroke(); }
    };
    var size = function () {
      W = el.clientWidth; H = el.clientHeight; if (!W) return;
      c.width = Math.round(W * DPR); c.height = Math.round(H * DPR);
      list = [];
      var i;
      if (type === "jelly") { for (i = 0; i < 3; i++) { var j = makeJelly(1, rnd(W * .2, W * .8), rnd(H * .3, H * .7)); j.r = rnd(16, 26); j.scale = 1.2; list.push(j); } }
      else {
        var S = SPECIES[type], cnt = type === "lantern" ? 9 : type === "angler" ? 1 : 2;
        for (i = 0; i < cnt; i++) { var f = makeFish(type, 1, rnd(0, W), rnd(H * .3, H * .65)); f.scale = (type === "hatchet" ? 46 : 58) / ((S.len[0] + S.len[1]) / 2) * (i ? .75 : 1); f.vx = (i % 2 ? -1 : 1) * rnd(14, 22); f.face = f.vx > 0 ? 1 : -1; list.push(f); }
      }
      draw(performance.now());
    };
    var loop = function (ms) { if (!visible || reduce) return; draw(ms); requestAnimationFrame(loop); };
    if ("IntersectionObserver" in window) new IntersectionObserver(function (en) { var was = visible; visible = en[0].isIntersecting; if (visible && !was) { lastT = performance.now() / 1000; requestAnimationFrame(loop); } }).observe(el);
    var rT; window.addEventListener("resize", function () { clearTimeout(rT); rT = setTimeout(size, 150); });
    size();
  });

  /* ---------------- 헤더 / 메뉴 ---------------- */
  var header = document.querySelector(".site-header");
  // 수심계: 스크롤 위치를 수심(m)으로 환산해 우측에 표시
  var gauge = document.createElement("div"), gMark, gVal, gZone;
  gauge.className = "gauge"; gauge.setAttribute("aria-hidden", "true");
  gauge.innerHTML = '<span class="g-zone"></span><div class="g-track"><i class="g-mark"></i></div><span class="g-val"></span>';
  document.body.appendChild(gauge);
  gMark = gauge.querySelector(".g-mark"); gVal = gauge.querySelector(".g-val"); gZone = gauge.querySelector(".g-zone");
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
  window.addEventListener("scroll", onScroll, { passive: true }); onScroll();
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
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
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
    if (m) { var tgt = document.querySelector('[data-demo-id="' + m[1] + '"]'); if (tgt) open(tgt.getAttribute("data-demo"), tgt.getAttribute("data-title")); }
  }

  var y = document.getElementById("year");
  if (y) y.textContent = new Date().getFullYear();
})();
