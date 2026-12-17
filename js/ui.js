// dev-han — UI: 헤더 · 메뉴 · 리빌 · 데모 모달 · 라이트박스 · 스크린샷 쇼케이스 · 3D 틸트 · 필터
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = matchMedia('(hover: hover) and (pointer: fine)').matches;

  var y = $('#year'); if (y) y.textContent = new Date().getFullYear();

  // 헤더
  var header = $('.site-header');
  var onScroll = function () { if (header) header.classList.toggle('scrolled', scrollY > 10); };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // 모바일 메뉴
  var tog = $('.nav-toggle'), menu = $('.menu');
  if (tog && menu) tog.addEventListener('click', function () {
    var open = tog.getAttribute('aria-expanded') !== 'true';
    tog.setAttribute('aria-expanded', String(open)); menu.classList.toggle('open', open);
  });

  // 리빌
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: .08 });
    $$('.reveal').forEach(function (el) { io.observe(el); });
  } else $$('.reveal').forEach(function (el) { el.classList.add('in'); });

  // 데모 모달
  var modal = $('.demo-modal');
  function openDemo(src, title) {
    if (!modal) { location.href = src; return; }
    $('iframe', modal).src = src; $('.ttl', modal).textContent = title || 'Demo'; $('.ext', modal).href = src;
    modal.classList.add('open'); document.body.style.overflow = 'hidden';
  }
  function closeDemo() { if (!modal) return; modal.classList.remove('open'); $('iframe', modal).src = 'about:blank'; document.body.style.overflow = ''; }
  $$('[data-demo]').forEach(function (el) {
    var go = function () { openDemo(el.getAttribute('data-demo'), el.getAttribute('data-title')); };
    el.addEventListener('click', go);
    el.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
  });
  if (modal) {
    $('.close', modal).addEventListener('click', closeDemo);
    modal.addEventListener('click', function (e) { if (e.target === modal) closeDemo(); });
  }
  var m = location.hash.match(/^#demo-(\w+)/);
  if (m) { var t = $('[data-demo-id="' + m[1] + '"]'); if (t) setTimeout(function () { t.scrollIntoView({ block: 'center' }); t.click(); }, 300); }

  // 라이트박스
  var lb = document.createElement('div');
  lb.className = 'lightbox'; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true');
  lb.innerHTML = '<button class="x" type="button" aria-label="닫기">✕</button><figure><img alt="" /><figcaption></figcaption></figure>';
  document.body.appendChild(lb);
  function zoom(src, cap) { $('img', lb).src = src; $('img', lb).alt = cap || ''; $('figcaption', lb).textContent = cap || ''; lb.classList.add('open'); document.body.style.overflow = 'hidden'; }
  function unzoom() { lb.classList.remove('open'); document.body.style.overflow = ''; }
  lb.addEventListener('click', function (e) { if (e.target === lb || e.target.classList.contains('x')) unzoom(); });
  addEventListener('keydown', function (e) { if (e.key === 'Escape') { unzoom(); closeDemo(); } });
  $$('[data-zoom]').forEach(function (el) {
    el.addEventListener('click', function () { zoom(el.getAttribute('data-zoom'), el.getAttribute('data-cap')); });
  });

  // 스크린샷 쇼케이스(탭 + 자동 재생)
  $$('[data-showcase]').forEach(function (box) {
    var imgs = $$('.screen img', box), tabs = $$('.tab', box), cap = $('.shot-cap', box), screen = $('.screen', box);
    var i = 0, timer = null;
    function show(n, user) {
      i = (n + imgs.length) % imgs.length;
      imgs.forEach(function (im, k) { im.classList.toggle('on', k === i); });
      tabs.forEach(function (tb, k) {
        tb.classList.toggle('on', k === i); tb.setAttribute('aria-selected', String(k === i));
        var p = $('.prog', tb); if (p) { p.style.animation = 'none'; void p.offsetWidth; p.style.animation = ''; }
      });
      if (cap) cap.innerHTML = tabs[i].getAttribute('data-cap');
      if (user) restart();
    }
    function restart() { clearInterval(timer); if (!reduce) timer = setInterval(function () { show(i + 1); }, 5000); }
    tabs.forEach(function (tb, k) { tb.addEventListener('click', function () { show(k, true); }); });
    if (screen) screen.addEventListener('click', function () { zoom(imgs[i].currentSrc || imgs[i].src, tabs[i].textContent.trim()); });
    var vis = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) restart(); else clearInterval(timer); }); });
    vis.observe(box);
    show(0);
  });

  // 3D 틸트: 디바이스 목업
  if (fine && !reduce) {
    $$('.stage').forEach(function (st) {
      var dev = $('.device', st);
      st.addEventListener('pointermove', function (e) {
        var r = st.getBoundingClientRect(); var x = (e.clientX - r.left) / r.width - .5, yy = (e.clientY - r.top) / r.height - .5;
        dev.style.setProperty('--ry', (x * 12) + 'deg'); dev.style.setProperty('--rx', (-yy * 8) + 'deg');
      });
      st.addEventListener('pointerleave', function () { dev.style.removeProperty('--ry'); dev.style.removeProperty('--rx'); });
    });
    $$('.card, .stack-card').forEach(function (c) {
      c.addEventListener('pointermove', function (e) {
        var r = c.getBoundingClientRect(); var x = (e.clientX - r.left) / r.width - .5, yy = (e.clientY - r.top) / r.height - .5;
        c.style.transform = 'perspective(900px) rotateY(' + (x * 6) + 'deg) rotateX(' + (-yy * 6) + 'deg) translateY(-4px)';
      });
      c.addEventListener('pointerleave', function () { c.style.transform = ''; });
    });
  }

  // 필터
  var chips = $$('.chip[data-filter]');
  chips.forEach(function (ch) {
    ch.addEventListener('click', function () {
      chips.forEach(function (c) { c.classList.toggle('on', c === ch); });
      var f = ch.getAttribute('data-filter');
      $$('.card[data-tags]').forEach(function (card) {
        card.classList.toggle('hide', f !== 'all' && card.getAttribute('data-tags').split(' ').indexOf(f) < 0);
      });
    });
  });
})();
