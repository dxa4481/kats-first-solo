/* Kat's first solo — the player: one continuous replay that flies through the quiet and slows for every moment. */
(() => {
  'use strict';
  const KFS = window.KFS, S = KFS.story, d = window.SOLO_DATA, EV = S.EV;
  const $ = (s, r = document) => r.querySelector(s);
  const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const icon = (id) => `<svg aria-hidden="true"><use href="#i-${id}"/></svg>`;
  const mmss = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

  const app = $('#app');
  const M = S.moments, START = S.start, END = S.end, SPAN = END - START;
  const FAST = 46; // how quickly the quiet stretches fly by
  const LEVEL = { travel: 0.18, radio: 0.05, cockpit: 0.07, clip: 0.08, photo: 0.24, nick: 0.46, end: 0.3 };
  const SCORE_CUE = { 29: 58, 57: 120 }; // the score swells for the solo takeoff and resolves on the last exchange

  /* ---------- stage ---------- */
  let scene;
  try { scene = KFS.createScene($('#scene'), $('#labels')); }
  catch (err) {
    console.error(err);
    app.classList.add('no-gl');
    const noop = () => {};
    scene = { ready: Promise.resolve(), setTime: noop, frame: noop, resize: noop, setInsets: noop, zoomBy: noop, recenter: noop, setFlat: noop, isFlat: () => false, setShot: noop, focusNick: noop, setNick: noop, setTag: noop, on: noop, mode: () => 'auto', invalidate: noop, state: () => ({ alt: 0, gs: 0 }), profile: (n) => new Array(n).fill(0) };
  }
  scene.ready.then(() => app.classList.add('map-ready'));

  /* ---------- media ---------- */
  const radio = $('#radio'), cockpit = $('#cockpitVideo'), clip = $('#clipVideo'), photo = $('#photoImg');
  const SILENCE = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA==';
  const music = (() => {
    const el = $('#score');
    let ctx = null, gain = null, on = true, level = 0, target = 0, inited = false;
    const apply = () => { if (gain) gain.gain.value = level; else { try { el.volume = level; } catch (e) { /* iOS: read-only */ } } };
    function init() {
      if (inited) return;
      inited = true;
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* optional */ }
      const AC = window.AudioContext || window.webkitAudioContext;
      /* A gain node lets the score duck under the radio on iPhones too, where element volume is fixed. */
      if (AC && location.protocol !== 'file:') {
        try { ctx = new AC(); const src = ctx.createMediaElementSource(el); gain = ctx.createGain(); gain.gain.value = 0; src.connect(gain); gain.connect(ctx.destination); }
        catch (e) { ctx = null; gain = null; }
      }
      try { el.volume = gain ? 1 : 0; } catch (e) { /* ignore */ }
    }
    return {
      init,
      play() { if (!on) return; init(); if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {}); const p = el.play(); if (p) p.catch(() => {}); },
      pause() { el.pause(); },
      set(v, instant) { target = on ? v : 0; if (instant && level > target) { level = target; apply(); } },
      seek(sec) {
        const go = () => { if (el.duration > sec + 2) { level = Math.min(level, 0.02); apply(); el.currentTime = sec; } };
        if (el.readyState >= 1) go(); else el.addEventListener('loadedmetadata', go, { once: true });
      },
      tick(dt) { if (Math.abs(target - level) > 0.002) { level += (target - level) * Math.min(1, dt * 3.2); apply(); } },
      toggle() { on = !on; if (!on) { target = 0; level = 0; apply(); el.pause(); } return on; },
      isOn: () => on,
    };
  })();
  let unlocked = false;
  function unlock() {
    if (unlocked) return;
    unlocked = true;
    music.init();
    /* Mobile Safari only lets a media element play later if it first played inside a tap. */
    radio.src = SILENCE;
    const r = radio.play(); if (r) r.catch(() => {});
    clip.src = d.media[S.extras.find((m) => m.kind === 'clip').media].src;
    for (const v of [cockpit, clip]) {
      try { v.volume = 0; } catch (e) { /* ignore */ }
      const p = v.play();
      const settle = () => { const busy = active && ((v === cockpit && active.m.kind === 'cockpit') || (v === clip && active.m.kind === 'clip')); if (!busy) v.pause(); try { v.volume = 1; } catch (e) { /* ignore */ } };
      if (p) p.then(settle).catch(settle); else settle();
    }
  }
  const preloaded = new Set();
  function preloadAhead(n) {
    for (let i = n + 1, found = 0; i < M.length && found < 2; i++) {
      if (M[i].kind !== 'radio') continue;
      found++;
      if (preloaded.has(M[i].audio)) continue;
      preloaded.add(M[i].audio);
      const a = new Audio(); a.preload = 'auto'; a.src = M[i].audio;
    }
  }

  /* ---------- state ---------- */
  let T = START, playing = false, started = false, finished = false;
  let active = null, mi = 0, ramp = 1, rate = 1, lastEnd = -1e9, scrubbing = false, chapterIdx = -1;
  let mediaShown = false, nickShown = false, captionShown = false, captionTimer = 0, toastTimer = 0, bannerTimer = 0, hinted = false;

  /* ---------- timeline ---------- */
  const tl = $('#timeline'), tlTrack = $('.tl-track', tl), tlHover = $('#tlHover');
  const pct = (t) => ((t - START) / SPAN) * 100;
  (function buildTimeline() {
    const P = scene.profile(520), top = 1180, n = P.length;
    const cut = Math.round(((EV.nickOut - START) / SPAN) * (n - 1));
    const pt = (i) => `${((i / (n - 1)) * 1000).toFixed(1)},${(100 - (P[i] / top) * 88).toFixed(1)}`;
    const seg = (a, b) => { let s = ''; for (let i = a; i <= b; i++) s += (i === a ? 'M' : 'L') + pt(i); return s; };
    const area = (a, b) => `${seg(a, b)}L${((b / (n - 1)) * 1000).toFixed(1)},100L${((a / (n - 1)) * 1000).toFixed(1)},100Z`;
    const layer = (cls) => `<g class="${cls}"><path class="tl-area dual" d="${area(0, cut)}"/><path class="tl-area solo" d="${area(cut, n - 1)}"/><path class="tl-line dual" d="${seg(0, cut)}"/><path class="tl-line solo" d="${seg(cut, n - 1)}"/></g>`;
    $('#tlProfile').innerHTML = layer('tl-ahead');
    const lit = $('#tlProfile').cloneNode(false);
    lit.id = 'tlProfileLit'; lit.classList.add('lit'); lit.innerHTML = layer('tl-done');
    $('#tlProfile').after(lit);

    const ticks = $('#tlTicks');
    for (const m of M) {
      const i = h('i', m.kind === 'radio' ? `tick who-${m.who}` : `beat kind-${m.kind}`);
      i.style.left = pct(m.kind === 'radio' ? m.e : m.s) + '%';
      ticks.appendChild(i);
    }
    const marks = $('#tlMarks');
    S.chapters.forEach((c, i) => {
      const b = h('button', 'tl-mark' + (c.solo ? ' solo' : '') + (c.nick ? ' nick' : ''), c.solo ? '<span>Solo</span>' : c.nick ? KFS.nickSVG('head', '') : '');
      b.type = 'button'; b.style.left = pct(c.t) + '%'; b.dataset.chapter = i; b.tabIndex = -1;
      b.setAttribute('aria-label', `${S.clock(c.t, false, true)} — ${c.title}`);
      marks.appendChild(b);
    });
    const axis = $('#tlAxis');
    for (const [hh, mm] of [[14, 20], [14, 30], [14, 40], [14, 50], [15, 0], [15, 10], [15, 20]]) {
      const s = h('span', '', S.clock(S.at(hh, mm), false));
      s.style.left = pct(S.at(hh, mm)) + '%';
      axis.appendChild(s);
    }
  })();
  const chapterAt = (t) => { let k = 0; S.chapters.forEach((c, i) => { if (t >= c.t - 0.01) k = i; }); return k; };
  const timeAtX = (clientX) => { const r = tlTrack.getBoundingClientRect(); return START + clamp((clientX - r.left) / r.width, 0, 1) * SPAN; };
  let resumeAfterScrub = false;
  tlTrack.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    const mark = e.target.closest('.tl-mark');
    if (mark) { e.preventDefault(); ensureStarted(); goTo(S.chapters[+mark.dataset.chapter].t, true); return; }
    tlTrack.setPointerCapture(e.pointerId);
    ensureStarted();
    scrubbing = true; resumeAfterScrub = playing || !started; tl.classList.add('scrubbing');
    haltActive();
    seek(timeAtX(e.clientX));
  });
  tlTrack.addEventListener('pointermove', (e) => {
    const t = timeAtX(e.clientX);
    if (scrubbing) seek(t);
    const r = tlTrack.getBoundingClientRect();
    tlHover.hidden = false;
    tlHover.style.left = clamp(e.clientX - r.left, 70, r.width - 70) + 'px';
    const mark = e.target.closest('.tl-mark');
    const c = S.chapters[mark ? +mark.dataset.chapter : chapterAt(t)];
    tlHover.innerHTML = `<b>${S.clock(mark ? c.t : t, false, true)}</b>${esc(c.title)}`;
  });
  const endScrub = (e) => {
    if (e && e.pointerType !== 'mouse') tlHover.hidden = true;
    if (!scrubbing) return;
    scrubbing = false; tl.classList.remove('scrubbing');
    settle();
    if (resumeAfterScrub) play();
  };
  tlTrack.addEventListener('pointerup', endScrub);
  tlTrack.addEventListener('pointercancel', endScrub);
  tlTrack.addEventListener('pointerleave', () => { tlHover.hidden = true; });
  tl.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: -20, ArrowRight: 20, PageDown: -120, PageUp: 120 }[e.key];
    if (step == null && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault(); e.stopPropagation();
    ensureStarted();
    haltActive();
    seek(e.key === 'Home' ? START : e.key === 'End' ? END - 1 : T + step);
    settle();
  });

  /* ---------- radio log ---------- */
  const logList = $('#logList'), logItems = [];
  (function buildLog() {
    let c = 0;
    const kindLabel = { cockpit: 'Cockpit film', clip: 'From the ramp', photo: 'Photo', nick: 'On the ground' };
    for (const m of M) {
      while (c < S.chapters.length && S.chapters[c].t <= m.s + 6) {
        const ch = S.chapters[c++];
        logList.appendChild(h('li', 'log-chapter' + (ch.solo ? ' solo' : ''), `<span>${S.clock(ch.t, false, true)}</span><b>${esc(ch.title)}</b>`));
      }
      let li;
      if (m.kind === 'radio') {
        li = h('li', `msg who-${m.who}`, `<button type="button"><span class="msg-meta"><b>${esc(m.speaker)}</b><time>${S.clock(m.e, true)}</time></span><span class="msg-text">${esc(m.text)}</span></button>`);
      } else {
        const art = m.kind === 'nick' ? KFS.nickSVG('head', '') : icon(m.kind === 'photo' ? 'photo' : 'film');
        li = h('li', `beat kind-${m.kind}`, `<button type="button">${art}<span><b>${esc(m.title)}</b><small>${kindLabel[m.kind]} · ${Math.round(m.dur)} s</small></span></button>`);
      }
      li.firstChild.addEventListener('click', () => { ensureStarted(); jumpTo(m); if (window.innerWidth < 1100) setLog(false); });
      logList.appendChild(li);
      logItems[m.n] = li;
    }
    $('#logCount').textContent = `${S.calls.length} calls · tap any line to jump`;
  })();
  let logMark = -2, logHover = false;
  logList.addEventListener('pointerenter', () => { logHover = true; });
  logList.addEventListener('pointerleave', () => { logHover = false; });
  function syncLog() {
    const cur = active ? active.m.n : -1;
    const key = cur * 1000 + mi;
    if (key === logMark) return;
    logMark = key;
    logItems.forEach((li, n) => {
      li.classList.toggle('now', n === cur);
      li.classList.toggle('ahead', n >= mi && n !== cur);
    });
    const focus = logItems[cur >= 0 ? cur : Math.max(0, mi - 1)];
    if (focus && !logHover && app.classList.contains('log-open')) {
      const box = logList.getBoundingClientRect(), r = focus.getBoundingClientRect();
      if (r.top < box.top + 40 || r.bottom > box.bottom - 60) logList.scrollTo({ top: logList.scrollTop + (r.top - box.top) - box.height * 0.35, behavior: 'smooth' });
    }
  }
  function setLog(open) {
    app.classList.toggle('log-open', open);
    $('#logBtn').setAttribute('aria-pressed', String(open));
    logMark = -2;
    layout();
  }

  /* ---------- captions, cards, toasts ---------- */
  const caption = $('#caption'), mediaCard = $('#mediaCard'), nickScene = $('#nickScene');
  const waveDim = $('.wave-dim'), waveLit = $('.wave-lit');
  function showCaption(m) {
    clearTimeout(captionTimer);
    caption.hidden = false;
    caption.dataset.who = m.who;
    $('#capWho').textContent = m.speaker;
    $('#capTime').textContent = S.clock(m.e, true, true);
    $('#capText').textContent = m.text;
    const bars = m.bars.map((b) => `<i style="height:${Math.max(8, Math.round(b * 100))}%"></i>`).join('');
    waveDim.innerHTML = bars; waveLit.innerHTML = bars;
    caption.style.setProperty('--prog', '0%');
    captionShown = true;
    requestAnimationFrame(() => { if (captionShown) caption.classList.add('on'); });
  }
  function hideCaption(delay = 1500) {
    clearTimeout(captionTimer);
    const close = () => { captionShown = false; caption.classList.remove('on'); captionTimer = setTimeout(() => { if (!captionShown) caption.hidden = true; }, 320); };
    if (delay) captionTimer = setTimeout(close, delay); else close();
  }
  function showMedia(m) {
    const item = m.kind === 'cockpit' ? null : d.media[m.media];
    cockpit.hidden = m.kind !== 'cockpit'; clip.hidden = m.kind !== 'clip'; photo.hidden = m.kind !== 'photo';
    if (m.kind === 'photo') { photo.src = item.src; photo.alt = item.title; }
    mediaCard.dataset.kind = m.kind;
    mediaCard.dataset.shape = m.kind === 'cockpit' ? 'wide' : 'tall';
    $('#mediaBadge').textContent = m.kind === 'cockpit' ? 'Cockpit film · live' : m.kind === 'clip' ? 'From the ramp' : 'Photo';
    $('#mediaTitle').textContent = m.title;
    $('#mediaNote').textContent = m.note;
    $('#mediaProgress').style.width = '0%';
    mediaCard.hidden = false; mediaShown = true;
    requestAnimationFrame(() => { if (mediaShown) mediaCard.classList.add('on'); layout(); });
  }
  function hideMedia() {
    if (!mediaShown) return;
    mediaShown = false;
    mediaCard.classList.remove('on', 'expanded');
    setTimeout(() => { if (!mediaShown) mediaCard.hidden = true; }, 360);
    layout();
  }
  function showNick() {
    nickScene.hidden = false;
    $('#nickProgress').style.width = '0%';
    app.classList.add('is-nick');
    nickShown = true;
    requestAnimationFrame(() => { if (nickShown) nickScene.classList.add('on'); layout(); });
  }
  function hideNick() {
    if (!nickShown) return;
    nickShown = false;
    nickScene.classList.remove('on');
    app.classList.remove('is-nick');
    layout();
    setTimeout(() => { if (!nickShown) nickScene.hidden = true; }, 420);
  }
  function toast(ch) {
    if (ch.nick) return;
    if (ch.solo) {
      const b = $('#soloBanner');
      clearTimeout(bannerTimer);
      b.hidden = false; b.classList.remove('on'); void b.offsetWidth; b.classList.add('on');
      bannerTimer = setTimeout(() => { b.classList.remove('on'); setTimeout(() => { b.hidden = true; }, 600); }, 5200);
      return;
    }
    const t = $('#toast');
    clearTimeout(toastTimer);
    $('#toastTime').textContent = S.clock(ch.t, false, true);
    $('#toastTitle').textContent = ch.title;
    $('#toastBlurb').textContent = ch.blurb;
    t.hidden = false; t.classList.remove('on'); void t.offsetWidth; t.classList.add('on');
    toastTimer = setTimeout(() => { t.classList.remove('on'); setTimeout(() => { t.hidden = true; }, 400); }, 4200);
  }

  /* ---------- the engine ---------- */
  const tryPlay = (el) => {
    const p = el.play();
    if (p) p.catch((err) => {
      if (!active) return;
      if (err && err.name === 'NotAllowedError') { pause(); $('#tpSub').textContent = 'Tap play to continue with sound'; }
      else if (!err || err.name !== 'AbortError') active.failed = true;
    });
  };
  radio.addEventListener('error', () => { if (active && active.m.kind === 'radio' && radio.src !== SILENCE) active.failed = true; });
  clip.addEventListener('error', () => { if (active && active.m.kind === 'clip') active.failed = true; });

  function enter(m) {
    active = { m, t0: Math.max(T, m.s), began: performance.now(), elapsed: 0, started: false, failed: false };
    T = active.t0; ramp = 1; rate = 1;
    if (m.kind === 'radio') {
      showCaption(m);
      music.set(LEVEL.radio, true);
      if (SCORE_CUE[m.i] != null) music.seek(SCORE_CUE[m.i]);
      radio.src = m.audio;
      tryPlay(radio);
      preloadAhead(m.n);
    } else if (m.kind === 'cockpit') {
      showMedia(m);
      music.set(LEVEL.cockpit, true);
      cockpit.currentTime = Math.max(0, T - d.cockpitStart);
      tryPlay(cockpit);
    } else if (m.kind === 'clip') {
      showMedia(m);
      music.set(LEVEL.clip, true);
      const src = d.media[m.media].src;
      if (!clip.src.endsWith(src)) clip.src = src;
      clip.currentTime = 0;
      tryPlay(clip);
    } else if (m.kind === 'photo') {
      showMedia(m);
      music.set(LEVEL.photo);
    } else if (m.kind === 'nick') {
      showNick();
      music.seek(45);
      music.set(LEVEL.nick);
    }
    syncLog();
  }
  function updateActive(dt) {
    const a = active, m = a.m;
    if (!a.started && !a.failed && m.kind !== 'photo' && m.kind !== 'nick' && performance.now() - a.began > 7000) a.failed = true; // never let a stalled file freeze the story
    let frac = 0;
    if (m.kind === 'photo' || m.kind === 'nick' || a.failed) {
      a.elapsed += dt; T = Math.min(END, T + dt); frac = a.elapsed / m.dur;
      if (a.elapsed >= m.dur) return leave();
    } else if (m.kind === 'radio') {
      if (radio.currentTime > 0) a.started = true;
      frac = clamp(radio.currentTime / m.dur, 0, 1);
      T = a.t0 + Math.min(m.dur, radio.currentTime);
      if (radio.ended) return leave();
    } else if (m.kind === 'cockpit') {
      if (!cockpit.seeking && !cockpit.paused && cockpit.currentTime > 0) { a.started = true; T = clamp(d.cockpitStart + cockpit.currentTime, a.t0, m.e); }
      frac = (T - m.s) / m.dur;
      if (T >= m.e - 0.02) return leave();
    } else if (m.kind === 'clip') {
      if (clip.currentTime > 0) a.started = true;
      if (a.started && !clip.paused) T = Math.min(END, T + dt);
      frac = clip.duration ? clip.currentTime / clip.duration : 0;
      if (clip.ended) return leave();
    }
    if (m.kind === 'radio') caption.style.setProperty('--prog', (frac * 100).toFixed(1) + '%');
    else if (m.kind === 'nick') $('#nickProgress').style.width = clamp(frac * 100, 0, 100) + '%';
    else $('#mediaProgress').style.width = clamp(frac * 100, 0, 100) + '%';
  }
  function haltActive() {
    if (!active) return;
    radio.pause(); cockpit.pause(); clip.pause();
    active = null;
    hideMedia(); hideNick(); hideCaption(0);
  }
  function leave() {
    const m = active.m;
    radio.pause(); cockpit.pause(); clip.pause();
    if (m.kind === 'radio') { T = Math.max(T, active.t0 + m.dur); caption.style.setProperty('--prog', '100%'); hideCaption(); }
    else { hideMedia(); hideNick(); }
    active = null; lastEnd = performance.now(); ramp = 1;
    music.set(LEVEL.travel);
    syncLog();
  }
  function advance(dt) {
    if (!playing || scrubbing) return;
    if (active) { updateActive(dt); return; }
    const next = M[mi];
    const gap = (next ? next.s : END) - T;
    if (next && gap <= 0.03) { mi++; enter(next); return; }
    ramp = Math.min(FAST, ramp + dt * 64);
    rate = clamp(Math.min(ramp, gap * 2.3), 1, FAST);
    T = Math.min(T + dt * rate, next ? next.s : END);
    if (!next && T >= END - 0.01) finish();
  }
  function seek(t) {
    T = clamp(t, START, END);
    mi = M.findIndex((m) => m.s >= T - 0.01);
    if (mi < 0) mi = M.length;
    if (finished) { finished = false; hideEnd(); }
    chapterIdx = chapterAt(T);
    syncLog();
  }
  /* After a scrub, start cleanly from the top of whatever moment the playhead landed in. */
  function settle() {
    const inside = M.find((m) => T > m.s && T < m.e - 0.3 && m.kind !== 'photo');
    if (inside) { T = inside.s; mi = inside.n; }
    ramp = 1;
    syncLog();
  }
  function goTo(t, andPlay) { haltActive(); seek(t); settle(); if (andPlay) play(); }
  function jumpTo(m) { haltActive(); seek(m.s); mi = m.n; chapterIdx = chapterAt(T); ramp = 1; play(); advance(0); }
  function play() {
    if (finished) { restart(); return; }
    playing = true;
    music.set(active ? LEVEL[active.m.kind] : LEVEL.travel);
    music.play();
    if (active && !active.failed) {
      if (active.m.kind === 'radio') tryPlay(radio);
      if (active.m.kind === 'cockpit') tryPlay(cockpit);
      if (active.m.kind === 'clip') tryPlay(clip);
    }
    paint();
  }
  function pause() {
    playing = false;
    radio.pause(); cockpit.pause(); clip.pause(); music.pause();
    paint();
  }
  function next() {
    if (!ensureStarted()) return;
    if (active) leave();
    const m = M[mi];
    if (!m) { T = END; playing = true; finish(); return; }
    T = m.s; ramp = 1;
    if (!playing) play();
    advance(0);
  }
  function prev() {
    if (!ensureStarted()) return;
    let k = active ? active.m.n : mi - 1;
    if (active && performance.now() - active.began < 2600) k--;
    jumpTo(M[clamp(k, 0, M.length - 1)]);
  }
  function finish() {
    finished = true; playing = false;
    haltActive();
    music.set(LEVEL.end);
    setTimeout(() => { if (finished) music.set(0.12); }, 9000);
    setTimeout(() => { if (finished) music.set(0); }, 50000);
    setTimeout(() => { if (finished) music.pause(); }, 54000);
    $('#endCard').hidden = false;
    requestAnimationFrame(() => { if (finished) app.classList.add('is-end'); });
    paint();
  }
  function hideEnd() { app.classList.remove('is-end'); setTimeout(() => { if (!finished) $('#endCard').hidden = true; }, 500); }
  function restart(from) {
    finished = false; hideEnd(); haltActive();
    seek(from ? from.s : START);
    if (from) mi = from.n; else music.seek(0);
    ramp = 1; chapterIdx = chapterAt(T) - (from ? 0 : 1);
    playing = false; play(); advance(0);
  }
  /* First interaction: leave the title card behind and unlock sound. */
  function begin(from) {
    unlock();
    started = true;
    app.classList.remove('is-intro');
    setTimeout(() => { if (started) $('#intro').hidden = true; }, 700);
    if (window.innerWidth >= 1280) setLog(true);
    layout();
    restart(from);
    if (!hinted) {
      hinted = true;
      const hint = $('#hint');
      hint.textContent = window.matchMedia('(pointer: coarse)').matches ? 'Drag to look around · pinch to zoom' : 'Drag to look around · scroll to zoom · right-drag to turn';
      setTimeout(() => { hint.hidden = false; requestAnimationFrame(() => hint.classList.add('on')); }, 2600);
      setTimeout(() => { hint.classList.remove('on'); setTimeout(() => { hint.hidden = true; }, 500); }, 10500);
    }
  }
  function ensureStarted() {
    if (started) return true;
    unlock();
    started = true;
    app.classList.remove('is-intro');
    setTimeout(() => { if (started) $('#intro').hidden = true; }, 700);
    layout();
    return true;
  }
  function showIntro() {
    pause(); haltActive();
    started = false; finished = false; hideEnd();
    $('#intro').hidden = false;
    requestAnimationFrame(() => { if (!started) app.classList.add('is-intro'); });
    setLog(false);
  }

  /* ---------- painting the chrome ---------- */
  const ui = { clock: '', sub: '', title: '', phase: '', tag: '', nickT: '', mood: '', nick: null, walk: -1, play: null };
  function paint() {
    const state = !playing ? (finished ? 'done' : 'paused') : 'playing';
    if (ui.play !== state) {
      ui.play = state;
      $('#playIcon').setAttribute('href', state === 'playing' ? '#i-pause' : state === 'done' ? '#i-replay' : '#i-play');
      $('#playBtn').setAttribute('aria-label', state === 'playing' ? 'Pause' : state === 'done' ? 'Watch again' : 'Play');
      app.classList.toggle('is-playing', playing);
    }
  }
  function paintFrame(now) {
    const c = S.clock(T, true);
    if (c !== ui.clock) { ui.clock = c; $('#clock').textContent = c; $('#tlHeadTime').textContent = S.clock(T, false); tl.setAttribute('aria-valuenow', Math.round(T - START)); tl.setAttribute('aria-valuetext', S.clock(T, false, true)); }
    tl.style.setProperty('--p', pct(T).toFixed(3) + '%');

    const k = chapterAt(T);
    if (k !== chapterIdx) { if (playing && !scrubbing && k === chapterIdx + 1) toast(S.chapters[k]); chapterIdx = k; }
    const title = S.chapters[k].title;
    if (title !== ui.title) { ui.title = title; $('#tpTitle').textContent = title; }

    let sub;
    if (!started) sub = 'Ready · about 8 minutes';
    else if (finished) sub = 'Flight complete';
    else if (!playing) sub = 'Paused';
    else if (active) sub = { radio: 'On the radio · real time', cockpit: 'Cockpit film · real time', clip: 'From the ramp · real time', photo: 'From the ramp', nick: 'Meanwhile, on the ground' }[active.m.kind];
    else sub = rate > 3 ? `Quiet stretch · ${Math.round(rate / 2) * 2}× speed` : 'Real time';
    if (sub !== ui.sub && !(ui.sub.startsWith('Tap play') && !playing)) { ui.sub = sub; $('#tpSub').textContent = sub; app.classList.toggle('is-fast', playing && !active && rate > 3); }

    const ph = S.phase(T);
    if (ph.label !== ui.phase) { ui.phase = ph.label; $('#phaseText').textContent = ph.label; $('#phase').dataset.phase = ph.key; }

    const st = scene.state();
    const alt = Math.round(st.alt / 50) * 50, gs = Math.round(st.gs);
    const solo = T >= EV.nickOut;
    const tagKey = `${solo}|${alt}|${gs}`;
    if (tagKey !== ui.tag) {
      ui.tag = tagKey;
      scene.setTag(`<b>${solo ? 'Kat · solo' : 'N84DL'}</b><span>${alt > 0 ? alt.toLocaleString() + ' ft' : 'on the ground'} · ${gs} kt</span>`, solo ? 'solo' : 'dual');
    }

    /* Nick */
    const out = T >= EV.nickOut;
    const walking = T >= EV.nickWalks;
    const walk = walking ? Math.round(((T - EV.nickWalks) / (END - EV.nickWalks)) * 400) : 0;
    if (out !== ui.nick || walk !== ui.walk) {
      ui.nick = out; ui.walk = walk;
      $('#nickChip').hidden = !out;
      scene.setNick(out, walk / 400, walking);
      $('#nickState').textContent = walking ? 'Nick · walking back' : 'Nick · waiting';
      $('#nickChip').classList.toggle('walking', walking);
    }
    if (out) {
      const t = mmss(T - EV.nickOut);
      if (t !== ui.nickT) { ui.nickT = t; $('#nickTimer').textContent = t; }
      const mood = S.nickMood(T);
      if (mood !== ui.mood) { ui.mood = mood; const el = $('#nickMood'); el.textContent = mood; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
    }

    /* camera direction */
    if (!started) scene.setShot('intro');
    else if (finished) scene.setShot('end');
    else if (active && active.m.kind === 'nick') scene.setShot('nick');
    else if (active) scene.setShot('close');
    else if (playing) { const nx = M[mi]; scene.setShot((nx && nx.s - T < 24) || now - lastEnd < 900 ? 'close' : 'wide'); }
    else if (scrubbing || ui.shotIdle !== T) scene.setShot('wide'); // paused or scrubbing somewhere new: show the whole pattern
    ui.shotIdle = playing ? null : T;
  }
  function layout() {
    const wide = window.innerWidth >= 1100, intro = app.classList.contains('is-intro');
    const barTop = $('#transport').offsetTop; // offsetTop ignores the slide-in transform
    app.style.setProperty('--bar-h', Math.round(window.innerHeight - barTop) + 'px');
    let left = 0, right = 0;
    if (wide && app.classList.contains('log-open')) right = 384;
    if (wide && mediaShown) left = Math.min(window.innerWidth * 0.4, mediaCard.getBoundingClientRect().width + 28);
    if (intro && wide) left = window.innerWidth * 0.46;
    let bottom = window.innerHeight - barTop + 8;
    if (app.classList.contains('is-nick')) bottom += nickScene.offsetHeight + 12; // keep Nick himself in view above his card
    scene.setInsets({ left, right, top: intro ? 20 : 72, bottom: intro ? (wide ? 20 : window.innerHeight * 0.58) : bottom });
  }
  window.addEventListener('resize', layout);

  /* ---------- controls ---------- */
  $('#startBtn').addEventListener('click', () => begin());
  $('#soloBtn').addEventListener('click', () => begin(M.find((m) => m.kind === 'nick')));
  $('#playBtn').addEventListener('click', () => { if (!started) { begin(); return; } if (playing) pause(); else play(); });
  $('#prevBtn').addEventListener('click', prev);
  $('#nextBtn').addEventListener('click', next);
  $('#mediaSkip').addEventListener('click', next);
  $('#nickSkip').addEventListener('click', next);
  $('#mediaExpand').addEventListener('click', () => { mediaCard.classList.toggle('expanded'); });
  $('#replayBtn').addEventListener('click', () => restart());
  $('#endDismiss').addEventListener('click', () => { app.classList.remove('is-end'); setTimeout(() => { $('#endCard').hidden = true; }, 500); scene.recenter(); });
  $('#brand').addEventListener('click', showIntro);
  $('#logBtn').addEventListener('click', () => setLog(!app.classList.contains('log-open')));
  $('#logClose').addEventListener('click', () => setLog(false));
  $('#musicBtn').addEventListener('click', () => {
    const on = music.toggle();
    $('#musicBtn').setAttribute('aria-pressed', String(on));
    if (on && playing) { music.set(active ? LEVEL[active.m.kind] : LEVEL.travel); music.play(); }
  });
  $('#nickChip').addEventListener('click', () => scene.focusNick());
  $('#followBtn').addEventListener('click', () => scene.recenter());
  $('#zoomInBtn').addEventListener('click', () => scene.zoomBy(0.72));
  $('#zoomOutBtn').addEventListener('click', () => scene.zoomBy(1.38));
  $('#tiltBtn').addEventListener('click', () => { const flat = !scene.isFlat(); scene.setFlat(flat); $('#tiltBtn').textContent = flat ? '3D' : '2D'; });
  scene.on('mode', (mode) => { $('#followBtn').classList.toggle('is-on', mode === 'auto'); app.classList.toggle('is-free', mode !== 'auto'); });

  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return;
    const tag = e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.code === 'Space') { if (tag === 'BUTTON' || tag === 'A') return; e.preventDefault(); $('#playBtn').click(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); prev(); }
    else if (e.key === 'f' || e.key === 'F') scene.recenter();
    else if (e.key === 'l' || e.key === 'L') setLog(!app.classList.contains('log-open'));
    else if (e.key === 'm' || e.key === 'M') $('#musicBtn').click();
    else if (e.key === 'Escape') { if (mediaCard.classList.contains('expanded')) mediaCard.classList.remove('expanded'); else if (app.classList.contains('log-open') && window.innerWidth < 1100) setLog(false); }
  });

  /* ---------- collection, about, lightbox ---------- */
  const DUPLICATE = new Set([4, 6, 10]); // the same clip exported twice
  const RETITLE = { 5: 'A C-17 on the ramp', 9: 'The JSX turboprop taxis by' };
  const shown = d.media.map((m, i) => Object.assign({ i }, m, RETITLE[i] ? { title: RETITLE[i] } : {})).filter((m) => !DUPLICATE.has(m.i));
  const gallery = $('#gallery');
  shown.forEach((m, k) => {
    const b = h('button', 'tile ' + (m.type === 'video' ? 'is-video' : 'is-photo'), `<img loading="lazy" decoding="async" src="${esc(m.poster || m.src)}" alt=""><span class="tile-meta">${icon(m.type === 'video' ? 'film' : 'photo')}<b>${esc(m.title)}</b>${m.type === 'video' ? `<small>${mmss(m.duration)}</small>` : ''}</span>`);
    b.type = 'button';
    b.addEventListener('click', () => openLightbox(k));
    gallery.appendChild(b);
  });
  const colCalls = $('#colCalls');
  let listenBtn = null;
  S.calls.forEach((c) => {
    const li = h('li', `who-${c.who}`, `<button type="button">${icon('play')}<span><small><b>${esc(c.speaker)}</b> · ${S.clock(c.e, true, true)}</small>${esc(c.text)}</span></button>`);
    li.firstChild.addEventListener('click', () => {
      if (listenBtn) listenBtn.classList.remove('now');
      listenBtn = li; li.classList.add('now');
      radio.src = c.audio; const p = radio.play(); if (p) p.catch(() => {});
    });
    colCalls.appendChild(li);
  });
  radio.addEventListener('ended', () => { if (listenBtn) { listenBtn.classList.remove('now'); listenBtn = null; } });
  const lightbox = $('#lightbox'), lbStage = $('#lbStage');
  let lbIndex = 0;
  function renderLightbox() {
    const m = shown[lbIndex];
    lbStage.replaceChildren();
    const el = document.createElement(m.type === 'video' ? 'video' : 'img');
    el.src = m.src;
    if (m.type === 'video') { el.controls = true; el.autoplay = true; el.playsInline = true; el.poster = m.poster; }
    else el.alt = m.title;
    lbStage.appendChild(el);
    $('#lbCaption').innerHTML = `<b>${esc(m.title)}</b> · ${m.type === 'video' ? 'filmed from the ramp' : 'photo'} · capture time not recorded <span>${lbIndex + 1} / ${shown.length}</span>`;
  }
  function openLightbox(k) { lbIndex = k; $('#archiveVideo').pause(); radio.pause(); renderLightbox(); if (!lightbox.open) lightbox.showModal(); }
  $('#lbPrev').addEventListener('click', () => { lbIndex = (lbIndex + shown.length - 1) % shown.length; renderLightbox(); });
  $('#lbNext').addEventListener('click', () => { lbIndex = (lbIndex + 1) % shown.length; renderLightbox(); });
  lightbox.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') $('#lbPrev').click(); if (e.key === 'ArrowRight') $('#lbNext').click(); });
  lightbox.addEventListener('close', () => lbStage.replaceChildren());
  const openSheet = (id) => { if (playing) pause(); if (active && active.m.kind === 'radio') haltActive(); $(id).showModal(); $(id).scrollTop = 0; };
  $('#collectionBtn').addEventListener('click', () => openSheet('#collection'));
  $('#endCollectionBtn').addEventListener('click', () => openSheet('#collection'));
  $('#aboutBtn').addEventListener('click', () => openSheet('#about'));
  $('#collection').addEventListener('close', () => { $('#archiveVideo').pause(); if (!playing) radio.pause(); if (listenBtn) { listenBtn.classList.remove('now'); listenBtn = null; } });
  $('#archiveVideo').addEventListener('play', () => radio.pause());
  document.querySelectorAll('dialog').forEach((dlg) => {
    dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); });
  });

  /* ---------- Nick, everywhere ---------- */
  $('#nickChipArt').innerHTML = KFS.nickSVG('head', '');
  $('#nickStage').innerHTML = KFS.nickSVG('full');

  /* ---------- go ---------- */
  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    advance(dt);
    music.tick(dt);
    scene.setTime(T, playing ? dt : 0);
    paintFrame(now);
    scene.frame(dt, now);
    requestAnimationFrame(loop);
  }
  seek(START);
  chapterIdx = -1;
  paint();
  layout();
  requestAnimationFrame(loop);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
  window.KFS.debug = { state: () => ({ T, clock: S.clock(T, true), playing, started, finished, mi, rate, active: active && active.m.kind }), seek: (t) => { ensureStarted(); goTo(t, false); }, jump: (n) => { ensureStarted(); jumpTo(M[n]); },
    /* run the clock forward without waiting for frames (testing in throttled tabs) */
    run: (sec) => { for (let i = 0; i < sec * 30; i++) { if (active) active.failed = true; advance(1 / 30); } scene.setTime(T, 0.03); paintFrame(performance.now()); scene.snap(); return S.clock(T, true); },
    snap: () => { scene.setTime(T, 0.03); paintFrame(performance.now()); scene.snap(); } };
})();
