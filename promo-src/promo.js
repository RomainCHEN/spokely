(() => {
  const $ = (id) => document.getElementById(id);
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const smooth = (a, b, t) => {
    const x = clamp((t - a) / (b - a));
    return x * x * (3 - 2 * x);
  };
  const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
  const spring = (t, t0, freq = 1.6, zeta = 0.62) => {
    const x = Math.max(0, t - t0);
    const w = 2 * Math.PI * freq;
    const wd = w * Math.sqrt(1 - zeta * zeta);
    return 1 - Math.exp(-zeta * w * x) * (Math.cos(wd * x) + ((zeta * w) / wd) * Math.sin(wd * x));
  };
  const lerp = (a, b, p) => a + (b - a) * p;
  const setOpacity = (el, o) => {
    if (!el) return;
    el.style.opacity = o.toFixed(4);
    el.style.visibility = o > 0.001 ? "visible" : "hidden";
  };
  const reveal = (el, p, distance = 80) => {
    if (!el) return;
    el.style.transform = `translateY(${(1 - p) * distance}px)`;
    el.style.opacity = clamp(p).toFixed(4);
  };

  let T = null;
  const waveReady = fetch("build/waveform.json")
    .then((r) => r.json())
    .then((w) => { window.WAVE = w; })
    .catch(() => { window.WAVE = []; });
  const imgs = [...document.images];
  const imageReady = Promise.all(imgs.map((img) => img.decode().catch(() => null)));

  function sceneOpacity(t, inAt, outAt) {
    return t >= inAt && t < outAt ? 1 : 0;
  }

  function buildWave() {
    const wrap = $("wave");
    const bars = 52;
    for (let i = 0; i < bars; i++) {
      const b = document.createElement("span");
      b.style.height = "3px";
      wrap.appendChild(b);
    }
  }

  async function init() {
    T = await fetch("timeline.json").then((r) => r.json());
    await document.fonts.ready;
    await imageReady;
    await waveReady;
    buildWave();
    window.DUR = T.duration;
    window.EV = T.events.map((e) => ({ t: e.t, name: e.name }));
    window.SECTIONS = T.sections;
    window.READY = true;
    window.seek(0);
  }

  window.seek = async (time) => {
    if (!T) return;
    const t = clamp(time, 0, T.duration);
    const mast = $("masthead");
    if (mast) {
      const dark = t >= 23.8 && t < 29.9;
      mast.style.color = dark ? "rgba(244,237,224,.55)" : "var(--muted)";
      mast.style.opacity = t > 34.9 ? "0" : "1";
    }

    // HOOK
    const hookO = sceneOpacity(t, 0, 4.35);
    setOpacity($("hook"), hookO);
    const p1 = 1;
    const p2 = smooth(0.85, 1.75, t);
    const p3 = smooth(2.0, 2.8, t);
    $("hook1").style.transform = `translateY(${(1 - p1) * 110}%)`;
    $("hook2").style.transform = `translateY(${(1 - p2) * 110}%)`;
    $("hookSub").style.opacity = (p3 * (1 - smooth(3.9, 4.3, t))).toFixed(4);
    $("hookSub").style.transform = `translateY(${(1 - p3) * 26}px)`;
    const hp = $("hookPath");
    if (hp && !hp.dataset.len) hp.dataset.len = String(hp.getTotalLength());
    if (hp) {
      const len = +hp.dataset.len;
      hp.style.strokeDasharray = String(len);
      hp.style.strokeDashoffset = String(len * (1 - smooth(0.7, 3.0, t)));
    }
    // subtle drift of the whole hook
    $("hook").style.transform = `translateY(${-smooth(3.6, 4.35, t) * 26}px) scale(${1 + smooth(0.15, 4.3, t) * 0.006})`;

    // SCRIPT
    const scriptO = sceneOpacity(t, 4.35, 9.35);
    setOpacity($("script"), scriptO);
    const sp = spring(t, 4.42, 1.35, 0.72);
    $("scriptCard").style.transform =
      `translateX(${(1 - sp) * 120}px) translateY(${(1 - sp) * 54}px) rotate(${(1 - sp) * -2.2}deg) scale(${0.955 + sp * 0.045 + smooth(4.8, 9.1, t) * 0.006})`;
    const spCopy = smooth(4.65, 5.5, t);
    $("script").querySelector(".display").style.transform = `translateY(${(1 - spCopy) * 50}px)`;
    $("script").querySelector(".display").style.opacity = "1";
    $("scriptRule").style.width = `${smooth(4.7, 5.4, t) * 92}px`;

    // SCORE
    const scoreO = sceneOpacity(t, 9.35, 16.75);
    setOpacity($("score"), scoreO);
    const scoreP = spring(t, 9.42, 1.15, 0.74);
    $("scoreWindow").style.transform =
      `translateY(${(1 - scoreP) * 650}px) scale(${1.04 - scoreP * 0.02 + smooth(10.4, 16.4, t) * 0.006})`;
    $("scoreImg").style.transform = `translateY(${-smooth(13.5, 16.2, t) * 236}px)`;
    $("score").querySelector(".display").style.transform = `translateY(${(1 - smooth(9.55, 10.6, t)) * 50}px)`;
    $("score").querySelector(".display").style.opacity = "1";
    const gl = smooth(9.7, 11.2, t);
    $("glare").style.opacity = (Math.sin(Math.PI * gl) * 0.5).toFixed(3);
    $("glare").style.transform = `translateX(${-180 + gl * 430}%) rotate(8deg)`;
    // LISTEN
    const listenO = sceneOpacity(t, 16.75, 24.0);
    setOpacity($("listen"), listenO);
    const lp = spring(t, 16.78, 1.3, 0.72);
    $("listenWindow").style.transform =
      `translateX(${(1 - lp) * 110}px) translateY(${(1 - lp) * 34}px) scale(${0.975 + lp * 0.025 + smooth(17.2, 23.7, t) * 0.006})`;
    $("listen").querySelector(".display").style.transform = `translateY(${(1 - smooth(16.9, 17.9, t)) * 45}px)`;
    $("listen").querySelector(".display").style.opacity = "1";
    const voiceAt = T.voice.at;
    const vt = t - voiceAt;
    const wb = $("wave").children;
    const data = window.WAVE || [];
    const voiceVisible = vt >= -0.05;
    const progress = clamp(vt / T.voice.duration);
    for (let i = 0; i < wb.length; i++) {
      const idx = clamp(Math.floor((i / wb.length) * data.length), 0, data.length - 1);
      const v = data[idx] || 0.02;
      wb[i].style.height = `${3 + v * 74}px`;
      const passed = i / wb.length <= progress;
      wb[i].style.opacity = voiceVisible ? (passed ? "0.92" : "0.28") : "0.22";
    }
    $("wavePlayhead").style.left = `${progress * 100}%`;
    $("wavePlayhead").style.opacity = voiceVisible ? "0.9" : "0";
    $("waveProgress").style.width = `${progress * 100}%`;
    $("waveTime").textContent = vt > 0 ? `${Math.min(vt, T.voice.duration).toFixed(1)}s` : "0.0s";
    // The highlight moves to line 2 when the voice says "and" (120 ms crossfade centred on it).
    const lineTwoAt = voiceAt + (T.voice.sourceLineTwo - T.voice.sourceOnset);
    $("listenLine2").style.opacity = smooth(lineTwoAt - 0.06, lineTwoAt + 0.06, t).toFixed(3);
    $("waveWrap").style.opacity = smooth(16.95, 17.5, t).toFixed(3);
    const pulse = smooth(17.2, 17.48, t) * (1 - smooth(17.48, 17.95, t));
    $("playPulse").style.opacity = pulse.toFixed(3);
    $("playPulse").style.transform = `scale(${0.55 + smooth(17.2, 17.9, t) * 0.9})`;
    $("phoneImg").style.transform = `translateY(${34 - smooth(30.5, 35.0, t) * 96}px)`;

    // REHEARSE
    const rehearseO = sceneOpacity(t, 24.0, 30.0);
    setOpacity($("rehearse"), rehearseO);
    $("rehearseFrame").style.transform = `scale(${1.035 - smooth(24.0, 29.7, t) * 0.028})`;
    const lineY = 555 + (t - 24.0) * 24;
    $("readLine").style.top = `${clamp(lineY, 330, 700)}px`;
    $("readLine").style.opacity = (smooth(24.25, 24.7, t) * (1 - smooth(29.1, 29.6, t))).toFixed(3);
    $("rehearseCopy").style.opacity = "1";
    $("rehearseCopy").style.transform = `translateY(${(1 - smooth(24.55, 25.35, t)) * 26}px)`;

    // MOBILE
    const mobileO = sceneOpacity(t, 30.0, 35.2);
    setOpacity($("mobile"), mobileO);
    const mp = spring(t, 30.02, 1.35, 0.7);
    $("phone").style.transform =
      `translateY(${(1 - mp) * 190}px) rotate(${(1 - mp) * 3.4}deg) scale(${0.96 + mp * 0.04 + smooth(30.4, 35, t) * 0.006})`;
    ["m1", "m2", "m3"].forEach((id, i) => {
      const el = $(id);
      const p = smooth(30.12 + i * 0.14, 30.82 + i * 0.14, t);
      el.style.opacity = p.toFixed(3);
      el.style.transform = `translateY(${(1 - p) * 46}px)`;
    });
    const tapP = smooth(30.2, 30.55, t) * (1 - smooth(30.55, 31.05, t));
    $("phoneTap").style.opacity = tapP.toFixed(3);
    $("phoneTap").style.transform = `translate(-50%,-50%) scale(${0.5 + smooth(30.2, 31.0, t) * 0.7})`;
    $("mobileRule").style.width = `${smooth(30.3, 31.2, t) * 600}px`;

    // END
    const endO = sceneOpacity(t, 35.2, 40.2);
    setOpacity($("end"), endO);
    const ep = smooth(35.3, 36.3, t);
    $("end").querySelector(".end-wrap").style.transform = `scale(${1 + smooth(35.4, 40, t) * 0.012})`;
    $("endLogo").style.transform = `scale(${0.86 + ep * 0.14}) rotate(${(1 - ep) * -4}deg)`;
    $("endLogo").style.opacity = "1";
    $("endWord").style.opacity = "1";
    $("endWord").style.transform = `translateY(${(1 - smooth(35.2, 35.9, t)) * 30}px)`;
    $("endTag").style.opacity = smooth(36.1, 37.0, t).toFixed(3);
    $("endUrl").style.opacity = smooth(36.7, 37.5, t).toFixed(3);
    $("endRule").style.width = `${smooth(36.2, 37.2, t) * 124}px`;
    const em = $("endMark");
    if (em && !em.dataset.len) em.dataset.len = String(em.getTotalLength());
    if (em) {
      const len = +em.dataset.len;
      em.style.strokeDasharray = String(len);
      em.style.strokeDashoffset = String(len * (1 - smooth(35.5, 36.5, t)));
    }
    const epath = $("endPath");
    if (epath && !epath.dataset.len) epath.dataset.len = String(epath.getTotalLength());
    if (epath) {
      const len = +epath.dataset.len;
      epath.style.strokeDasharray = String(len);
      epath.style.strokeDashoffset = String(len * (1 - smooth(36.1, 37.6, t)));
    }

    // red sweep at section cuts (very restrained)
    const cuts = [4.35, 9.35, 16.75, 24.0, 30.0, 35.2];
    let wipeX = 105, wipeOpacity = 0;
    for (const c of cuts) {
      const d = t - c;
      if (d >= -0.22 && d <= 0.22) {
        const p = (d + 0.22) / 0.44;
        wipeX = (-1 + 2 * p) * 105;
        wipeOpacity = 1;
      }
    }
    $("wipe").style.transform = `translateX(${wipeX}%)`;
    $("wipe").style.opacity = wipeOpacity.toFixed(3);
  };

  init();
})();
