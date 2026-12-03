(() => {
  "use strict";

  const canvas = document.getElementById("flightCanvas");
  const ctx = canvas.getContext("2d");

  function pathRoundRect(x, y, w, h, r) {
    const radius = Math.max(0, Math.min(Number(r) || 0, Math.abs(w) * 0.5, Math.abs(h) * 0.5));
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function lerpRgb(c1, c2, t) {
    return [
      Math.round(lerp(c1[0], c2[0], t)),
      Math.round(lerp(c1[1], c2[1], t)),
      Math.round(lerp(c1[2], c2[2], t))
    ];
  }

  function rgbStr(c, alpha = 1) {
    if (alpha >= 1) return `rgb(${c[0]},${c[1]},${c[2]})`;
    return `rgba(${c[0]},${c[1]},${c[2]},${alpha.toFixed(3)})`;
  }

  // =========================================================================
  // WEATHER SYSTEM (REAL WEATHER CYCLE, CERAH & HUJAN)
  // =========================================================================
  const WEATHER_PRESETS = {
    cerah: {
      id: "cerah",
      label: "CERAH",
      shortLabel: "CERAH",
      desc: "Langit Cerah & Jarak Pandang Penuh",
      overcast: 0.0,
      darkness: 0.0,
      rainCount: 0,
      rainSpeed: 0,
      rainLength: 0,
      rainAlpha: 0,
      windAngle: 0,
      windStrength: 0.15,
      turbulence: 0.0,
      mistAlpha: 0.0,
      wetRunway: false
    },
    hujan: {
      id: "hujan",
      label: "HUJAN",
      shortLabel: "HUJAN",
      desc: "Hujan Sedang • Awan Mendung Berlapis",
      overcast: 0.62,
      darkness: 0.24,
      rainCount: 280,
      rainSpeed: 640,
      rainLength: 18,
      rainAlpha: 0.46,
      windAngle: 0.14,
      windStrength: 0.36,
      turbulence: 0.10,
      mistAlpha: 0.14,
      wetRunway: true
    }
  };

  const WEATHER_MODES = [
    {
      id: "auto",
      label: "REAL WEATHER",
      shortLabel: "REAL WX",
      desc: "Siklus Otomatis: Cerah 90d & Hujan 30d / 2 Menit"
    },
    WEATHER_PRESETS.cerah,
    WEATHER_PRESETS.hujan
  ];

  let weatherIndex = 0; // Default: REAL WEATHER (Siklus Otomatis Cerah <-> Hujan)
  let realWeatherTimer = 0; // 0..120s cycle (0..90s Cerah, 90..120s Hujan -> hujan setiap 2 menit sekali selama 30 detik)
  let realWeatherWasRaining = false;
  let weatherBlend = 0.0; // 0.0 = Cerah penuh, 1.0 = Hujan penuh (transisi halus)

  function getRealWeatherTargetState() {
    const cyclePos = realWeatherTimer % 120; // Total siklus 120 detik (2 menit)
    const isRaining = cyclePos >= 90; // 90 detik cerah, 30 detik hujan (detik ke-90 s/d ke-120)
    const remainingSec = isRaining ? Math.ceil(120 - cyclePos) : Math.ceil(90 - cyclePos);
    return { isRaining, remainingSec };
  }

  function getActiveWeather() {
    const mode = WEATHER_MODES[weatherIndex];
    const c = WEATHER_PRESETS.cerah;
    const h = WEATHER_PRESETS.hujan;
    const b = Math.max(0, Math.min(1, weatherBlend));

    const effectiveRaining = mode.id === "auto" ? getRealWeatherTargetState().isRaining : mode.id === "hujan";

    if (mode.id === "auto") {
      const rw = getRealWeatherTargetState();
      return {
        id: effectiveRaining ? "hujan" : "cerah",
        modeId: "auto",
        isAuto: true,
        isRaining: rw.isRaining,
        remainingSec: rw.remainingSec,
        label: rw.isRaining ? `REAL • HUJAN (${rw.remainingSec}s)` : `REAL • CERAH (${rw.remainingSec}s)`,
        shortLabel: rw.isRaining ? `HUJAN ${rw.remainingSec}s` : `CERAH ${rw.remainingSec}s`,
        desc: rw.isRaining
          ? `Siklus Hujan Aktif • Berakhir dalam ${rw.remainingSec}d`
          : `Siklus Cerah • Hujan berikutnya dalam ${rw.remainingSec}d`,
        overcast: lerp(c.overcast, h.overcast, b),
        darkness: lerp(c.darkness, h.darkness, b),
        rainCount: Math.round(lerp(c.rainCount, h.rainCount, b)),
        rainSpeed: lerp(420, h.rainSpeed, b),
        rainLength: lerp(c.rainLength, h.rainLength, b),
        rainAlpha: lerp(c.rainAlpha, h.rainAlpha, b),
        windAngle: lerp(c.windAngle, h.windAngle, b),
        windStrength: lerp(c.windStrength, h.windStrength, b),
        turbulence: lerp(c.turbulence, h.turbulence, b),
        mistAlpha: lerp(c.mistAlpha, h.mistAlpha, b),
        wetRunway: b >= 0.45
      };
    }

    return {
      ...mode,
      modeId: mode.id,
      isAuto: false,
      isRaining: mode.id === "hujan",
      remainingSec: 0,
      overcast: lerp(c.overcast, h.overcast, b),
      darkness: lerp(c.darkness, h.darkness, b),
      rainCount: Math.round(lerp(c.rainCount, h.rainCount, b)),
      rainSpeed: lerp(420, h.rainSpeed, b),
      rainLength: lerp(c.rainLength, h.rainLength, b),
      rainAlpha: lerp(c.rainAlpha, h.rainAlpha, b),
      windAngle: lerp(c.windAngle, h.windAngle, b),
      windStrength: lerp(c.windStrength, h.windStrength, b),
      turbulence: lerp(c.turbulence, h.turbulence, b),
      mistAlpha: lerp(c.mistAlpha, h.mistAlpha, b),
      wetRunway: b >= 0.45
    };
  }

  // Rain particles with depth parallax & aircraft-relative velocity vectors
  const MAX_RAIN_DROPS = 320;
  const rainDrops = [];
  for (let i = 0; i < MAX_RAIN_DROPS; i++) {
    const depth = 0.65 + (i % 5) * 0.13; // 0.65 (far) to 1.17 (near)
    rainDrops.push({
      nx: ((i * 61.803) % 100) / 100,
      ny: ((i * 38.197) % 100) / 100,
      depth,
      relVx: 0,
      relVy: 640 * depth
    });
  }

  function updateWeatherEffects(dt) {
    const mode = WEATHER_MODES[weatherIndex];
    let targetBlend = 0.0;

    if (mode.id === "auto") {
      realWeatherTimer = (realWeatherTimer + dt) % 120;
      const rw = getRealWeatherTargetState();
      targetBlend = rw.isRaining ? 1.0 : 0.0;

      if (rw.isRaining !== realWeatherWasRaining) {
        realWeatherWasRaining = rw.isRaining;
        if (scene === "timeflight" || scene === "freeflight" || scene === "coop") {
          showStatus(
            rw.isRaining
              ? "REAL WEATHER: HUJAN TURUN SELAMA 30 DETIK — WASPADA LANDASAN BASAH!"
              : "REAL WEATHER: HUJAN REDA — LANGIT KEMBALI CERAH",
            3.2
          );
        }
      }
    } else {
      targetBlend = mode.id === "hujan" ? 1.0 : 0.0;
      realWeatherWasRaining = mode.id === "hujan";
    }

    // Smooth atmospheric transition (~2.2 seconds) between Cerah & Hujan
    const blendStep = dt / 2.2;
    if (weatherBlend < targetBlend) {
      weatherBlend = Math.min(targetBlend, weatherBlend + blendStep);
    } else if (weatherBlend > targetBlend) {
      weatherBlend = Math.max(targetBlend, weatherBlend - blendStep);
    }

    const w = getActiveWeather();
    if (w.rainCount <= 0) return;

    // Aircraft apparent velocity in screen-logical coordinates
    const activeFlight = (scene === "timeflight" || scene === "freeflight" || scene === "coop") && !state.crashed;
    const airVx = activeFlight ? state.vx * state.camZoom : 0;
    const airVy = activeFlight ? state.vy * state.camZoom : 0;

    const baseFallY = w.rainSpeed;
    const baseWindX = -Math.tan(w.windAngle) * w.rainSpeed;
    const safeW = Math.max(400, W);
    const safeH = Math.max(400, H);

    for (let i = 0; i < w.rainCount; i++) {
      const d = rainDrops[i];
      // Parallax factor makes closer drops rush past faster than distant drops
      const parallax = 0.45 + 0.55 * d.depth;
      const relVx = baseWindX * d.depth - airVx * parallax;
      const relVy = baseFallY * d.depth - airVy * parallax;

      d.relVx = relVx;
      d.relVy = relVy;

      d.nx += (relVx * dt) / safeW;
      d.ny += (relVy * dt) / safeH;

      // Wrap seamlessly across all 4 edges so high-speed flight never leaves empty gaps
      if (d.ny > 1.05) {
        d.ny -= 1.1;
        d.nx = Math.random();
      } else if (d.ny < -0.05) {
        d.ny += 1.1;
        d.nx = Math.random();
      }

      if (d.nx < -0.05) {
        d.nx += 1.1;
        d.ny = Math.random();
      } else if (d.nx > 1.05) {
        d.nx -= 1.1;
        d.ny = Math.random();
      }
    }
  }

  // =========================================================================
  // REAL-TIME DAY / NIGHT CYCLE SYSTEM (Synced to Local Device Clock)
  // =========================================================================
  const TIME_MODES = ["auto", "morning", "day", "sunset", "night"];
  let timeModeIndex = 0; // 0 = "auto" (Real-Time Clock)

  const SKY_KEYFRAMES = [
    { h: 0.0,  top: [4, 10, 26],   mid: [9, 21, 52],    hor: [18, 38, 82],    night: 1.0,  sunset: 0.0  },
    { h: 4.5,  top: [8, 16, 44],   mid: [26, 36, 82],   hor: [74, 56, 108],   night: 0.88, sunset: 0.25 },
    { h: 5.5,  top: [28, 48, 108], mid: [156, 84, 122], hor: [253, 164, 84],  night: 0.38, sunset: 0.90 },
    { h: 6.5,  top: [24, 112, 208],mid: [115, 178, 232],hor: [253, 224, 152], night: 0.04, sunset: 0.38 },
    { h: 8.5,  top: [18, 128, 224],mid: [105, 181, 239],hor: [192, 234, 254], night: 0.0,  sunset: 0.0  },
    { h: 15.5, top: [18, 128, 224],mid: [105, 181, 239],hor: [192, 234, 254], night: 0.0,  sunset: 0.0  },
    { h: 16.75,top: [28, 104, 196],mid: [176, 152, 172],hor: [253, 186, 116], night: 0.06, sunset: 0.52 },
    { h: 17.75,top: [30, 44, 114], mid: [194, 76, 56],  hor: [251, 146, 36],  night: 0.36, sunset: 1.0  },
    { h: 18.5, top: [14, 22, 64],  mid: [84, 38, 92],   hor: [204, 72, 36],   night: 0.78, sunset: 0.68 },
    { h: 19.3, top: [4, 10, 26],   mid: [9, 21, 52],    hor: [18, 38, 82],    night: 1.0,  sunset: 0.0  },
    { h: 24.0, top: [4, 10, 26],   mid: [9, 21, 52],    hor: [18, 38, 82],    night: 1.0,  sunset: 0.0  }
  ];

  function getEnvironmentLighting() {
    const mode = TIME_MODES[timeModeIndex];
    const weather = getActiveWeather();
    const now = new Date();
    let hour;
    let timeText;

    if (mode === "auto") {
      hour = now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
      const hh = String(now.getHours()).padStart(2, "0");
      const mm = String(now.getMinutes()).padStart(2, "0");
      timeText = `${hh}:${mm}`;
    } else if (mode === "morning") {
      hour = 5.75;
      timeText = "05:45";
    } else if (mode === "day") {
      hour = 12.0;
      timeText = "12:00";
    } else if (mode === "sunset") {
      hour = 17.75;
      timeText = "17:45";
    } else {
      hour = 22.5;
      timeText = "22:30";
    }

    let phaseLabel = "SIANG";
    if (hour >= 4.75 && hour < 6.5) phaseLabel = "SUBUH";
    else if (hour >= 6.5 && hour < 11.0) phaseLabel = "PAGI";
    else if (hour >= 11.0 && hour < 15.5) phaseLabel = "SIANG";
    else if (hour >= 15.5 && hour < 18.6) phaseLabel = "SORE";
    else phaseLabel = "MALAM";

    let k0 = SKY_KEYFRAMES[0];
    let k1 = SKY_KEYFRAMES[SKY_KEYFRAMES.length - 1];
    for (let i = 0; i < SKY_KEYFRAMES.length - 1; i++) {
      if (hour >= SKY_KEYFRAMES[i].h && hour <= SKY_KEYFRAMES[i + 1].h) {
        k0 = SKY_KEYFRAMES[i];
        k1 = SKY_KEYFRAMES[i + 1];
        break;
      }
    }

    const span = Math.max(0.0001, k1.h - k0.h);
    const t = Math.max(0, Math.min(1, (hour - k0.h) / span));

    const baseNight = lerp(k0.night, k1.night, t);
    const baseSunset = lerp(k0.sunset, k1.sunset, t);
    const dawn = (hour >= 4.5 && hour <= 7.0 ? Math.sin(((hour - 4.5) / 2.5) * Math.PI) : 0) * (1 - weather.overcast * 0.75);
    const dusk = (hour >= 16.5 && hour <= 19.0 ? Math.sin(((hour - 16.5) / 2.5) * Math.PI) : 0) * (1 - weather.overcast * 0.75);

    // Realistic Overcast Sky Palette Blending based on Weather
    let topCol = lerpRgb(k0.top, k1.top, t);
    let midCol = lerpRgb(k0.mid, k1.mid, t);
    let horCol = lerpRgb(k0.hor, k1.hor, t);

    if (weather.overcast > 0) {
      const overcastTop = lerpRgb([72, 86, 106], [10, 16, 28], baseNight);
      const overcastMid = lerpRgb([112, 128, 148], [18, 28, 44], baseNight);
      const overcastHor = lerpRgb([152, 168, 186], [26, 38, 56], baseNight);

      topCol = lerpRgb(topCol, overcastTop, weather.overcast);
      midCol = lerpRgb(midCol, overcastMid, weather.overcast);
      horCol = lerpRgb(horCol, overcastHor, weather.overcast);

      const rainDark = [12, 18, 30];
      const darkFactor = weather.darkness * (1 - baseNight * 0.55);
      topCol = lerpRgb(topCol, rainDark, darkFactor * 0.85);
      midCol = lerpRgb(midCol, rainDark, darkFactor * 0.75);
      horCol = lerpRgb(horCol, [24, 34, 50], darkFactor * 0.65);
    }

    // Effective low-light factor (turns on runway lights, tower beacons, city windows, aircraft spotlight during rain)
    const effectiveLowLight = Math.min(1, Math.max(baseNight, weather.overcast * 0.68));

    return {
      mode,
      weather,
      hour,
      timeText,
      phaseLabel,
      top: topCol,
      mid: midCol,
      hor: horCol,
      night: baseNight,
      lowLight: effectiveLowLight,
      sunset: baseSunset * (1 - weather.overcast * 0.8),
      dawn,
      dusk,
      overcast: weather.overcast
    };
  }

  // Twinkling Starfield for Clear Night, Dusk & Pre-Dawn
  const stars = [];
  for (let i = 0; i < 120; i++) {
    stars.push({
      nx: ((i * 73.13) % 100) / 100,
      ny: ((i * 39.71) % 62) / 100,
      size: 0.9 + (i % 3) * 0.65,
      twinkleSpeed: 1.5 + (i % 5) * 0.7,
      phase: i * 1.9
    });
  }

  // Responsive Fullscreen Logical Viewport (Landscape & Portrait)
  let W = 1280;
  let H = 720;
  let uiScale = 1;
  let isPortrait = false;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const winW = Math.max(1, window.innerWidth);
    const winH = Math.max(1, window.innerHeight);

    canvas.width = Math.floor(winW * dpr);
    canvas.height = Math.floor(winH * dpr);

    isPortrait = winH > winW;
    uiScale = isPortrait
      ? Math.max(0.55, Math.min(winW / 540, winH / 900))
      : Math.max(0.6, Math.min(winW / 1060, winH / 600));

    W = winW / uiScale;
    H = winH / uiScale;
  }

  window.addEventListener("resize", resize);
  window.addEventListener("orientationchange", () => setTimeout(resize, 60));
  resize();

  function screenToWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left) / uiScale,
      y: (clientY - rect.top) / uiScale
    };
  }

  function toggleFullscreen() {
    try {
      const doc = document;
      const el = doc.documentElement;
      if (!doc.fullscreenElement && !doc.webkitFullscreenElement) {
        if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
        else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
      } else {
        if (doc.exitFullscreen) doc.exitFullscreen().catch(() => {});
        else if (doc.webkitExitFullscreen) doc.webkitExitFullscreen();
      }
    } catch (_) {
      // Ignore if restricted by container
    }
  }

  // =========================================================================
  // SYNTHESIZED JET ENGINE + RAIN AMBIENCE + PROCEDURAL AVIATION BGM (Web Audio)
  // =========================================================================
  const BGM_VOL_KEY = "theflight2d_aero_bgm_vol";
  let savedBgmVol = Number(localStorage.getItem(BGM_VOL_KEY));
  if (!Number.isFinite(savedBgmVol) || savedBgmVol < 0 || savedBgmVol > 1) {
    savedBgmVol = 0.6; // Default 60% BGM volume
  }

  const audio = {
    ctx: null,
    osc1: null,
    osc2: null,
    gain: null,
    filter: null,
    rainGain: null,
    rainFilter: null,
    bgmBus: null,
    bgmMasterGain: null,
    bgmVolume: savedBgmVol,
    bgmNextNoteTime: 0,
    bgmStep: 0,
    bgmPulse: 0,
    muted: false,
    initialized: false
  };

  // Uplifting Sky-Flight BGM Score (Dmaj9 -> Bm9 -> Gmaj9 -> A13sus4/A7 @ 102 BPM)
  const BGM_CHORDS = [
    {
      bass: 73.42, // D2
      pad: [146.83, 185.0, 220.0, 277.18, 329.63], // D3 F#3 A3 C#4 E4
      arp: [293.66, 369.99, 440.0, 659.25, 587.33, 440.0, 369.99, 329.63]
    },
    {
      bass: 61.74, // B1
      pad: [123.47, 146.83, 185.0, 220.0, 277.18], // B2 D3 F#3 A3 C#4
      arp: [246.94, 293.66, 369.99, 554.37, 493.88, 369.99, 293.66, 277.18]
    },
    {
      bass: 98.0, // G2
      pad: [146.83, 185.0, 220.0, 246.94, 329.63], // D3 F#3 A3 B3 E4
      arp: [196.0, 246.94, 293.66, 440.0, 369.99, 293.66, 246.94, 220.0]
    },
    {
      bass: 55.0, // A1
      pad: [138.59, 164.81, 196.0, 246.94, 293.66], // C#3 E3 G3 B3 D4
      arp: [220.0, 293.66, 329.63, 493.88, 440.0, 329.63, 277.18, 246.94]
    }
  ];

  // Expressive Sky-Flight Lead Melody (64 eighth-note steps = 8 bars)
  const BGM_LEAD = {
    0:  { freq: 659.25, dur: 0.85 }, // E5
    3:  { freq: 587.33, dur: 0.45 }, // D5
    5:  { freq: 554.37, dur: 0.55 }, // C#5
    8:  { freq: 440.00, dur: 1.10 }, // A4
    16: { freq: 587.33, dur: 0.85 }, // D5
    19: { freq: 554.37, dur: 0.45 }, // C#5
    21: { freq: 493.88, dur: 0.55 }, // B4
    24: { freq: 369.99, dur: 1.15 }, // F#4
    32: { freq: 493.88, dur: 0.80 }, // B4
    35: { freq: 554.37, dur: 0.45 }, // C#5
    37: { freq: 587.33, dur: 0.55 }, // D5
    40: { freq: 659.25, dur: 0.90 }, // E5
    44: { freq: 739.99, dur: 0.85 }, // F#5
    48: { freq: 659.25, dur: 1.00 }, // E5
    52: { freq: 554.37, dur: 0.55 }, // C#5
    54: { freq: 587.33, dur: 0.55 }, // D5
    56: { freq: 659.25, dur: 1.35 }  // E5
  };

  function setBgmVolume(vol) {
    const clamped = Math.max(0, Math.min(1, Number(vol) || 0));
    audio.bgmVolume = Math.round(clamped * 100) / 100;
    try {
      localStorage.setItem(BGM_VOL_KEY, String(audio.bgmVolume));
    } catch (_) {
      // Ignore storage errors
    }

    if (audio.initialized && audio.ctx && audio.bgmMasterGain) {
      const now = audio.ctx.currentTime;
      const targetGain = audio.bgmVolume <= 0.005 ? 0.0001 : audio.bgmVolume * 0.90;
      audio.bgmMasterGain.gain.setTargetAtTime(targetGain, now, 0.035);
    }
  }

  function initAudio() {
    if (audio.initialized) {
      if (audio.ctx && audio.ctx.state === "suspended") {
        audio.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const actx = new AudioCtx();
      const osc1 = actx.createOscillator();
      const osc2 = actx.createOscillator();
      const filter = actx.createBiquadFilter();
      const gain = actx.createGain();

      osc1.type = "sawtooth";
      osc2.type = "triangle";
      osc1.frequency.value = 48;
      osc2.frequency.value = 110;

      filter.type = "lowpass";
      filter.frequency.value = 220;
      filter.Q.value = 2.4;

      gain.gain.value = 0.0001;

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(actx.destination);

      osc1.start();
      osc2.start();

      // Continuous Rain Ambience Noise Loop
      const bufSize = actx.sampleRate * 2;
      const noiseBuf = actx.createBuffer(1, bufSize, actx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const noiseSrc = actx.createBufferSource();
      noiseSrc.buffer = noiseBuf;
      noiseSrc.loop = true;

      const rainFilter = actx.createBiquadFilter();
      rainFilter.type = "bandpass";
      rainFilter.frequency.value = 950;
      rainFilter.Q.value = 0.65;

      const rainGain = actx.createGain();
      rainGain.gain.value = 0.0001;

      noiseSrc.connect(rainFilter);
      rainFilter.connect(rainGain);
      rainGain.connect(actx.destination);
      noiseSrc.start();

      // BGM Master Bus + Warm Lowpass + Atmospheric Echo Delay
      const bgmBus = actx.createGain();
      bgmBus.gain.value = 1.0;

      const bgmWarmFilter = actx.createBiquadFilter();
      bgmWarmFilter.type = "lowpass";
      bgmWarmFilter.frequency.value = 3400;
      bgmWarmFilter.Q.value = 0.5;

      const bgmMasterGain = actx.createGain();
      bgmMasterGain.gain.value = audio.bgmVolume <= 0.005 ? 0.0001 : audio.bgmVolume * 0.90;

      // Subtle Echo Delay Send for Lush Sky Space
      const delayNode = actx.createDelay(1.0);
      delayNode.delayTime.value = 0.44;
      const delayFilter = actx.createBiquadFilter();
      delayFilter.type = "lowpass";
      delayFilter.frequency.value = 1450;
      const delayFeedback = actx.createGain();
      delayFeedback.gain.value = 0.32;
      const delayWet = actx.createGain();
      delayWet.gain.value = 0.24;

      bgmBus.connect(bgmWarmFilter);
      bgmBus.connect(delayNode);
      delayNode.connect(delayFilter);
      delayFilter.connect(delayFeedback);
      delayFeedback.connect(delayNode);
      delayFilter.connect(delayWet);
      delayWet.connect(bgmWarmFilter);

      bgmWarmFilter.connect(bgmMasterGain);
      bgmMasterGain.connect(actx.destination);

      audio.ctx = actx;
      audio.osc1 = osc1;
      audio.osc2 = osc2;
      audio.filter = filter;
      audio.gain = gain;
      audio.rainGain = rainGain;
      audio.rainFilter = rainFilter;
      audio.bgmBus = bgmBus;
      audio.bgmMasterGain = bgmMasterGain;
      audio.bgmNextNoteTime = actx.currentTime + 0.06;
      audio.bgmStep = 0;
      audio.initialized = true;
    } catch (_) {
      // Ignore if audio blocked
    }
  }

  function playBgmTone(freq, startTime, duration, type, peakGain, slideTo = null) {
    if (!audio.ctx || !audio.bgmBus) return;
    const actx = audio.ctx;
    const osc = actx.createOscillator();
    const envGain = actx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, startTime + duration);
    }

    const attack = Math.min(0.04, duration * 0.2);
    const release = Math.max(0.06, duration * 0.65);

    envGain.gain.setValueAtTime(0.0001, startTime);
    envGain.gain.linearRampToValueAtTime(peakGain, startTime + attack);
    envGain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration + release);

    osc.connect(envGain);
    envGain.connect(audio.bgmBus);

    osc.start(startTime);
    osc.stop(startTime + duration + release + 0.03);
    osc.onended = () => {
      try {
        osc.disconnect();
        envGain.disconnect();
      } catch (_) {}
    };
  }

  function updateBgmScheduler(dt) {
    if (audio.bgmPulse > 0) {
      audio.bgmPulse = Math.max(0, audio.bgmPulse - dt * 3.5);
    }

    if (!audio.initialized || !audio.ctx || !audio.bgmBus) return;
    if (audio.ctx.state !== "running") return;

    const actx = audio.ctx;
    const stepDur = 60 / 102 / 2; // 102 BPM eighth-note step (~0.294s)

    // Prevent catch-up burst if browser tab was backgrounded
    if (audio.bgmNextNoteTime < actx.currentTime - 0.25) {
      audio.bgmNextNoteTime = actx.currentTime + 0.04;
    }

    while (audio.bgmNextNoteTime < actx.currentTime + 0.16) {
      const t = audio.bgmNextNoteTime;
      const step = audio.bgmStep % 64;
      const chordIdx = Math.floor(step / 16) % BGM_CHORDS.length;
      const stepInChord = step % 16;
      const chord = BGM_CHORDS[chordIdx];

      if (audio.bgmVolume > 0.005) {
        // 1. Warm Chord Pad at start of each 2-bar chord
        if (stepInChord === 0) {
          audio.bgmPulse = 1.0;
          const padDur = stepDur * 14.5;
          for (let i = 0; i < chord.pad.length; i++) {
            playBgmTone(chord.pad[i], t, padDur, "triangle", 0.045);
          }
        }

        // 2. Smooth Sub-Bass Pulse (beats 1, 2.5, 3, 4.5)
        if (stepInChord === 0 || stepInChord === 3 || stepInChord === 8 || stepInChord === 11) {
          if (stepInChord === 8) audio.bgmPulse = Math.max(audio.bgmPulse, 0.72);
          const bassDur = stepInChord === 0 || stepInChord === 8 ? stepDur * 2.4 : stepDur * 1.6;
          playBgmTone(chord.bass, t, bassDur, "sine", 0.16);
        }

        // 3. Sky Arpeggio Pluck (gentle eighth-note shimmer)
        const arpFreq = chord.arp[step % chord.arp.length];
        const arpAccent = step % 2 === 0 ? 0.068 : 0.044;
        playBgmTone(arpFreq, t, stepDur * 0.85, "sine", arpAccent);

        // 4. Expressive Lead Melody
        const leadNote = BGM_LEAD[step];
        if (leadNote) {
          audio.bgmPulse = Math.max(audio.bgmPulse, 0.85);
          playBgmTone(leadNote.freq, t, leadNote.dur, "triangle", 0.072);
          playBgmTone(leadNote.freq * 2, t, leadNote.dur * 0.7, "sine", 0.018);
        }
      }

      audio.bgmNextNoteTime += stepDur;
      audio.bgmStep = (audio.bgmStep + 1) % 64;
    }
  }

  function updateAudio(engineOn, rpmRatio) {
    if (!audio.initialized || !audio.ctx) return;
    const now = audio.ctx.currentTime;
    const w = getActiveWeather();

    if (audio.muted) {
      audio.gain.gain.setTargetAtTime(0.0001, now, 0.08);
      if (audio.rainGain) audio.rainGain.gain.setTargetAtTime(0.0001, now, 0.08);
      if (audio.bgmMasterGain) audio.bgmMasterGain.gain.setTargetAtTime(0.0001, now, 0.08);
      return;
    } else if (audio.bgmMasterGain) {
      const targetBgm = audio.bgmVolume <= 0.005 ? 0.0001 : audio.bgmVolume * 0.90;
      audio.bgmMasterGain.gain.setTargetAtTime(targetBgm, now, 0.08);
    }

    // Rain ambience scales subtly with aircraft airspeed & weather transition (3x volume boost)
    if (audio.rainGain && audio.rainFilter) {
      if (w.rainCount > 0) {
        const speedBoost = Math.min(1, state.airspeedKts / 200);
        const intensity = Math.max(0.15, Math.min(1, weatherBlend));
        const targetRainVol = (0.072 + speedBoost * 0.054) * intensity;
        const targetFreq = 860 + speedBoost * 420;
        audio.rainFilter.frequency.setTargetAtTime(targetFreq, now, 0.12);
        audio.rainGain.gain.setTargetAtTime(targetRainVol, now, 0.12);
      } else {
        audio.rainGain.gain.setTargetAtTime(0.0001, now, 0.12);
      }
    }

    if (!engineOn) {
      audio.gain.gain.setTargetAtTime(0.0001, now, 0.08);
      return;
    }
    const baseFreq = 44 + rpmRatio * 74;
    audio.osc1.frequency.setTargetAtTime(baseFreq, now, 0.06);
    audio.osc2.frequency.setTargetAtTime(baseFreq * 2.25, now, 0.06);
    audio.filter.frequency.setTargetAtTime(190 + rpmRatio * 460, now, 0.08);
    audio.gain.gain.setTargetAtTime(0.084 + rpmRatio * 0.174, now, 0.08);
  }

  // Persistence for Time Flight best record
  const BEST_KEY = "theflight2d_aero_best_sec";
  let bestTime = Number(localStorage.getItem(BEST_KEY));
  if (!Number.isFinite(bestTime) || bestTime <= 0) bestTime = null;

  // =========================================================================
  // ONLINE LEADERBOARD SYSTEM (Firebase Realtime Database + Offline Queue)
  // =========================================================================
  const FIREBASE_DB_URL = "https://the-flight-2d-dbba3-default-rtdb.asia-southeast1.firebasedatabase.app";
  const PILOT_NAME_KEY = "theflight2d_pilot_callsign";
  const PILOT_ID_KEY = "theflight2d_pilot_id";
  const PENDING_SCORE_KEY = "theflight2d_pending_lb_score";

  function sanitizeCallsign(raw) {
    const cleaned = String(raw || "")
      .replace(/[^a-zA-Z0-9 _.-]/g, "")
      .trim()
      .toUpperCase()
      .slice(0, 14);
    return cleaned.length >= 2 ? cleaned : "KURIZU";
  }

  let pilotCallsign = sanitizeCallsign(localStorage.getItem(PILOT_NAME_KEY) || "KURIZU");
  try {
    localStorage.setItem(PILOT_NAME_KEY, pilotCallsign);
  } catch (_) {}

  let pilotDeviceId = localStorage.getItem(PILOT_ID_KEY);
  if (!pilotDeviceId || !/^[a-zA-Z0-9_-]{6,32}$/.test(pilotDeviceId)) {
    pilotDeviceId = "pilot_" + Math.random().toString(36).slice(2, 10) + "_" + Date.now().toString(36).slice(-4);
    try {
      localStorage.setItem(PILOT_ID_KEY, pilotDeviceId);
    } catch (_) {}
  }

  function setPilotCallsign(newName) {
    pilotCallsign = sanitizeCallsign(newName);
    try {
      localStorage.setItem(PILOT_NAME_KEY, pilotCallsign);
    } catch (_) {}
  }

  function promptPilotCallsign() {
    try {
      const input = window.prompt("Masukkan Nama / Callsign Pilot (2-14 karakter):", pilotCallsign);
      if (input !== null) {
        setPilotCallsign(input);
        showStatus(`CALLSIGN PILOT: ${pilotCallsign}`, 2.5);
        // If player already has a best score, re-sync with updated callsign
        if (bestTime !== null && bestTime >= 45) {
          const w = getActiveWeather();
          submitLeaderboardScore(bestTime, w.id === "hujan" ? "HUJAN" : "CERAH", state.landingRating || "SMOOTH");
        }
      }
    } catch (_) {}
  }

  const leaderboardState = {
    open: false,
    entries: [],
    loading: false,
    error: "",
    statusText: "",
    lastSubmitOk: false,
    lastUpdated: 0
  };

  function getPendingScore() {
    try {
      const raw = localStorage.getItem(PENDING_SCORE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.time === "number" && parsed.time >= 45 && parsed.time <= 3600) {
        return parsed;
      }
    } catch (_) {}
    return null;
  }

  function savePendingScore(payload) {
    try {
      localStorage.setItem(PENDING_SCORE_KEY, JSON.stringify(payload));
    } catch (_) {}
  }

  function clearPendingScore() {
    try {
      localStorage.removeItem(PENDING_SCORE_KEY);
    } catch (_) {}
  }

  async function fetchLeaderboard(force = false) {
    const now = Date.now();
    if (!force && leaderboardState.loading) return;
    if (!force && now - leaderboardState.lastUpdated < 8000 && leaderboardState.entries.length > 0) {
      return;
    }

    leaderboardState.loading = true;
    leaderboardState.error = "";

    try {
      const url = `${FIREBASE_DB_URL}/leaderboard.json?orderBy=%22time%22&limitToFirst=15`;
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = await res.json();
      const list = [];

      if (data && typeof data === "object") {
        for (const [id, item] of Object.entries(data)) {
          if (!item || typeof item.time !== "number") continue;
          if (item.time < 45 || item.time > 3600) continue;
          list.push({
            id,
            name: sanitizeCallsign(item.name || "PILOT"),
            time: Math.round(item.time),
            weather: String(item.weather || "CERAH").toUpperCase().slice(0, 10),
            rating: String(item.rating || "LANDED").slice(0, 24),
            updatedAt: Number(item.updatedAt || 0)
          });
        }
      }

      list.sort((a, b) => a.time - b.time || a.updatedAt - b.updatedAt);
      leaderboardState.entries = list.slice(0, 10);
      leaderboardState.lastUpdated = Date.now();
      leaderboardState.error = "";
    } catch (err) {
      const msg = err && err.message ? err.message : String(err);
      leaderboardState.error = `Gagal memuat (${msg})`;
    } finally {
      leaderboardState.loading = false;
    }
  }

  async function submitLeaderboardScore(timeSec, weatherTag, ratingText) {
    const cleanTime = Math.round(Number(timeSec) || 0);
    if (cleanTime < 45 || cleanTime > 3600) {
      leaderboardState.statusText = "Skor di luar batas validasi (<45s)";
      leaderboardState.lastSubmitOk = false;
      return;
    }

    const payload = {
      name: pilotCallsign,
      time: cleanTime,
      weather: String(weatherTag || "CERAH").toUpperCase().slice(0, 10),
      rating: String(ratingText || "SMOOTH").slice(0, 24),
      updatedAt: Date.now()
    };

    leaderboardState.statusText = "Mengirim skor ke Leaderboard...";
    leaderboardState.lastSubmitOk = false;

    try {
      // Check existing entry for this pilotDeviceId so we only overwrite if faster
      const checkUrl = `${FIREBASE_DB_URL}/leaderboard/${encodeURIComponent(pilotDeviceId)}.json`;
      const existingRes = await fetch(checkUrl, { cache: "no-store" });
      if (existingRes.ok) {
        const existing = await existingRes.json();
        if (existing && typeof existing.time === "number" && existing.time < cleanTime) {
          leaderboardState.statusText = `Rekor terbaikmu tetap ${existing.time}s`;
          leaderboardState.lastSubmitOk = true;
          clearPendingScore();
          await fetchLeaderboard(true);
          return;
        }
      }

      const putRes = await fetch(checkUrl, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (!putRes.ok) {
        throw new Error(`HTTP ${putRes.status}`);
      }

      clearPendingScore();
      leaderboardState.statusText = "Terkirim ke Leaderboard Online!";
      leaderboardState.lastSubmitOk = true;
      await fetchLeaderboard(true);
    } catch (_) {
      savePendingScore(payload);
      leaderboardState.statusText = "Offline — skor disimpan & siap dikirim";
      leaderboardState.lastSubmitOk = false;
    }
  }

  // Try syncing any pending offline score on startup
  const initialPending = getPendingScore();
  if (initialPending) {
    submitLeaderboardScore(initialPending.time, initialPending.weather, initialPending.rating);
  } else {
    fetchLeaderboard(true);
  }

  function getPilotRankById(id, name) {
    const idx = leaderboardState.entries.findIndex((item) => {
      if (id && item.id === id) return true;
      if (name && item.name === sanitizeCallsign(name)) return true;
      return false;
    });
    return idx >= 0 && idx < 10 ? idx + 1 : null;
  }

  function getRankStyle(rank) {
    if (rank === 1) {
      return { tag: "#1", color: "#facc15", badgeBg: "rgba(250, 204, 21, 0.28)" };
    }
    if (rank === 2) {
      return { tag: "#2", color: "#e2e8f0", badgeBg: "rgba(226, 232, 240, 0.25)" };
    }
    if (rank === 3) {
      return { tag: "#3", color: "#fb923c", badgeBg: "rgba(251, 146, 60, 0.28)" };
    }
    if (rank && rank <= 10) {
      return { tag: `#${rank}`, color: "#7dd3fc", badgeBg: "rgba(125, 211, 252, 0.24)" };
    }
    return { tag: null, color: "#ffffff", badgeBg: null };
  }

  // =========================================================================
  // ONLINE CO-OP MULTIPLAYER SYSTEM (TANPA ROOM CODE • MAKSIMAL 4 PLAYER)
  // Terintegrasi langsung dengan Firebase Realtime Database + SSE Watchdog
  // + Kinematic Trajectory Prediction & Critically-Damped Spring
  // =========================================================================
  const COOP_DEFAULT_CONFIG = {
    dbUrl: FIREBASE_DB_URL,
    slots: ["1", "2", "3", "4"],
    timeoutMs: 15000,         // 15 detik tanpa update = dianggap DC / keluar
    lobbySyncMs: 450,         // Interval kirim data saat di lobby (ms)
    flightSyncMs: 85,         // Interval kirim data saat terbang aktif (ms)
    fallbackPollMs: 180,      // Cadangan jika SSE terputus di jaringan seluler
    sseSilenceTimeoutMs: 2800 // Watchdog reconnect jika SSE diam > 2.8 detik
  };

  class CoopRoomManager {
    constructor(customConfig = {}) {
      this.config = Object.assign({}, COOP_DEFAULT_CONFIG, customConfig);
      this.roomId = null;
      this.mySlot = null;
      this.myPlayer = null;
      this.isFlying = false;
      this.serverOffset = 0;

      this._pushTimer = null;
      this._pollTimer = null;
      this._eventSource = null;
      this._lastSseEventAt = 0;
      this._sseConnectingAt = 0;
      this._getLocalState = null;
      this._onPlayersUpdate = null;
      this._onDisconnect = null;
      this._isSyncing = false;
      this._inFlightPush = false;
      this._queuedPush = false;

      if (typeof window !== "undefined") {
        window.addEventListener("beforeunload", () => {
          this.leaveRoom(true);
        });
      }
    }

    getServerNow() {
      return Date.now() + this.serverOffset;
    }

    async getOpenRooms() {
      const res = await fetch(`${this.config.dbUrl}/rooms.json`, { cache: "no-store" });
      if (!res.ok) throw new Error("Gagal mengambil daftar room dari Firebase");

      const roomsData = await res.json();
      if (!roomsData) return [];

      const now = this.getServerNow();
      const openRooms = [];

      for (const [roomId, room] of Object.entries(roomsData)) {
        if (!room || typeof room !== "object") continue;

        const players = room.players || {};
        const activePlayers = {};
        const emptySlots = [];

        for (const slot of this.config.slots) {
          const p = players[slot];
          if (p && p.id && p.lastSeen && (now - p.lastSeen) < this.config.timeoutMs) {
            activePlayers[slot] = p;
          } else {
            emptySlots.push(slot);
          }
        }

        const activeCount = Object.keys(activePlayers).length;

        // Auto-hapus room kosong (tunggu > 8 detik agar room baru tidak terhapus)
        if (activeCount === 0) {
          const createdAt = typeof room.createdAt === "number" ? room.createdAt : 0;
          if (now - createdAt > 8000) {
            fetch(`${this.config.dbUrl}/rooms/${encodeURIComponent(roomId)}.json`, { method: "DELETE" }).catch(() => {});
          }
          continue;
        }

        if (emptySlots.length > 0) {
          openRooms.push({
            roomId,
            title: room.title || "Co-op Flight",
            status: room.status || "waiting",
            playerCount: activeCount,
            maxPlayers: this.config.slots.length,
            emptySlots,
            players: activePlayers
          });
        }
      }

      openRooms.sort((a, b) => b.playerCount - a.playerCount);
      return openRooms;
    }

    async _claimSlot(roomId, slot, playerProfile) {
      const slotUrl = `${this.config.dbUrl}/rooms/${encodeURIComponent(roomId)}/players/${encodeURIComponent(slot)}.json`;
      const payload = Object.assign({}, playerProfile, {
        id: playerProfile.id,
        name: playerProfile.name || `Pilot_${slot}`,
        slot: slot,
        joinedAt: { ".sv": "timestamp" },
        lastSeen: { ".sv": "timestamp" }
      });

      const writeRes = await fetch(slotUrl, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (!writeRes.ok) return false;

      const writtenData = await writeRes.json();
      if (writtenData && typeof writtenData.lastSeen === "number") {
        this.serverOffset = writtenData.lastSeen - Date.now();
      }

      const verifyRes = await fetch(slotUrl, { cache: "no-store" });
      if (!verifyRes.ok) return false;

      const currentSlotData = await verifyRes.json();
      if (!currentSlotData || currentSlotData.id !== playerProfile.id) {
        return false;
      }
      if (typeof currentSlotData.lastSeen === "number") {
        this.serverOffset = currentSlotData.lastSeen - Date.now();
      }

      this.roomId = roomId;
      this.mySlot = slot;
      this.myPlayer = currentSlotData;
      return true;
    }

    async joinRoom(roomId, playerProfile) {
      if (!playerProfile || !playerProfile.id) {
        throw new Error("playerProfile.id wajib diisi!");
      }

      if (this.roomId) {
        await this.leaveRoom();
      }

      const res = await fetch(`${this.config.dbUrl}/rooms/${encodeURIComponent(roomId)}.json`, { cache: "no-store" });
      const room = await res.json();
      if (!room) return { ok: false, reason: "ROOM_NOT_FOUND" };

      const players = room.players || {};
      const now = this.getServerNow();

      for (const slot of this.config.slots) {
        const p = players[slot];
        const isOccupied = p && p.id && p.lastSeen && (now - p.lastSeen) < this.config.timeoutMs;
        if (!isOccupied) {
          const claimed = await this._claimSlot(roomId, slot, playerProfile);
          if (claimed) {
            return { ok: true, roomId, slot, title: room.title || "Co-op Flight" };
          }
        }
      }

      return { ok: false, reason: "ROOM_FULL" };
    }

    async createRoom(playerProfile, customTitle = "") {
      if (!playerProfile || !playerProfile.id) {
        throw new Error("playerProfile.id wajib diisi!");
      }

      if (this.roomId) {
        await this.leaveRoom();
      }

      const title = customTitle.trim() || `Room ${playerProfile.name || "Pilot"}`;
      const createRes = await fetch(`${this.config.dbUrl}/rooms.json`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          maxPlayers: this.config.slots.length,
          status: "waiting",
          createdAt: { ".sv": "timestamp" }
        })
      });

      if (!createRes.ok) {
        throw new Error("Gagal membuat room baru di Firebase");
      }

      const { name: newRoomId } = await createRes.json();
      const claimed = await this._claimSlot(newRoomId, "1", playerProfile);

      if (!claimed) {
        return { ok: false, reason: "CLAIM_FAILED" };
      }

      return { ok: true, roomId: newRoomId, slot: "1", title };
    }

    async quickJoin(playerProfile) {
      const openRooms = await this.getOpenRooms();

      for (const room of openRooms) {
        const result = await this.joinRoom(room.roomId, playerProfile);
        if (result.ok) return result;
      }

      return await this.createRoom(playerProfile);
    }

    startSync({ getLocalState, onPlayersUpdate, onDisconnect } = {}) {
      if (!this.roomId || !this.mySlot || !this.myPlayer) {
        throw new Error("Belum masuk ke room mana pun!");
      }

      this.stopSync();
      this._getLocalState = typeof getLocalState === "function" ? getLocalState : () => ({});
      this._onPlayersUpdate = typeof onPlayersUpdate === "function" ? onPlayersUpdate : () => {};
      this._onDisconnect = typeof onDisconnect === "function" ? onDisconnect : () => {};
      this._isSyncing = true;

      this._startSSEListener();
      this._schedulePushLoop();
      this._pushMyState(true);
    }

    setFlightMode(isFlying) {
      const changed = this.isFlying !== Boolean(isFlying);
      this.isFlying = Boolean(isFlying);
      if (changed && this._isSyncing) {
        this._schedulePushLoop();
      }
    }

    _schedulePushLoop() {
      if (this._pushTimer) {
        clearInterval(this._pushTimer);
        this._pushTimer = null;
      }
      const interval = this.isFlying ? this.config.flightSyncMs : this.config.lobbySyncMs;
      this._pushTimer = setInterval(() => this._pushMyState(false), interval);
    }

    async _pushMyState(urgent = false) {
      if (!this._isSyncing || !this.roomId || !this.mySlot) return;
      if (this._inFlightPush) {
        if (urgent) this._queuedPush = true;
        return;
      }
      this._inFlightPush = true;

      try {
        const dynamicState = this._getLocalState() || {};
        const payload = Object.assign({}, dynamicState, {
          id: this.myPlayer.id,
          name: this.myPlayer.name,
          slot: this.mySlot,
          lastSeen: { ".sv": "timestamp" }
        });

        const url = `${this.config.dbUrl}/rooms/${encodeURIComponent(this.roomId)}/players/${encodeURIComponent(this.mySlot)}.json`;
        const res = await fetch(url, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });

        if (!res.ok) {
          this.stopSync();
          this.roomId = null;
          this.mySlot = null;
          if (this._onDisconnect) this._onDisconnect("SLOT_LOST");
        }
      } catch (_) {
        // Abaikan error jaringan sementara; coba lagi pada tick berikutnya
      } finally {
        this._inFlightPush = false;
        if (this._queuedPush && this._isSyncing) {
          this._queuedPush = false;
          this._pushMyState(false);
        }
      }
    }

    _startFallbackPolling(playersUrl, handleSnapshot) {
      if (this._pollTimer || !this._isSyncing) return;
      this._pollTimer = setInterval(async () => {
        if (!this._isSyncing) return;
        try {
          const r = await fetch(playersUrl, { cache: "no-store" });
          if (r.ok) handleSnapshot(await r.json());
        } catch (_) {}
      }, this.config.fallbackPollMs);
    }

    _startSSEListener() {
      if (this._eventSource) {
        try {
          this._eventSource.close();
        } catch (_) {}
        this._eventSource = null;
      }

      const playersUrl = `${this.config.dbUrl}/rooms/${encodeURIComponent(this.roomId)}/players.json`;

      const handleSnapshot = (rawPlayers) => {
        const playersObj = rawPlayers || {};
        const now = this.getServerNow();
        const activeList = [];

        for (const slot of this.config.slots) {
          const p = playersObj[slot];
          if (p && p.id && p.lastSeen && (now - p.lastSeen) < this.config.timeoutMs) {
            activeList.push(Object.assign({}, p, {
              slot,
              isMe: this.myPlayer && p.id === this.myPlayer.id
            }));
          }
        }

        if (this._onPlayersUpdate) {
          this._onPlayersUpdate(activeList);
        }
      };

      this._handleSnapshotFn = handleSnapshot;
      this._playersUrl = playersUrl;

      if (typeof EventSource !== "undefined") {
        let cache = {};
        const nowMs = performance.now();
        this._sseConnectingAt = nowMs;
        this._lastSseEventAt = nowMs;

        const es = new EventSource(playersUrl);
        this._eventSource = es;

        es.onopen = () => {
          this._lastSseEventAt = performance.now();
        };

        const applySSE = (event) => {
          this._lastSseEventAt = performance.now();
          try {
            const parsed = JSON.parse(event.data);
            if (!parsed) return;
            const { path, data } = parsed;
            const isPatch = event.type === "patch";

            if (path === "/") {
              if (isPatch && data && typeof data === "object") {
                for (const [k, v] of Object.entries(data)) {
                  if (v === null) {
                    delete cache[k];
                  } else if (typeof v === "object" && !Array.isArray(v)) {
                    cache[k] = Object.assign({}, cache[k] || {}, v);
                  } else {
                    cache[k] = v;
                  }
                }
              } else {
                cache = (data && typeof data === "object") ? data : {};
              }
            } else {
              const parts = path.split("/").filter(Boolean);
              if (parts.length === 1) {
                if (data === null) {
                  delete cache[parts[0]];
                } else if (isPatch && typeof data === "object" && !Array.isArray(data)) {
                  cache[parts[0]] = Object.assign({}, cache[parts[0]] || {}, data);
                } else {
                  cache[parts[0]] = data;
                }
              } else if (parts.length === 2) {
                if (!cache[parts[0]]) cache[parts[0]] = {};
                if (data === null) delete cache[parts[0]][parts[1]];
                else cache[parts[0]][parts[1]] = data;
              }
            }
            handleSnapshot(cache);
          } catch (_) {}
        };

        es.addEventListener("put", applySSE);
        es.addEventListener("patch", applySSE);
        es.onerror = () => {
          this._startFallbackPolling(playersUrl, handleSnapshot);
        };
      } else {
        this._startFallbackPolling(playersUrl, handleSnapshot);
      }
    }

    checkWatchdog(nowMs) {
      if (!this._isSyncing || !this.roomId || typeof EventSource === "undefined") return;
      if (!this._eventSource) {
        this._startSSEListener();
        return;
      }
      const es = this._eventSource;
      const isClosed = es.readyState === 2;
      const isStuckConnecting = es.readyState === 0 && (nowMs - this._sseConnectingAt) > 4000;
      const isSilent = es.readyState === 1 && (nowMs - this._lastSseEventAt) > this.config.sseSilenceTimeoutMs;

      if (isClosed || isStuckConnecting || isSilent) {
        if (this._playersUrl && this._handleSnapshotFn) {
          this._startFallbackPolling(this._playersUrl, this._handleSnapshotFn);
        }
        this._startSSEListener();
      }
    }

    stopSync() {
      this._isSyncing = false;
      this._inFlightPush = false;
      this._queuedPush = false;
      if (this._pushTimer) {
        clearInterval(this._pushTimer);
        this._pushTimer = null;
      }
      if (this._pollTimer) {
        clearInterval(this._pollTimer);
        this._pollTimer = null;
      }
      if (this._eventSource) {
        try {
          this._eventSource.close();
        } catch (_) {}
        this._eventSource = null;
      }
    }

    async leaveRoom(isUnload = false) {
      const roomId = this.roomId;
      const slot = this.mySlot;

      this.stopSync();
      this.roomId = null;
      this.mySlot = null;
      this.myPlayer = null;

      if (!roomId || !slot) return;

      const slotUrl = `${this.config.dbUrl}/rooms/${encodeURIComponent(roomId)}/players/${encodeURIComponent(slot)}.json`;

      if (isUnload) {
        fetch(slotUrl, { method: "DELETE", keepalive: true }).catch(() => {});
        return;
      }

      try {
        await fetch(slotUrl, { method: "DELETE" });

        const checkRes = await fetch(`${this.config.dbUrl}/rooms/${encodeURIComponent(roomId)}/players.json`, { cache: "no-store" });
        const remaining = await checkRes.json();
        const now = this.getServerNow();
        const stillActive = remaining && Object.values(remaining).some(
          (p) => p && p.id && p.lastSeen && (now - p.lastSeen) < this.config.timeoutMs
        );

        if (!stillActive) {
          await fetch(`${this.config.dbUrl}/rooms/${encodeURIComponent(roomId)}.json`, { method: "DELETE" });
        }
      } catch (_) {}
    }

    openLobbyUI(playerProfile, onJoinedCallback) {
      const existing = document.getElementById("coop-nocode-modal");
      if (existing) existing.remove();

      const modal = document.createElement("div");
      modal.id = "coop-nocode-modal";
      modal.style.cssText = [
        "position:fixed;inset:0;z-index:99999;background:rgba(10,16,28,0.88);",
        "display:flex;align-items:center;justify-content:center;padding:16px;",
        "font-family:system-ui,-apple-system,sans-serif;color:#fff;"
      ].join("");

      modal.innerHTML = `
        <div style="width:100%;max-width:420px;background:#162033;border:1px solid #2d3f5e;border-radius:14px;padding:16px;box-shadow:0 12px 32px rgba(0,0,0,0.5);">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
            <div>
              <div style="font-size:16px;font-weight:700;">🛫 Co-op Multiplayer</div>
              <div style="font-size:12px;color:#94a3b8;">Maksimal 4 Player • Tanpa Room Code</div>
            </div>
            <button id="coop-close-btn" style="background:#26344d;border:none;color:#cbd5e1;width:32px;height:32px;border-radius:8px;font-size:16px;cursor:pointer;">✕</button>
          </div>

          <div style="display:flex;gap:8px;margin-bottom:12px;">
            <button id="coop-quick-btn" style="flex:1;background:#22c55e;color:#052e16;border:none;padding:10px 12px;border-radius:10px;font-weight:700;font-size:13px;cursor:pointer;">
              ⚡ Quick Join
            </button>
            <button id="coop-create-btn" style="flex:1;background:#3b82f6;color:#fff;border:none;padding:10px 12px;border-radius:10px;font-weight:700;font-size:13px;cursor:pointer;">
              + Buat Room
            </button>
          </div>

          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <span style="font-size:12px;color:#94a3b8;font-weight:600;">ROOM TERBUKA</span>
            <button id="coop-refresh-btn" style="background:transparent;border:none;color:#60a5fa;font-size:12px;cursor:pointer;">↻ Refresh</button>
          </div>

          <div id="coop-room-list" style="max-height:210px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;margin-bottom:8px;">
            <div style="text-align:center;padding:20px;color:#94a3b8;font-size:13px;">Memuat daftar room...</div>
          </div>

          <div id="coop-status-msg" style="font-size:12px;color:#fbbf24;min-height:16px;text-align:center;"></div>
        </div>
      `;

      document.body.appendChild(modal);

      const listEl = modal.querySelector("#coop-room-list");
      const statusEl = modal.querySelector("#coop-status-msg");
      const closeModal = () => modal.remove();

      modal.querySelector("#coop-close-btn").onclick = closeModal;

      const handleSuccess = (res) => {
        closeModal();
        if (typeof onJoinedCallback === "function") onJoinedCallback(res);
      };

      const loadRooms = async () => {
        statusEl.textContent = "";
        listEl.innerHTML = `<div style="text-align:center;padding:18px;color:#94a3b8;font-size:13px;">Mencari room...</div>`;
        try {
          const rooms = await this.getOpenRooms();
          if (rooms.length === 0) {
            listEl.innerHTML = `<div style="text-align:center;padding:18px;color:#94a3b8;font-size:13px;background:#0f172a;border-radius:10px;">Belum ada room aktif.<br>Tap <b>Quick Join</b> atau <b>Buat Room</b>!</div>`;
            return;
          }

          listEl.innerHTML = "";
          rooms.forEach((r) => {
            const row = document.createElement("div");
            row.style.cssText = "display:flex;justify-content:space-between;align-items:center;background:#0f172a;padding:10px 12px;border-radius:10px;border:1px solid #1e293b;";
            row.innerHTML = `
              <div>
                <div style="font-size:13px;font-weight:600;color:#f8fafc;">${r.title}</div>
                <div style="font-size:11px;color:#38bdf8;">Slot: ${r.playerCount}/${r.maxPlayers} Player</div>
              </div>
              <button style="background:#2563eb;color:#fff;border:none;padding:7px 14px;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;">Join</button>
            `;
            row.querySelector("button").onclick = async () => {
              statusEl.textContent = "Masuk ke room...";
              const res = await this.joinRoom(r.roomId, playerProfile);
              if (res.ok) handleSuccess(res);
              else {
                statusEl.textContent = "Room sudah penuh, memuat ulang...";
                loadRooms();
              }
            };
            listEl.appendChild(row);
          });
        } catch (_) {
          listEl.innerHTML = `<div style="text-align:center;padding:16px;color:#f87171;font-size:12px;">Gagal memuat room. Cek koneksi internet.</div>`;
        }
      };

      modal.querySelector("#coop-refresh-btn").onclick = loadRooms;

      modal.querySelector("#coop-quick-btn").onclick = async () => {
        statusEl.textContent = "Mencari / membuat room otomatis...";
        try {
          const res = await this.quickJoin(playerProfile);
          if (res.ok) handleSuccess(res);
          else statusEl.textContent = "Gagal masuk room, coba lagi.";
        } catch (_) {
          statusEl.textContent = "Koneksi bermasalah.";
        }
      };

      modal.querySelector("#coop-create-btn").onclick = async () => {
        statusEl.textContent = "Membuat room baru...";
        try {
          const res = await this.createRoom(playerProfile);
          if (res.ok) handleSuccess(res);
          else statusEl.textContent = "Gagal membuat room.";
        } catch (_) {
          statusEl.textContent = "Koneksi bermasalah.";
        }
      };

      loadRooms();
    }
  }

  const coopRoom = (typeof window !== "undefined" && window.coopRoom)
    ? window.coopRoom
    : new CoopRoomManager();

  if (typeof window !== "undefined") {
    window.CoopRoomManager = CoopRoomManager;
    window.coopRoom = coopRoom;
  }

  const COOP_MAX_EXTRAPOLATE_SEC = 0.24;
  const COOP_SPRING_OMEGA = 16.5;
  const COOP_PITCH_OMEGA = 18.0;

  const coopFlight = {
    active: false,
    roomId: "",
    roomTitle: "",
    mySlot: "",
    players: [],
    mates: new Map(), // key: mateId -> smooth kinematic state
    legIndex: 1,      // 1 = WDB -> SOC, 2 = SOC -> PWL, 3 = PWL -> YIA, dst.
    lastLegAnnounced: 0,
    mateEvents: new Map()
  };

  function getNearestCoopMate() {
    if (!coopFlight.active || coopFlight.mates.size === 0) return null;
    let nearest = null;
    let bestDist = Infinity;
    for (const mate of coopFlight.mates.values()) {
      const d = Math.hypot(mate.x - state.x, mate.y - state.y);
      if (d < bestDist) {
        bestDist = d;
        nearest = mate;
      }
    }
    return nearest;
  }

  function getCoopTargetAirport() {
    return getAirportByIndex(Math.max(1, coopFlight.legIndex || 1));
  }

  function buildLocalCoopFlightPayload() {
    const myRank = getPilotRankById(pilotDeviceId, pilotCallsign);
    const currentRunway = state.onGround && !state.crashed ? getRunwayAt(state.x) : null;
    const landedCode = currentRunway && currentRunway.index >= 1 ? currentRunway.code : "";

    return {
      name: pilotCallsign,
      rank: myRank,
      x: Math.round(state.x * 10) / 10,
      y: Math.round(state.y * 10) / 10,
      vx: state.crashed ? 0 : Math.round(state.vx * 10) / 10,
      vy: state.crashed ? 0 : Math.round(state.vy * 10) / 10,
      pitch: Math.round(state.pitch * 1000) / 1000,
      rpm: Math.round(state.rpm * 100) / 100,
      gearDeploy: Math.round(state.gearDeploy * 100) / 100,
      crashed: Boolean(state.crashed),
      landedAirportCode: landedCode,
      legIndex: coopFlight.legIndex
    };
  }

  function handleCoopPlayersUpdate(activeList) {
    if (!coopFlight.active) return;
    coopFlight.players = Array.isArray(activeList) ? activeList : [];

    const recvNowMs = performance.now();
    const seenIds = new Set();

    for (const mp of coopFlight.players) {
      if (!mp || mp.isMe || !mp.id) continue;
      seenIds.add(mp.id);

      const mName = sanitizeCallsign(mp.name || `PILOT_${mp.slot || "2"}`);
      const mRank = typeof mp.rank === "number" ? mp.rank : getPilotRankById(mp.id, mName);
      const mx = Number(mp.x);
      const my = Number(mp.y);
      const safeX = Number.isFinite(mx) ? mx : 0;
      const safeY = Number.isFinite(my) ? my : -24;
      const mCrashed = Boolean(mp.crashed);
      const mvx = mCrashed ? 0 : (Number.isFinite(Number(mp.vx)) ? Number(mp.vx) : 0);
      const mvy = mCrashed ? 0 : (Number.isFinite(Number(mp.vy)) ? Number(mp.vy) : 0);
      const mPitch = Number.isFinite(Number(mp.pitch)) ? Number(mp.pitch) : -0.02;
      const mRpm = Number.isFinite(Number(mp.rpm)) ? Number(mp.rpm) : 0;
      const mGear = mp.gearDeploy !== undefined && Number.isFinite(Number(mp.gearDeploy)) ? Number(mp.gearDeploy) : 1;
      const mLeg = Math.max(1, Number(mp.legIndex) || 1);
      const mLandedCode = String(mp.landedAirportCode || "");

      if (mLeg > coopFlight.legIndex) {
        coopFlight.legIndex = mLeg;
      }

      const existing = coopFlight.mates.get(mp.id);
      if (!existing) {
        coopFlight.mates.set(mp.id, {
          id: mp.id,
          slot: String(mp.slot || ""),
          name: mName,
          rank: mRank,
          x: safeX,
          y: safeY,
          renderVx: mvx,
          renderVy: mvy,
          baseX: safeX,
          baseY: safeY,
          baseVx: mvx,
          baseVy: mvy,
          ax: 0,
          ay: 0,
          pitch: mPitch,
          targetPitch: mPitch,
          pitchVel: 0,
          rpm: mRpm,
          targetRpm: mRpm,
          gearDeploy: mGear,
          targetGearDeploy: mGear,
          crashed: mCrashed,
          landedAirportCode: mLandedCode,
          legIndex: mLeg,
          lastRecvAt: recvNowMs
        });
        coopFlight.mateEvents.set(mp.id, {
          lastAirportCode: mLandedCode,
          wasCrashed: mCrashed
        });
        showStatus(`CO-OP: ${mName} (SLOT ${mp.slot || "?"}) BERGABUNG TERBANG!`, 3.2);
      } else {
        const dtPacket = Math.max(0.035, Math.min(0.35, (recvNowMs - existing.lastRecvAt) / 1000));
        const rawAx = mCrashed ? 0 : (mvx - existing.baseVx) / dtPacket;
        const rawAy = mCrashed ? 0 : (mvy - existing.baseVy) / dtPacket;

        existing.slot = String(mp.slot || existing.slot);
        existing.name = mName;
        existing.rank = mRank;
        existing.ax = Math.max(-420, Math.min(420, rawAx));
        existing.ay = Math.max(-420, Math.min(420, rawAy));
        existing.baseX = safeX;
        existing.baseY = safeY;
        existing.baseVx = mvx;
        existing.baseVy = mvy;
        existing.targetPitch = mPitch;
        existing.targetRpm = mRpm;
        existing.targetGearDeploy = mGear;
        existing.crashed = mCrashed;
        existing.landedAirportCode = mLandedCode;
        existing.legIndex = mLeg;
        existing.lastRecvAt = recvNowMs;

        // Snap langsung jika jarak melompat jauh (misal saat respawn di bandara)
        if (Math.hypot(safeX - existing.x, safeY - existing.y) > 900) {
          existing.x = safeX;
          existing.y = safeY;
          existing.renderVx = mvx;
          existing.renderVy = mvy;
          existing.pitch = mPitch;
          existing.pitchVel = 0;
        }

        const ev = coopFlight.mateEvents.get(mp.id) || { lastAirportCode: "", wasCrashed: false };
        if (mLandedCode && mLandedCode !== ev.lastAirportCode) {
          ev.lastAirportCode = mLandedCode;
          const nextAp = getCoopTargetAirport();
          showStatus(`CO-OP: ${mName} TIBA DI ${mLandedCode}! LANJUT KE ${nextAp.code}`, 3.5);
        } else if (!mLandedCode) {
          ev.lastAirportCode = "";
        }

        if (mCrashed && !ev.wasCrashed) {
          ev.wasCrashed = true;
          showStatus(`CO-OP: ${mName} CRASH — MENUNGGU RESPAWN DI LANDASAN`, 3.0);
        } else if (!mCrashed && ev.wasCrashed) {
          ev.wasCrashed = false;
          showStatus(`CO-OP: ${mName} KEMBALI TERBANG!`, 2.5);
        }
        coopFlight.mateEvents.set(mp.id, ev);
      }
    }

    for (const [id, oldMate] of coopFlight.mates.entries()) {
      if (!seenIds.has(id)) {
        coopFlight.mates.delete(id);
        coopFlight.mateEvents.delete(id);
        showStatus(`CO-OP: ${oldMate.name} KELUAR DARI ROOM`, 2.8);
      }
    }
  }

  function updateCoopMatesKinematics(dt, nowMs) {
    if (!coopFlight.active) return;
    coopRoom.checkWatchdog(nowMs);

    const expPos = Math.exp(-COOP_SPRING_OMEGA * dt);
    const expPitch = Math.exp(-COOP_PITCH_OMEGA * dt);

    for (const mate of coopFlight.mates.values()) {
      const ageSec = Math.max(0, (nowMs - (mate.lastRecvAt || nowMs)) / 1000);
      const extrapSec = Math.min(ageSec, COOP_MAX_EXTRAPOLATE_SEC);
      const taper = Math.max(0, 1 - Math.pow(extrapSec / COOP_MAX_EXTRAPOLATE_SEC, 2.2));

      const predVx = (mate.baseVx + mate.ax * extrapSec) * taper;
      const predVy = (mate.baseVy + mate.ay * extrapSec) * taper;
      let targetX = mate.baseX + (mate.baseVx + 0.5 * mate.ax * extrapSec) * extrapSec * taper;
      let targetY = mate.baseY + (mate.baseVy + 0.5 * mate.ay * extrapSec) * extrapSec * taper;

      if (targetY > -24 && !mate.crashed) {
        targetY = -24;
      }

      // Critically-damped spring solver untuk posisi X & Y
      const dx = mate.x - targetX;
      const dy = mate.y - targetY;
      const dvx = mate.renderVx - predVx;
      const dvy = mate.renderVy - predVy;

      const tempX = (dvx + COOP_SPRING_OMEGA * dx) * dt;
      const tempY = (dvy + COOP_SPRING_OMEGA * dy) * dt;

      mate.renderVx = (dvx - COOP_SPRING_OMEGA * tempX) * expPos + predVx;
      mate.renderVy = (dvy - COOP_SPRING_OMEGA * tempY) * expPos + predVy;
      mate.x = targetX + (dx + tempX) * expPos;
      mate.y = targetY + (dy + tempY) * expPos;

      if (mate.y > -24 && !mate.crashed) {
        mate.y = -24;
        if (mate.renderVy > 0) mate.renderVy = 0;
      }

      // Critically-damped spring solver untuk sudut pitch pesawat rekan
      const dPitch = mate.pitch - mate.targetPitch;
      const tempP = (mate.pitchVel + COOP_PITCH_OMEGA * dPitch) * dt;
      mate.pitchVel = (mate.pitchVel - COOP_PITCH_OMEGA * tempP) * expPitch;
      mate.pitch = mate.targetPitch + (dPitch + tempP) * expPitch;

      // Interpolasi halus RPM & Landing Gear
      mate.rpm += (mate.targetRpm - mate.rpm) * Math.min(1, dt * 12);
      mate.gearDeploy += (mate.targetGearDeploy - mate.gearDeploy) * Math.min(1, dt * 10);
    }
  }

  function leaveCoopRoom() {
    coopFlight.active = false;
    coopFlight.roomId = "";
    coopFlight.roomTitle = "";
    coopFlight.mySlot = "";
    coopFlight.players = [];
    coopFlight.mates.clear();
    coopFlight.mateEvents.clear();
    coopFlight.legIndex = 1;
    coopFlight.lastLegAnnounced = 0;
    coopRoom.leaveRoom().catch(() => {});
  }

  async function openCoopLobby() {
    await fetchLeaderboard(false);
    const myRank = getPilotRankById(pilotDeviceId, pilotCallsign);
    const playerProfile = {
      id: pilotDeviceId,
      name: pilotCallsign,
      rank: myRank,
      x: 0,
      y: -24,
      vx: 0,
      vy: 0,
      pitch: -0.02,
      rpm: 0,
      gearDeploy: 1,
      crashed: false,
      landedAirportCode: "",
      legIndex: 1
    };

    coopRoom.openLobbyUI(playerProfile, (res) => {
      coopFlight.active = true;
      coopFlight.roomId = res.roomId;
      coopFlight.roomTitle = res.title || "Co-op Flight";
      coopFlight.mySlot = String(res.slot || "1");
      coopFlight.players = [];
      coopFlight.mates.clear();
      coopFlight.mateEvents.clear();
      coopFlight.legIndex = 1;
      coopFlight.lastLegAnnounced = 0;

      resetFlight("coop");

      coopRoom.startSync({
        getLocalState: buildLocalCoopFlightPayload,
        onPlayersUpdate: handleCoopPlayersUpdate,
        onDisconnect: () => {
          if (scene === "coop") {
            showStatus("KONEKSI CO-OP TERPUTUS — KEMBALI KE MENU", 3.5);
            leaveCoopRoom();
            updateAudio(false, 0);
            scene = "menu";
          }
        }
      });
      coopRoom.setFlightMode(true);

      showStatus(
        `CO-OP AKTIF (${coopFlight.roomTitle} • SLOT ${coopFlight.mySlot}/4) — TEKAN [ENGINE]!`,
        4.0
      );
    });
  }

  function respawnCoopAtNearestRunway() {
    const currentRunway = getRunwayAt(state.x);
    const baseAp = currentRunway || getAirportByIndex(Math.max(0, (coopFlight.legIndex || 1) - 1));
    const spawnX = Math.max(0, baseAp.thresholdX + 120);

    state.crashed = false;
    state.crashReason = "";
    state.crashTimer = 0;
    state.onGround = true;
    state.gearDown = true;
    state.gearDeploy = 1.0;
    state.gearCompression = 0;
    state.x = spawnX;
    state.y = -24;
    state.vx = 0;
    state.vy = 0;
    state.pitch = -0.02;
    state.pitchRate = 0;
    state.throttle = 0;
    state.rpm = 0;
    state.engine = false;
    state.reversing = false;
    state.smoke = [];
    state.flames = [];
    state.debris = [];

    showStatus(`CO-OP RESPAWN DI ${baseAp.code} — NYALAKAN [ENGINE] & TERBANG BARENG LAGI!`, 3.5);
    if (coopFlight.active) {
      coopRoom._pushMyState(true);
    }
  }

  // =========================================================================
  // WORLD SCALE & LONG-RANGE AIRPORT SPACING
  // 12.00 KM (12,000 M) between airports = ~90 seconds (1.5 mins) at 100% throttle
  // =========================================================================
  const GROUND_Y = 0;
  const PIXELS_PER_METER = 6.5;
  const AIRPORT_SPACING_METERS = 12000; // 12.00 KM = 12,000 M
  const AIRPORT_SPACING_PX = AIRPORT_SPACING_METERS * PIXELS_PER_METER; // 78,000 px

  const NAMED_AIRPORTS = [
    { name: "WIRIADINATA BASE", code: "WDB" },
    { name: "ADI SOEMARMO INTL", code: "SOC" },
    { name: "PANGLIMA SUDIRMAN", code: "PWL" },
    { name: "YOGYAKARTA INTL", code: "YIA" },
    { name: "JUANDA INTL", code: "SUB" },
    { name: "NGURAH RAI INTL", code: "DPS" }
  ];

  function getAirportByIndex(idx) {
    const safeIdx = Math.max(0, Math.floor(idx));
    const startX = safeIdx === 0 ? -400 : safeIdx * AIRPORT_SPACING_PX;
    const endX = safeIdx === 0 ? 2200 : startX + 2800;
    const thresholdX = safeIdx === 0 ? 0 : startX;
    const towerX = thresholdX + 650;

    if (safeIdx < NAMED_AIRPORTS.length) {
      return {
        index: safeIdx,
        name: NAMED_AIRPORTS[safeIdx].name,
        code: NAMED_AIRPORTS[safeIdx].code,
        thresholdX,
        startX,
        endX,
        towerX
      };
    }

    const num = String(safeIdx + 1).padStart(2, "0");
    return {
      index: safeIdx,
      name: `REGIONAL BASE ${num}`,
      code: `RB${num}`,
      thresholdX,
      startX,
      endX,
      towerX
    };
  }

  const DESTINATION_AIRPORT = getAirportByIndex(1); // SOC at 12.00 KM (12,000 M)

  function getRunwayAt(x) {
    if (x < -400) return null;
    const approxIdx = Math.max(0, Math.round(x / AIRPORT_SPACING_PX));
    for (let i = Math.max(0, approxIdx - 1); i <= approxIdx + 1; i++) {
      const ap = getAirportByIndex(i);
      if (x >= ap.startX && x <= ap.endX) {
        return ap;
      }
    }
    return null;
  }

  function getActiveTargetAirport() {
    if (scene === "timeflight") {
      return DESTINATION_AIRPORT;
    }
    if (scene === "coop") {
      return getCoopTargetAirport();
    }
    const currentAp = getRunwayAt(state.x);
    if (currentAp && currentAp.index >= 1 && state.onGround) {
      return currentAp;
    }
    if (state.x <= getAirportByIndex(0).endX) {
      return getAirportByIndex(1);
    }
    const nextIdx = Math.max(1, Math.floor((state.x - 2800) / AIRPORT_SPACING_PX) + 1);
    return getAirportByIndex(nextIdx);
  }

  function formatDistance(meters) {
    const m = Math.max(0, meters);
    if (m >= 1000) {
      return `${(m / 1000).toFixed(2)} KM`;
    }
    return `${Math.round(m)} M`;
  }

  // Volumetric Multi-Layer Clouds (Rendered in BOTH CERAH & HUJAN with dynamic weather lighting)
  const clouds = [];
  for (let i = 0; i < 68; i++) {
    const variant = i % 3;
    const puffs =
      variant === 0
        ? [
            { dx: -38, dy: 7, r: 26 },
            { dx: -10, dy: -2, r: 34 },
            { dx: 24, dy: -11, r: 42 },
            { dx: 62, dy: -4, r: 35 },
            { dx: 92, dy: 8, r: 25 },
            { dx: 28, dy: 12, r: 32 }
          ]
        : variant === 1
        ? [
            { dx: -46, dy: 8, r: 24 },
            { dx: -16, dy: -6, r: 36 },
            { dx: 18, dy: -14, r: 44 },
            { dx: 52, dy: -7, r: 38 },
            { dx: 84, dy: 4, r: 30 },
            { dx: 108, dy: 10, r: 21 }
          ]
        : [
            { dx: -32, dy: 6, r: 28 },
            { dx: 2, dy: -8, r: 38 },
            { dx: 38, dy: -6, r: 36 },
            { dx: 70, dy: 6, r: 28 },
            { dx: 18, dy: 11, r: 30 }
          ];

    clouds.push({
      x: -2200 + i * 78 + Math.sin(i * 17.3) * 140,
      y: -340 - ((i * 193) % 1380),
      scale: 0.78 + ((i * 29) % 10) * 0.12,
      speed: 8 + (i % 5) * 3,
      layer: i % 2,
      puffs
    });
  }

  // Aerial Bonus Rings along the 12.00 KM Time Flight route (-3s each)
  const skyRings = [
    { x: 9500, y: -340, r: 72, passed: false },
    { x: 19000, y: -560, r: 72, passed: false },
    { x: 29000, y: -740, r: 72, passed: false },
    { x: 39000, y: -820, r: 72, passed: false },
    { x: 49000, y: -720, r: 72, passed: false },
    { x: 59000, y: -520, r: 72, passed: false },
    { x: 69000, y: -300, r: 72, passed: false }
  ];

  // Game State
  let scene = "menu"; // "menu" | "timeflight" | "freeflight" | "score"
  let bgmMenuOpen = false;
  let bgmSliderPointerId = null;

  const state = {
    engine: false,
    throttle: 0,
    rpm: 0,
    brake: false,
    reversing: false,

    gearDown: true,
    gearDeploy: 1.0,

    x: 0,
    y: -24,
    vx: 0,
    vy: 0,

    pitch: 0,
    pitchRate: 0,
    elevator: 0,
    aoa: 0,
    airspeedKts: 0,
    altitudeFt: 0,
    vsiFpm: 0,
    gForce: 1.0,

    onGround: true,
    gearCompression: 0,
    stalling: false,
    overspeed: false,
    crashed: false,
    crashReason: "",
    crashTimer: 0,
    landedSuccess: false,
    landingRating: "",

    camX: 260,
    camY: -150,
    camZoom: 1.0,
    shake: 0,

    propPhase: 0,
    strobeTimer: 0,
    trails: [],
    smoke: [],
    flames: [],
    debris: [],
    trailTimer: 0,
    fireEmitTimer: 0,

    elapsedTime: 0,
    bonusSeconds: 0,
    finalTime: 0,
    statusMessage: "",
    statusTimer: 0,

    input: {
      throttleUp: false,
      throttleDown: false,
      noseUp: false,
      noseDown: false,
      brake: false
    }
  };

  function resetFlight(mode) {
    bgmMenuOpen = false;
    bgmSliderPointerId = null;
    scene = mode;
    state.engine = false;
    state.throttle = 0;
    state.rpm = 0;
    state.brake = false;
    state.reversing = false;

    state.gearDown = true;
    state.gearDeploy = 1.0;

    state.x = 0;
    state.y = -24;
    state.vx = 0;
    state.vy = 0;

    state.pitch = -0.02;
    state.pitchRate = 0;
    state.elevator = 0;
    state.aoa = 0;
    state.airspeedKts = 0;
    state.altitudeFt = 0;
    state.vsiFpm = 0;
    state.gForce = 1.0;

    state.onGround = true;
    state.gearCompression = 0;
    state.stalling = false;
    state.overspeed = false;
    state.crashed = false;
    state.crashReason = "";
    state.crashTimer = 0;
    state.landedSuccess = false;
    state.landingRating = "";

    state.camX = isPortrait ? 140 : 260;
    state.camY = isPortrait ? -180 : -140;
    state.camZoom = 1.0;
    state.shake = 0;

    state.propPhase = 0;
    state.strobeTimer = 0;
    state.trails = [];
    state.smoke = [];
    state.flames = [];
    state.debris = [];
    state.trailTimer = 0;
    state.fireEmitTimer = 0;

    state.elapsedTime = 0;
    state.bonusSeconds = 0;
    state.finalTime = 0;

    if (WEATHER_MODES[weatherIndex].id === "auto") {
      realWeatherTimer = 0;
      realWeatherWasRaining = false;
      weatherBlend = 0.0;
    }

    const w = getActiveWeather();
    state.statusMessage = w.isAuto
      ? "REAL WEATHER AKTIF (CERAH • HUJAN 30d TIAP 2 MENIT) — TEKAN [ENGINE]"
      : w.id === "cerah"
      ? "TEKAN [ENGINE] LALU TAHAN [THR +] UNTUK TAKE-OFF"
      : `CUACA ${w.label} — WASPADA JARAK PANDANG & LANDASAN BASAH`;
    state.statusTimer = 4.5;

    state.input.throttleUp = false;
    state.input.throttleDown = false;
    state.input.noseUp = false;
    state.input.noseDown = false;
    state.input.brake = false;

    for (let i = 0; i < clouds.length; i++) {
      clouds[i].x = -2200 + i * 78 + Math.sin(i * 17.3) * 140;
    }

    for (const ring of skyRings) {
      ring.passed = false;
    }

    updateAudio(false, 0);
  }

  function showStatus(msg, duration = 3.0) {
    state.statusMessage = msg;
    state.statusTimer = duration;
  }

  function cycleTimeMode() {
    timeModeIndex = (timeModeIndex + 1) % TIME_MODES.length;
    const env = getEnvironmentLighting();
    const label =
      env.mode === "auto"
        ? `WAKTU NYATA AKTIF (${env.timeText} • ${env.phaseLabel})`
        : `PREVIEW WAKTU: ${env.phaseLabel} (${env.timeText})`;
    showStatus(label, 2.5);
  }

  function setWeatherIndex(idx) {
    weatherIndex = ((idx % WEATHER_MODES.length) + WEATHER_MODES.length) % WEATHER_MODES.length;
    const mode = WEATHER_MODES[weatherIndex];
    if (mode.id === "auto") {
      realWeatherTimer = 0;
      realWeatherWasRaining = false;
    }
    const w = getActiveWeather();
    updateAudio(state.engine, state.rpm);
    showStatus(`CUACA: ${mode.label} (${w.desc})`, 2.8);
  }

  function cycleWeatherMode() {
    setWeatherIndex(weatherIndex + 1);
  }

  function toggleGear() {
    if (state.crashed) return;
    if (state.onGround) {
      showStatus("RODA TIDAK BISA DILIPAT SAAT DI DARAT!", 2.2);
      return;
    }
    state.gearDown = !state.gearDown;
    showStatus(
      state.gearDown ? "LANDING GEAR: TURUN (GEAR DOWN)" : "LANDING GEAR: DILIPAT (GEAR UP)",
      2.2
    );
  }

  // Adaptive HUD Layout for both Landscape and Portrait
  function getHudLayout() {
    if (isPortrait) {
      const topY = 16;
      return {
        menuBtn: { x: 14, y: topY, w: 64, h: 40 },
        muteBtn: { x: 84, y: topY, w: 38, h: 40 },
        fsBtn: { x: 128, y: topY, w: 38, h: 40 },
        timeBtn: { x: 172, y: topY, w: 86, h: 40 },
        weatherBtn: { x: 264, y: topY, w: 94, h: 40 },
        horizon: { x: W - 40, y: topY + 20, r: 22 },
        telemetry: { x: 14, y: topY + 48, w: W - 28, h: 56 },
        bannerY: topY + 114,

        thrUpBtn: { x: 20, y: H - 196, w: 82, h: 76 },
        thrDownBtn: { x: 20, y: H - 108, w: 82, h: 76 },
        thrBar: { x: 112, y: H - 196, w: 22, h: 164 },

        engineBtn: { x: W * 0.5 - 74, y: H - 186, w: 148, h: 46 },
        gearBtn: { x: W * 0.5 - 74, y: H - 132, w: 148, h: 46 },
        brakeBtn: { x: W * 0.5 - 74, y: H - 78, w: 148, h: 46 },

        noseUpBtn: { x: W - 102, y: H - 196, w: 82, h: 76 },
        noseDownBtn: { x: W - 102, y: H - 108, w: 82, h: 76 },

        retryBtn: { x: W * 0.5 - 115, y: H * 0.5 + 54, w: 230, h: 50 }
      };
    }

    const topY = 18;
    const horizonR = 23;
    const horizonX = W - 14 - horizonR;
    const timeW = 86;
    const weatherW = 84;
    const timeX = horizonX - horizonR - 8 - timeW;
    const weatherX = timeX - 6 - weatherW;

    const leftSafeEnd = 178;
    const rightSafeStart = weatherX - 10;
    const availW = Math.max(180, rightSafeStart - leftSafeEnd);
    const teleW = Math.min(348, availW);
    const centerIdealX = W * 0.5 - teleW * 0.5;
    const teleX = Math.max(leftSafeEnd, Math.min(centerIdealX, rightSafeStart - teleW));

    return {
      menuBtn: { x: 18, y: topY, w: 66, h: 42 },
      muteBtn: { x: 90, y: topY, w: 38, h: 42 },
      fsBtn: { x: 134, y: topY, w: 38, h: 42 },
      weatherBtn: { x: weatherX, y: topY + 2, w: weatherW, h: 40 },
      timeBtn: { x: timeX, y: topY + 2, w: timeW, h: 40 },
      horizon: { x: horizonX, y: topY + 22, r: horizonR },
      telemetry: { x: teleX, y: topY, w: teleW, h: 54 },
      bannerY: topY + 64,

      thrUpBtn: { x: 24, y: H - 192, w: 84, h: 76 },
      thrDownBtn: { x: 24, y: H - 104, w: 84, h: 76 },
      thrBar: { x: 118, y: H - 192, w: 24, h: 164 },

      engineBtn: { x: W * 0.5 - 216, y: H - 82, w: 136, h: 52 },
      gearBtn: { x: W * 0.5 - 68, y: H - 82, w: 136, h: 52 },
      brakeBtn: { x: W * 0.5 + 80, y: H - 82, w: 136, h: 52 },

      noseUpBtn: { x: W - 108, y: H - 192, w: 84, h: 76 },
      noseDownBtn: { x: W - 108, y: H - 104, w: 84, h: 76 },

      retryBtn: { x: W * 0.5 - 120, y: H * 0.5 + 54, w: 240, h: 50 }
    };
  }

  function getMenuLayout() {
    const cardW = Math.min(680, W - 32);
    const cardH = isPortrait ? Math.min(620, H - 40) : Math.min(525, H - 24);
    const cardX = W * 0.5 - cardW * 0.5;
    const cardY = H * 0.5 - cardH * 0.5;

    // Popover BGM Volume Settings Panel Layout (when bgmMenuOpen == true)
    const popW = Math.min(cardW - 32, 430);
    const popH = 264;
    const popX = W * 0.5 - popW * 0.5;
    const popY = H * 0.5 - popH * 0.5;
    const sliderTrack = {
      x: popX + 28,
      y: popY + 132,
      w: popW - 56,
      h: 16
    };
    const sliderHit = {
      x: sliderTrack.x - 16,
      y: sliderTrack.y - 22,
      w: sliderTrack.w + 32,
      h: 60
    };
    const subGap = 10;
    const subBtnW = (popW - 56 - subGap * 2) / 3;
    const subBtnY = popY + 170;

    const bgmPanel = {
      box: { x: popX, y: popY, w: popW, h: popH },
      closeBtn: { x: popX + popW - 44, y: popY + 14, w: 30, h: 30 },
      sliderTrack,
      sliderHit,
      volDownBtn: { x: popX + 28, y: subBtnY, w: subBtnW, h: 36 },
      volMuteBtn: { x: popX + 28 + subBtnW + subGap, y: subBtnY, w: subBtnW, h: 36 },
      volUpBtn: { x: popX + 28 + (subBtnW + subGap) * 2, y: subBtnY, w: subBtnW, h: 36 },
      doneBtn: { x: popX + 28, y: popY + popH - 48, w: popW - 56, h: 36 }
    };

    const lbPopW = Math.min(cardW - 24, 520);
    const lbPopH = isPortrait ? Math.min(H - 56, 540) : Math.min(H - 44, 460);
    const lbPopX = W * 0.5 - lbPopW * 0.5;
    const lbPopY = H * 0.5 - lbPopH * 0.5;

    const lbPanel = {
      box: { x: lbPopX, y: lbPopY, w: lbPopW, h: lbPopH },
      closeBtn: { x: lbPopX + lbPopW - 44, y: lbPopY + 14, w: 30, h: 30 },
      refreshBtn: { x: lbPopX + 20, y: lbPopY + lbPopH - 48, w: (lbPopW - 52) * 0.48, h: 36 },
      nameBtn: { x: lbPopX + 20 + (lbPopW - 52) * 0.48 + 12, y: lbPopY + lbPopH - 48, w: (lbPopW - 52) * 0.52, h: 36 }
    };

    if (isPortrait) {
      const innerW = cardW - 44;
      const topGap = 8;
      const lbW = 92;
      const bgmW = 112;
      const timeW = Math.max(110, innerW - bgmW - lbW - topGap * 2);

      const gap = 8;
      const w3 = (innerW - gap * 2) / 3;
      const weatherBtns = WEATHER_MODES.map((_, idx) => ({
        x: cardX + 22 + idx * (w3 + gap),
        y: cardY + 212,
        w: w3,
        h: 38,
        idx
      }));

      const btnH = 74;
      return {
        cardX,
        cardY,
        cardW,
        cardH,
        timeBtn: { x: cardX + 22, y: cardY + 144, w: timeW, h: 38 },
        bgmBtn: { x: cardX + 22 + timeW + topGap, y: cardY + 144, w: bgmW, h: 38 },
        lbBtn: { x: cardX + 22 + timeW + bgmW + topGap * 2, y: cardY + 144, w: lbW, h: 38 },
        bgmPanel,
        lbPanel,
        weatherLabelY: cardY + 198,
        weatherBtns,
        btnTime: { x: cardX + 22, y: cardY + 262, w: innerW, h: btnH },
        btnFree: { x: cardX + 22, y: cardY + 344, w: innerW, h: btnH },
        btnCoop: { x: cardX + 22, y: cardY + 426, w: innerW, h: 56 }
      };
    }

    const innerW = cardW - 48;
    const topGap = 10;
    const lbW = 132;
    const bgmW = 152;
    const timeW = Math.max(180, innerW - bgmW - lbW - topGap * 2);

    const wGap = 10;
    const pillW = (innerW - wGap * 2) / 3;
    const weatherBtns = WEATHER_MODES.map((_, idx) => ({
      x: cardX + 24 + idx * (pillW + wGap),
      y: cardY + 204,
      w: pillW,
      h: 38,
      idx
    }));

    const gap = 18;
    const btnW = (innerW - gap) * 0.5;
    const btnH = 84;
    return {
      cardX,
      cardY,
      cardW,
      cardH,
      timeBtn: { x: cardX + 24, y: cardY + 138, w: timeW, h: 38 },
      bgmBtn: { x: cardX + 24 + timeW + topGap, y: cardY + 138, w: bgmW, h: 38 },
      lbBtn: { x: cardX + 24 + timeW + bgmW + topGap * 2, y: cardY + 138, w: lbW, h: 38 },
      bgmPanel,
      lbPanel,
      weatherLabelY: cardY + 190,
      weatherBtns,
      btnTime: { x: cardX + 24, y: cardY + 254, w: btnW, h: btnH },
      btnFree: { x: cardX + 24 + btnW + gap, y: cardY + 254, w: btnW, h: btnH },
      btnCoop: { x: cardX + 24, y: cardY + 348, w: innerW, h: 52 }
    };
  }

  function getScoreLayout() {
    const cardW = Math.min(560, W - 36);
    const cardH = isPortrait ? 470 : 420;
    const cardX = W * 0.5 - cardW * 0.5;
    const cardY = H * 0.5 - cardH * 0.5;
    const gap = 16;
    const btnW = (cardW - 48 - gap) * 0.5;
    return {
      cardX,
      cardY,
      cardW,
      cardH,
      againBtn: { x: cardX + 24, y: cardY + cardH - 76, w: btnW, h: 50 },
      menuBtn: { x: cardX + 24 + btnW + gap, y: cardY + cardH - 76, w: btnW, h: 50 }
    };
  }

  function pointInRect(px, py, r) {
    return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
  }

  // Multi-Touch & Pointer Tracking
  const pointers = new Map();
  const uiPress = {
    menu: false,
    mute: false,
    fs: false,
    time: false,
    bgm: false,
    bgmClose: false,
    bgmDown: false,
    bgmMute: false,
    bgmUp: false,
    weather: false,
    weatherIdx: -1,
    engine: false,
    gear: false,
    retry: false,
    menuTime: false,
    menuFree: false,
    scoreAgain: false,
    scoreMenu: false
  };

  function clearUiPress() {
    uiPress.menu = false;
    uiPress.mute = false;
    uiPress.fs = false;
    uiPress.time = false;
    uiPress.bgm = false;
    uiPress.bgmClose = false;
    uiPress.bgmDown = false;
    uiPress.bgmMute = false;
    uiPress.bgmUp = false;
    uiPress.weather = false;
    uiPress.weatherIdx = -1;
    uiPress.engine = false;
    uiPress.gear = false;
    uiPress.retry = false;
    uiPress.menuTime = false;
    uiPress.menuFree = false;
    uiPress.scoreAgain = false;
    uiPress.scoreMenu = false;
  }

  function updateBgmVolumeFromPointer(ptX, sliderTrack) {
    const ratio = (ptX - sliderTrack.x) / Math.max(1, sliderTrack.w);
    setBgmVolume(ratio);
  }

  function syncTouchButtons() {
    if (scene !== "timeflight" && scene !== "freeflight" && scene !== "coop") return;
    const hud = getHudLayout();
    let tUp = false;
    let tDown = false;
    let nUp = false;
    let nDown = false;
    let brk = false;

    for (const pt of pointers.values()) {
      if (pointInRect(pt.x, pt.y, hud.thrUpBtn)) tUp = true;
      if (pointInRect(pt.x, pt.y, hud.thrDownBtn)) tDown = true;
      if (pointInRect(pt.x, pt.y, hud.noseUpBtn)) nUp = true;
      if (pointInRect(pt.x, pt.y, hud.noseDownBtn)) nDown = true;
      if (pointInRect(pt.x, pt.y, hud.brakeBtn)) brk = true;

      if (
        pt.x >= hud.thrBar.x - 16 &&
        pt.x <= hud.thrBar.x + hud.thrBar.w + 16 &&
        pt.y >= hud.thrBar.y - 10 &&
        pt.y <= hud.thrBar.y + hud.thrBar.h + 10
      ) {
        const ratio = 1 - (pt.y - hud.thrBar.y) / hud.thrBar.h;
        state.throttle = Math.max(0, Math.min(1, ratio));
        if (state.throttle > 0.05 && !state.engine && !state.crashed) {
          state.engine = true;
        }
      }
    }

    state.input.throttleUp = tUp;
    state.input.throttleDown = tDown;
    state.input.noseUp = nUp;
    state.input.noseDown = nDown;
    state.input.brake = brk;
  }

  function handlePointerDown(clientX, clientY, id) {
    initAudio();
    const pt = screenToWorld(clientX, clientY);
    pointers.set(id, pt);

    if (scene === "menu") {
      const m = getMenuLayout();

      // Handle BGM Settings Popover if currently open
      if (bgmMenuOpen) {
        const bp = m.bgmPanel;
        if (pointInRect(pt.x, pt.y, bp.sliderHit)) {
          bgmSliderPointerId = id;
          updateBgmVolumeFromPointer(pt.x, bp.sliderTrack);
          return;
        }
        if (pointInRect(pt.x, pt.y, bp.volDownBtn)) {
          uiPress.bgmDown = true;
          setBgmVolume(audio.bgmVolume - 0.1);
          return;
        }
        if (pointInRect(pt.x, pt.y, bp.volMuteBtn)) {
          uiPress.bgmMute = true;
          setBgmVolume(audio.bgmVolume > 0.005 ? 0 : 0.6);
          return;
        }
        if (pointInRect(pt.x, pt.y, bp.volUpBtn)) {
          uiPress.bgmUp = true;
          setBgmVolume(audio.bgmVolume + 0.1);
          return;
        }
        if (
          pointInRect(pt.x, pt.y, bp.closeBtn) ||
          pointInRect(pt.x, pt.y, bp.doneBtn) ||
          !pointInRect(pt.x, pt.y, bp.box)
        ) {
          uiPress.bgmClose = true;
          bgmMenuOpen = false;
          bgmSliderPointerId = null;
          return;
        }
        return;
      }

      if (leaderboardState.open) {
        const lp = m.lbPanel;
        if (pointInRect(pt.x, pt.y, lp.closeBtn) || !pointInRect(pt.x, pt.y, lp.box)) {
          leaderboardState.open = false;
          return;
        }
        if (pointInRect(pt.x, pt.y, lp.refreshBtn)) {
          const pending = getPendingScore();
          if (pending) {
            submitLeaderboardScore(pending.time, pending.weather, pending.rating);
          } else {
            fetchLeaderboard(true);
          }
          return;
        }
        if (pointInRect(pt.x, pt.y, lp.nameBtn)) {
          promptPilotCallsign();
          return;
        }
        return;
      }

      if (pointInRect(pt.x, pt.y, m.lbBtn)) {
        leaderboardState.open = true;
        const pending = getPendingScore();
        if (pending) {
          submitLeaderboardScore(pending.time, pending.weather, pending.rating);
        } else {
          fetchLeaderboard(true);
        }
        return;
      }

      if (pointInRect(pt.x, pt.y, m.bgmBtn)) {
        uiPress.bgm = true;
        bgmMenuOpen = true;
        return;
      }

      if (pointInRect(pt.x, pt.y, m.timeBtn)) {
        uiPress.time = true;
        cycleTimeMode();
        return;
      }
      for (const wb of m.weatherBtns) {
        if (pointInRect(pt.x, pt.y, wb)) {
          uiPress.weatherIdx = wb.idx;
          setWeatherIndex(wb.idx);
          return;
        }
      }
      if (pointInRect(pt.x, pt.y, m.btnCoop)) {
        openCoopLobby();
        return;
      }

      if (pointInRect(pt.x, pt.y, m.btnTime)) {
        uiPress.menuTime = true;
        resetFlight("timeflight");
      } else if (pointInRect(pt.x, pt.y, m.btnFree)) {
        uiPress.menuFree = true;
        resetFlight("freeflight");
      }
      return;
    }

    if (scene === "score") {
      const s = getScoreLayout();
      if (pointInRect(pt.x, pt.y, s.againBtn)) {
        uiPress.scoreAgain = true;
        if (coopFlight.active) {
          leaveCoopRoom();
          scene = "menu";
          openCoopLobby();
        } else {
          resetFlight("timeflight");
        }
      } else if (pointInRect(pt.x, pt.y, s.menuBtn)) {
        uiPress.scoreMenu = true;
        leaveCoopRoom();
        scene = "menu";
      }
      return;
    }

    if (scene === "timeflight" || scene === "freeflight" || scene === "coop") {
      const hud = getHudLayout();

      if (pointInRect(pt.x, pt.y, hud.menuBtn)) {
        uiPress.menu = true;
        updateAudio(false, 0);
        if (scene === "coop") leaveCoopRoom();
        scene = "menu";
        return;
      }

      if (pointInRect(pt.x, pt.y, hud.muteBtn)) {
        uiPress.mute = true;
        audio.muted = !audio.muted;
        updateAudio(state.engine, state.rpm);
        return;
      }

      if (pointInRect(pt.x, pt.y, hud.fsBtn)) {
        uiPress.fs = true;
        toggleFullscreen();
        return;
      }

      if (pointInRect(pt.x, pt.y, hud.weatherBtn)) {
        uiPress.weather = true;
        cycleWeatherMode();
        return;
      }

      if (pointInRect(pt.x, pt.y, hud.timeBtn)) {
        uiPress.time = true;
        cycleTimeMode();
        return;
      }

      if ((state.crashed || state.landedSuccess) && pointInRect(pt.x, pt.y, hud.retryBtn)) {
        uiPress.retry = true;
        if (scene === "coop") {
          respawnCoopAtNearestRunway();
        } else {
          resetFlight(scene);
        }
        return;
      }

      if (pointInRect(pt.x, pt.y, hud.engineBtn) && !state.crashed) {
        uiPress.engine = true;
        state.engine = !state.engine;
        if (state.engine) {
          if (state.throttle < 0.15) state.throttle = 0.25;
          showStatus("ENGINE ON — TAHAN [THR +] UNTUK AKSELERASI", 2.5);
        } else {
          showStatus("ENGINE OFF — MODE GLIDING", 2.5);
        }
        return;
      }

      if (pointInRect(pt.x, pt.y, hud.gearBtn) && !state.crashed) {
        uiPress.gear = true;
        toggleGear();
        return;
      }

      syncTouchButtons();
    }
  }

  function handlePointerMove(clientX, clientY, id) {
    if (!pointers.has(id)) return;
    const pt = screenToWorld(clientX, clientY);
    pointers.set(id, pt);

    if (scene === "menu" && bgmMenuOpen && bgmSliderPointerId === id) {
      const m = getMenuLayout();
      updateBgmVolumeFromPointer(pt.x, m.bgmPanel.sliderTrack);
      return;
    }

    syncTouchButtons();
  }

  function handlePointerUp(id) {
    pointers.delete(id);
    if (bgmSliderPointerId === id) {
      bgmSliderPointerId = null;
    }
    if (pointers.size === 0) {
      clearUiPress();
    }
    syncTouchButtons();
  }

  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    handlePointerDown(e.clientX, e.clientY, e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    e.preventDefault();
    handlePointerMove(e.clientX, e.clientY, e.pointerId);
  });
  canvas.addEventListener("pointerup", (e) => {
    e.preventDefault();
    handlePointerUp(e.pointerId);
  });
  canvas.addEventListener("pointercancel", (e) => {
    e.preventDefault();
    handlePointerUp(e.pointerId);
  });

  // Keyboard Controls (Dual Arrow Keys + WASD Letters + Full Menu & Flight Shortcuts)
  const keys = new Set();
  const PREVENT_SCROLL_KEYS = new Set([
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    "Space"
  ]);

  let menuSelectedMode = 0; // 0 = TIME FLIGHT, 1 = FREE FLIGHT

  window.addEventListener(
    "keydown",
    (e) => {
      if (PREVENT_SCROLL_KEYS.has(e.code)) {
        e.preventDefault();
      }
      initAudio();
      keys.add(e.code);

      if (scene === "menu") {
        if (bgmMenuOpen) {
          if (e.code === "ArrowLeft" || e.code === "KeyA") {
            setBgmVolume(audio.bgmVolume - 0.05);
          } else if (e.code === "ArrowRight" || e.code === "KeyD") {
            setBgmVolume(audio.bgmVolume + 0.05);
          } else if (e.code === "Escape" || e.code === "Enter" || e.code === "Space") {
            bgmMenuOpen = false;
          }
          return;
        }

        if (e.code === "ArrowLeft" || e.code === "KeyA" || e.code === "ArrowUp" || e.code === "KeyW") {
          menuSelectedMode = 0;
        } else if (e.code === "ArrowRight" || e.code === "KeyD" || e.code === "ArrowDown" || e.code === "KeyS") {
          menuSelectedMode = 1;
        } else if (e.code === "Enter" || e.code === "Space") {
          resetFlight(menuSelectedMode === 0 ? "timeflight" : "freeflight");
          return;
        } else if (e.code === "Digit1" || e.code === "Numpad1") {
          resetFlight("timeflight");
          return;
        } else if (e.code === "Digit2" || e.code === "Numpad2") {
          resetFlight("freeflight");
          return;
        }
      }

      if (scene === "score") {
        if (e.code === "Enter" || e.code === "Space" || e.code === "KeyR") {
          resetFlight("timeflight");
          return;
        } else if (e.code === "Escape") {
          scene = "menu";
          return;
        }
      }

      if (e.code === "KeyT") {
        cycleTimeMode();
      } else if (e.code === "KeyC") {
        cycleWeatherMode();
      } else if (e.code === "KeyM") {
        if (scene === "menu") {
          bgmMenuOpen = !bgmMenuOpen;
        } else {
          audio.muted = !audio.muted;
          updateAudio(state.engine, state.rpm);
        }
      }

      if (scene === "timeflight" || scene === "freeflight" || scene === "coop") {
        if ((state.crashed || state.landedSuccess) && (e.code === "Enter" || e.code === "Space")) {
          if (scene === "coop") {
            respawnCoopAtNearestRunway();
          } else {
            resetFlight(scene);
          }
          return;
        }
        if (e.code === "KeyE" && !state.crashed) {
          state.engine = !state.engine;
          if (state.engine && state.throttle < 0.15) state.throttle = 0.25;
        } else if (e.code === "KeyG" && !state.crashed) {
          toggleGear();
        } else if (e.code === "KeyB" && !state.crashed) {
          state.input.brake = true;
        } else if (e.code === "KeyR") {
          resetFlight(scene);
        } else if (e.code === "KeyF") {
          toggleFullscreen();
        } else if (e.code === "Escape") {
          updateAudio(false, 0);
          if (scene === "coop") leaveCoopRoom();
          scene = "menu";
        }
      }
    },
    { passive: false }
  );

  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
    if (e.code === "KeyB") {
      state.input.brake = false;
    }
  });

  window.addEventListener("blur", () => {
    keys.clear();
    state.input.throttleUp = false;
    state.input.throttleDown = false;
    state.input.noseUp = false;
    state.input.noseDown = false;
    state.input.brake = false;
  });

  function spawnCrashParticles(burstCount) {
    for (let i = 0; i < burstCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 260;
      const isFire = i % 2 === 0;
      if (isFire) {
        state.flames.push({
          x: state.x + (Math.random() - 0.5) * 44,
          y: state.y + (Math.random() - 0.5) * 14,
          vx: Math.cos(ang) * spd * 0.55,
          vy: -Math.abs(Math.sin(ang) * spd * 0.7) - 35,
          size: 10 + Math.random() * 14,
          alpha: 0.95,
          hue: Math.random() < 0.5 ? "#f97316" : "#facc15"
        });
      } else {
        state.smoke.push({
          x: state.x + (Math.random() - 0.5) * 40,
          y: state.y - 6,
          vx: Math.cos(ang) * spd * 0.65,
          vy: -Math.abs(Math.sin(ang) * spd * 0.65) - 55,
          size: 12 + Math.random() * 18,
          alpha: 0.92,
          color: Math.random() < 0.5 ? "#1e293b" : "#475569"
        });
      }
    }

    const parts = [
      { w: 18, h: 6, color: "#94a3b8" },
      { w: 14, h: 5, color: "#ea580c" },
      { w: 22, h: 4, color: "#334155" },
      { w: 12, h: 12, color: "#0284c7" },
      { w: 16, h: 5, color: "#cbd5e1" },
      { w: 10, h: 4, color: "#1e293b" }
    ];
    for (let i = 0; i < 12; i++) {
      const p = parts[i % parts.length];
      const ang = -Math.PI * (0.15 + Math.random() * 0.7);
      const spd = 90 + Math.random() * 240;
      state.debris.push({
        x: state.x + (Math.random() - 0.5) * 24,
        y: state.y - 6,
        vx: Math.cos(ang) * spd + state.vx * 0.25,
        vy: Math.sin(ang) * spd - 60,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 14,
        w: p.w,
        h: p.h,
        color: p.color
      });
    }
  }

  function triggerCrash(reason) {
    if (state.crashed) return;
    state.crashed = true;
    state.crashReason = reason;
    state.crashTimer = 0;
    state.engine = false;
    state.throttle = 0;
    state.reversing = false;
    state.shake = 22;
    updateAudio(false, 0);

    spawnCrashParticles(36);
  }

  // Realistic 2D Aerodynamics & Flight Physics (with Weather Wind & Turbulence)
  function updateFlight(dt) {
    const weather = getActiveWeather();

    if (state.statusTimer > 0) {
      state.statusTimer -= dt;
    }

    if (state.shake > 0) {
      state.shake = Math.max(0, state.shake - dt * 32);
    }

    for (let i = state.smoke.length - 1; i >= 0; i--) {
      const s = state.smoke[i];
      s.x += (s.vx - weather.windStrength * 38) * dt;
      s.y += s.vy * dt;
      s.vx *= Math.pow(0.55, dt);
      s.vy -= 26 * dt;
      s.size += 18 * dt;
      s.alpha -= 0.36 * dt;
      if (s.alpha <= 0) state.smoke.splice(i, 1);
    }

    for (let i = state.flames.length - 1; i >= 0; i--) {
      const f = state.flames[i];
      f.x += (f.vx - weather.windStrength * 24) * dt;
      f.y += f.vy * dt;
      f.vy -= 45 * dt;
      f.size = Math.max(1, f.size - 10 * dt);
      f.alpha -= 1.35 * dt;
      if (f.alpha <= 0) state.flames.splice(i, 1);
    }

    for (let i = state.debris.length - 1; i >= 0; i--) {
      const d = state.debris[i];
      d.vy += 480 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.rot += d.vrot * dt;
      if (d.y >= -3) {
        d.y = -3;
        d.vy = -d.vy * 0.25;
        d.vx *= 0.65;
        d.vrot *= 0.5;
      }
    }

    for (let i = state.trails.length - 1; i >= 0; i--) {
      const t = state.trails[i];
      t.alpha -= 0.7 * dt;
      if (t.alpha <= 0) state.trails.splice(i, 1);
    }

    for (const c of clouds) {
      c.x -= c.speed * (1 + weather.windStrength * 1.35) * dt;
      while (c.x < state.camX - 2500) {
        c.x += 5200;
      }
      while (c.x > state.camX + 2700) {
        c.x -= 5200;
      }
    }

    if (state.crashed) {
      state.crashTimer += dt;
      state.vy += 420 * dt;
      state.x += state.vx * dt;
      state.y += state.vy * dt;
      state.vx *= Math.pow(0.22, dt);
      if (state.y >= -10) {
        state.y = -10;
        state.vy = 0;
        state.vx *= Math.pow(0.06, dt);
      }

      state.fireEmitTimer += dt;
      while (state.fireEmitTimer >= 0.045) {
        state.fireEmitTimer -= 0.045;
        const offset = (Math.random() - 0.5) * 46;
        state.flames.push({
          x: state.x + offset,
          y: state.y - 4,
          vx: (Math.random() - 0.5) * 28,
          vy: -45 - Math.random() * 55,
          size: 8 + Math.random() * 10,
          alpha: 0.9,
          hue: Math.random() < 0.45 ? "#facc15" : "#f97316"
        });
        if (Math.random() < 0.75) {
          state.smoke.push({
            x: state.x + offset * 0.8,
            y: state.y - 14,
            vx: -12 + (Math.random() - 0.5) * 26,
            vy: -55 - Math.random() * 45,
            size: 11 + Math.random() * 12,
            alpha: 0.78,
            color: Math.random() < 0.55 ? "#1e293b" : "#475569"
          });
        }
      }

      state.camX += (state.x + (isPortrait ? 30 : 90) - state.camX) * Math.min(1, dt * 4);
      state.camY += (Math.min(-140, state.y - 70) - state.camY) * Math.min(1, dt * 4);
      return;
    }

    if ((scene === "timeflight" || scene === "coop") && !state.landedSuccess) {
      state.elapsedTime += dt;
    }

    const targetGear = state.gearDown ? 1.0 : 0.0;
    state.gearDeploy += (targetGear - state.gearDeploy) * Math.min(1, dt * 4.5);
    if (Math.abs(targetGear - state.gearDeploy) < 0.01) {
      state.gearDeploy = targetGear;
    }

    const thrUp = state.input.throttleUp || keys.has("KeyD") || keys.has("ArrowRight");
    const thrDown = state.input.throttleDown || keys.has("KeyA") || keys.has("ArrowLeft");
    const noseUp = state.input.noseUp || keys.has("KeyW") || keys.has("ArrowUp");
    const noseDown = state.input.noseDown || keys.has("KeyS") || keys.has("ArrowDown");
    const braking = state.input.brake || keys.has("Space") || keys.has("KeyB");
    state.brake = braking;

    if (thrUp) {
      if (!state.engine) state.engine = true;
      state.throttle = Math.min(1, state.throttle + 0.55 * dt);
    }
    if (thrDown) {
      state.throttle = Math.max(0, state.throttle - 0.55 * dt);
    }

    const targetRpm = state.engine ? 0.14 + state.throttle * 0.86 : 0;
    state.rpm += (targetRpm - state.rpm) * Math.min(1, dt * 3.2);
    updateAudio(state.engine, state.rpm);

    state.propPhase += (2 + state.rpm * 46) * dt;

    const targetElev = (noseUp ? 1 : 0) - (noseDown ? 1 : 0);
    state.elevator += (targetElev - state.elevator) * Math.min(1, dt * 10);

    const speedPx = Math.hypot(state.vx, state.vy);
    state.airspeedKts = speedPx * 0.22;

    const controlAuthority = Math.min(1.15, Math.max(0.12, state.airspeedKts / 95));

    if (state.onGround) {
      const runway = getRunwayAt(state.x);

      if (!runway) {
        triggerCrash("KELUAR DARI LANDASAN PACU (RUNWAY OVERRUN)!");
        return;
      }

      if (state.elevator > 0.05 && state.vx > 0 && state.airspeedKts > 78) {
        const targetGroundPitch = -0.22 * state.elevator * Math.min(1, (state.airspeedKts - 75) / 35);
        state.pitch += (targetGroundPitch - state.pitch) * Math.min(1, dt * 5);
      } else {
        state.pitch += (-0.015 - state.pitch) * Math.min(1, dt * 8);
      }
      state.pitchRate = 0;

      const maxThrustAccel = 275;
      const thrustAccel = state.rpm * maxThrustAccel;
      const aeroDrag = 0.00028 * state.vx * Math.abs(state.vx);
      const rollDecel = state.vx * 0.14;
      const brakePower = weather.wetRunway ? 255 : 310;

      if (braking && !thrUp) {
        if (state.vx > 8) {
          state.reversing = false;
          state.vx = Math.max(0, state.vx - (brakePower + aeroDrag + rollDecel) * dt);
        } else {
          state.reversing = true;
          state.throttle = 0;
          const reverseAccel = 145;
          state.vx = Math.max(-115, state.vx - (reverseAccel + rollDecel) * dt);
        }
      } else {
        state.reversing = false;
        state.vx += (thrustAccel - aeroDrag - rollDecel) * dt;
        if (state.vx < 0 && thrustAccel <= 1) {
          state.vx = Math.min(0, state.vx + 160 * dt);
        }
      }

      const liftFactor = state.vx > 0 ? Math.max(0, -state.pitch + 0.045) : 0;
      const liftAccel = state.vx > 0 ? state.vx * state.vx * 0.0031 * liftFactor : 0;
      const gravity = 330;

      if (liftAccel > gravity && state.vx > 0 && state.airspeedKts >= 96) {
        state.onGround = false;
        state.reversing = false;
        state.vy = -28;
        showStatus("AIRBORNE — TEKAN [GEAR] UNTUK MELIPAT RODA", 2.8);
      } else {
        state.vy = 0;
        state.y = -24 + state.gearCompression;
        state.gearCompression *= Math.pow(0.05, dt);
      }
    } else {
      state.reversing = false;
      const gravity = 330;
      const gamma = speedPx > 15 ? Math.atan2(state.vy, Math.max(10, state.vx)) : 0;

      const rawAoa = gamma - state.pitch;
      state.aoa = Math.max(-0.6, Math.min(0.6, rawAoa));

      const aoaDeg = (state.aoa * 180) / Math.PI;
      state.stalling = state.airspeedKts < 72 || aoaDeg > 20;
      state.overspeed = state.airspeedKts > 225;

      // Subtle atmospheric turbulence during rain
      const turbWave =
        weather.turbulence > 0
          ? (Math.sin(state.strobeTimer * 7.3) * 0.6 + Math.cos(state.strobeTimer * 13.1) * 0.4) *
            weather.turbulence
          : 0;

      const desiredPitchRate = -state.elevator * 1.15 * controlAuthority + turbWave * 0.22;
      const weathervaneTorque = (gamma - state.pitch) * 0.65 * controlAuthority;
      const stallDropTorque = state.stalling ? 0.85 : 0;

      state.pitchRate += (desiredPitchRate + weathervaneTorque + stallDropTorque - state.pitchRate * 3.8) * dt * 6;
      state.pitch += state.pitchRate * dt;
      state.pitch = Math.max(-0.78, Math.min(0.78, state.pitch));

      const thrustMag = state.rpm * 285;
      const tx = Math.cos(state.pitch) * thrustMag;
      const ty = Math.sin(state.pitch) * thrustMag;

      const effectiveAoa = state.stalling ? state.aoa * 0.35 : state.aoa + 0.055;
      const cl = Math.max(-0.8, Math.min(1.45, effectiveAoa * 5.2));
      const liftMag = 0.00145 * speedPx * speedPx * cl;

      const lx = Math.sin(gamma) * liftMag;
      const ly = -Math.cos(gamma) * liftMag;

      const gearDragPenalty = state.gearDeploy * 0.000018;
      const cd = 0.00030 + gearDragPenalty + (state.stalling ? 0.0011 : 0.00045 * cl * cl);
      const dragMag = cd * speedPx * speedPx;
      const dx = -Math.cos(gamma) * dragMag - weather.windStrength * 14;
      const dy = -Math.sin(gamma) * dragMag + turbWave * 36;

      const ax = tx + lx + dx;
      const ay = ty + ly + dy + gravity;

      state.vx = Math.max(40, state.vx + ax * dt);
      state.vy += ay * dt;

      state.gForce = Math.max(-1.5, Math.min(4.0, 1.0 - (ay - gravity) / gravity));
    }

    state.x += state.vx * dt;
    state.y += state.vy * dt;

    state.altitudeFt = Math.max(0, Math.round((-state.y - 24) * 2.4));
    state.vsiFpm = Math.round(-state.vy * 4.5);

    state.trailTimer += dt;
    if (!state.onGround && state.airspeedKts > 115 && state.trailTimer >= 0.04) {
      state.trailTimer = 0;
      const tailX = state.x - Math.cos(state.pitch) * 44;
      const tailY = state.y - Math.sin(state.pitch) * 44;
      state.trails.push({ x: tailX, y: tailY, alpha: 0.45 });
    }

    if (scene === "timeflight" || scene === "coop") {
      for (const ring of skyRings) {
        if (!ring.passed && Math.hypot(state.x - ring.x, state.y - ring.y) <= ring.r + 22) {
          ring.passed = true;
          state.bonusSeconds += 3;
          showStatus("CHECKPOINT RING! BONUS -3 DETIK", 2.5);
        }
      }
    }

    if (state.y < -2600) {
      state.vy += 160 * dt;
      if (state.statusTimer <= 0) {
        showStatus("KETINGGIAN MAKSIMUM — UDARA TIPIS", 1.5);
      }
    }

    if (!state.onGround && state.y >= -24) {
      const runway = getRunwayAt(state.x);
      const verticalImpact = state.vy;
      const pitchDeg = (state.pitch * 180) / Math.PI;

      if (state.gearDeploy < 0.85) {
        triggerCrash("BELLY LANDING CRASH — RODA BELUM DITURUNKAN!");
        return;
      }

      if (!runway) {
        triggerCrash("MENDARAT DI LUAR LANDASAN PACU (RUNWAY)!");
        return;
      }

      if (verticalImpact > 210 || pitchDeg > 14 || pitchDeg < -24) {
        triggerCrash(
          verticalImpact > 210
            ? "HARD LANDING — KECEPATAN TURUN TERLALU TINGGI!"
            : "SUDUT PENDARATAN TIDAK STABIL!"
        );
        return;
      }

      state.onGround = true;
      state.y = -24;
      state.gearCompression = Math.min(7, verticalImpact * 0.035);
      state.vy = 0;

      if (verticalImpact < 85) {
        state.landingRating = "BUTTER TOUCHDOWN! (SEMPURNA)";
      } else if (verticalImpact < 145) {
        state.landingRating = "SMOOTH LANDING (MULUS)";
      } else {
        state.landingRating = "FIRM LANDING (AMAN)";
      }

      showStatus(`${state.landingRating} — TAHAN [BRAKE] UNTUK REM / MUNDUR`, 4.0);
    }

    // Co-op Flight: landing at any destination airport advances the shared route to the next airport
    if (scene === "coop" && state.onGround && !state.crashed) {
      const landedAp = getRunwayAt(state.x);
      if (landedAp && landedAp.index >= 1 && state.airspeedKts < 14 && coopFlight.lastLegAnnounced < landedAp.index) {
        coopFlight.lastLegAnnounced = landedAp.index;
        const nextAp = getAirportByIndex(landedAp.index + 1);
        coopFlight.legIndex = Math.max(coopFlight.legIndex, nextAp.index);
        showStatus(
          `CO-OP TIBA DI ${landedAp.code}! DORONG [THR +] UNTUK LANJUT KE ${nextAp.code}`,
          4.5
        );
        if (coopFlight.active) {
          coopRoom._pushMyState(true);
        }
      }
    }

    if (
      scene === "timeflight" &&
      state.onGround &&
      !state.landedSuccess &&
      state.x >= DESTINATION_AIRPORT.startX &&
      state.x <= DESTINATION_AIRPORT.endX &&
      state.airspeedKts < 12
    ) {
      state.landedSuccess = true;
      state.engine = false;
      state.throttle = 0;
      updateAudio(false, 0);

      state.finalTime = Math.max(1, Math.round(state.elapsedTime - state.bonusSeconds));
      if (bestTime === null || state.finalTime < bestTime) {
        bestTime = state.finalTime;
        localStorage.setItem(BEST_KEY, String(bestTime));
      }
      const activeWx = getActiveWeather();
      submitLeaderboardScore(
        state.finalTime,
        activeWx.id === "hujan" ? "HUJAN" : "CERAH",
        state.landingRating || "SMOOTH LANDING"
      );
      scene = "score";
      return;
    }

    const baseLookX = state.vx < -5 ? (isPortrait ? -40 : -80) : isPortrait ? 115 : 230;
    const lookAheadX = baseLookX + Math.max(-90, Math.min(isPortrait ? 130 : 210, state.vx * 0.28));
    const targetCamX = state.x + lookAheadX;
    const baseCamY = isPortrait ? -185 : -130;
    const targetCamY = Math.min(baseCamY, state.y - (isPortrait ? 110 : 75) + state.vy * 0.14);

    const targetZoom = state.altitudeFt > 600 ? Math.max(0.76, 1 - (state.altitudeFt - 600) / 7500) : 1.0;

    state.camX += (targetCamX - state.camX) * Math.min(1, dt * 7);
    state.camY += (targetCamY - state.camY) * Math.min(1, dt * 6);
    state.camZoom += (targetZoom - state.camZoom) * Math.min(1, dt * 3);
  }

  // =========================================================================
  // RENDERING
  // =========================================================================

  function setTextShadow(enabled) {
    if (enabled) {
      ctx.shadowColor = "rgba(4, 12, 28, 0.65)";
      ctx.shadowBlur = 4;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 1;
    } else {
      ctx.shadowColor = "transparent";
      ctx.shadowBlur = 0;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;
    }
  }

  function drawGlassButton(rect, options) {
    const {
      title = "",
      sub = "",
      pressed = false,
      radius = 14,
      tint = "rgba(255, 255, 255, 0.22)",
      border = "rgba(255, 255, 255, 0.65)",
      titleFont = "bold 18px sans-serif",
      subFont = "bold 11px monospace"
    } = options;

    ctx.save();
    const cx = rect.x + rect.w * 0.5;
    const cy = rect.y + rect.h * 0.5;
    if (pressed) {
      ctx.translate(cx, cy);
      ctx.scale(0.93, 0.93);
      ctx.translate(-cx, -cy);
    }

    pathRoundRect(rect.x, rect.y, rect.w, rect.h, radius);
    ctx.fillStyle = tint;
    ctx.fill();

    const sheenH = Math.min(rect.h * 0.45, 24);
    pathRoundRect(rect.x + 1.5, rect.y + 1.5, rect.w - 3, sheenH, Math.max(4, radius - 2));
    ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
    ctx.fill();

    pathRoundRect(rect.x, rect.y, rect.w, rect.h, radius);
    ctx.strokeStyle = border;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    setTextShadow(true);
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    if (sub) {
      ctx.font = titleFont;
      ctx.fillText(title, cx, cy - 10);
      ctx.font = subFont;
      ctx.fillStyle = "rgba(255, 255, 255, 0.95)";
      ctx.fillText(sub, cx, cy + 14);
    } else {
      ctx.font = titleFont;
      ctx.fillText(title, cx, cy);
    }

    setTextShadow(false);
    ctx.restore();
  }

  function drawSkyGradient(altFt, env) {
    const highAlt = Math.min(1, altFt / 5000);
    const spaceDark = [5, 14, 34];

    const topCol = lerpRgb(env.top, spaceDark, highAlt * 0.65);
    const midCol = lerpRgb(env.mid, env.top, highAlt * 0.45);
    const horCol = env.hor;

    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, rgbStr(topCol));
    grad.addColorStop(0.62, rgbStr(midCol));
    grad.addColorStop(1, rgbStr(horCol));

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Clear-sky celestial elements (dimmed / hidden behind overcast cloud cover during rain)
    const clearSkyVis = Math.max(0, 1 - env.overcast * 1.45);

    // Twinkling Stars
    const starVis = Math.max(0, Math.min(1, (env.night - 0.2) / 0.65)) * clearSkyVis;
    if (starVis > 0.01) {
      for (const s of stars) {
        const sx = ((s.nx * W * 1.4 - state.camX * 0.008) % W + W) % W;
        const sy = s.ny * H;
        const twinkle = 0.55 + 0.45 * Math.sin(state.strobeTimer * s.twinkleSpeed + s.phase);
        ctx.fillStyle = `rgba(255, 255, 255, ${(starVis * twinkle * 0.92).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, s.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Glowing Moon
    if (env.night > 0.22 && clearSkyVis > 0.02) {
      const moonAlpha = Math.min(1, (env.night - 0.22) / 0.55) * clearSkyVis;
      const moonX = W * 0.24 - ((state.camX * 0.003) % 160);
      const moonY = Math.max(85, H * 0.22 - Math.sin(Math.min(1, env.night) * Math.PI * 0.5) * 35);

      const moonHalo = ctx.createRadialGradient(moonX, moonY, 12, moonX, moonY, 130);
      moonHalo.addColorStop(0, `rgba(241, 245, 249, ${(0.45 * moonAlpha).toFixed(3)})`);
      moonHalo.addColorStop(0.35, `rgba(186, 230, 253, ${(0.18 * moonAlpha).toFixed(3)})`);
      moonHalo.addColorStop(1, "rgba(186, 230, 253, 0)");
      ctx.fillStyle = moonHalo;
      ctx.beginPath();
      ctx.arc(moonX, moonY, 130, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(248, 250, 252, ${(0.96 * moonAlpha).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(moonX, moonY, 24, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(203, 213, 225, ${(0.45 * moonAlpha).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(moonX - 7, moonY - 5, 5, 0, Math.PI * 2);
      ctx.arc(moonX + 8, moonY + 4, 4, 0, Math.PI * 2);
      ctx.arc(moonX - 2, moonY + 9, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sun & Volumetric Light Rays
    const twilightFactor = Math.max(env.sunset, env.dawn * 0.95, env.dusk);
    if (env.night < 0.88 && clearSkyVis > 0.02) {
      const sunAlpha = Math.max(0, Math.min(1, (0.88 - env.night) / 0.52)) * clearSkyVis;
      const isMorning = env.dawn > env.dusk;
      const sunX = isMorning
        ? W * 0.76 - ((state.camX * 0.004) % 180)
        : W * 0.72 - ((state.camX * 0.004) % 180);
      const lowHorizonDrop = twilightFactor * (H * 0.30);
      const sunY = Math.min(H * 0.64, 108 + altFt * 0.02 + lowHorizonDrop);

      if (twilightFactor > 0.15) {
        const rayAlpha = Math.min(0.24, twilightFactor * 0.26 * sunAlpha);
        const rayColor = isMorning ? "254, 215, 170" : "251, 146, 60";
        ctx.save();
        for (let r = 0; r < 6; r++) {
          const baseAngle = Math.PI * 0.58 + (r - 2.5) * 0.19 + Math.sin(state.strobeTimer * 0.35 + r) * 0.02;
          const spread = 0.065 + (r % 2) * 0.025;
          const rayLen = Math.max(W, H) * 1.15;

          const rayGrad = ctx.createLinearGradient(
            sunX,
            sunY,
            sunX + Math.cos(baseAngle) * rayLen,
            sunY + Math.sin(baseAngle) * rayLen
          );
          rayGrad.addColorStop(0, `rgba(${rayColor}, ${(rayAlpha * 1.25).toFixed(3)})`);
          rayGrad.addColorStop(0.55, `rgba(${rayColor}, ${(rayAlpha * 0.45).toFixed(3)})`);
          rayGrad.addColorStop(1, `rgba(${rayColor}, 0)`);

          ctx.fillStyle = rayGrad;
          ctx.beginPath();
          ctx.moveTo(sunX, sunY);
          ctx.lineTo(
            sunX + Math.cos(baseAngle - spread) * rayLen,
            sunY + Math.sin(baseAngle - spread) * rayLen
          );
          ctx.lineTo(
            sunX + Math.cos(baseAngle + spread) * rayLen,
            sunY + Math.sin(baseAngle + spread) * rayLen
          );
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      const coreColor =
        isMorning && env.dawn > 0.25
          ? "rgba(255, 247, 237, "
          : env.sunset > 0.35
          ? "rgba(255, 237, 213, "
          : "rgba(255, 253, 232, ";
      const glowColor =
        isMorning && env.dawn > 0.25
          ? "rgba(253, 186, 116, "
          : env.sunset > 0.35
          ? "rgba(249, 115, 22, "
          : "rgba(254, 240, 138, ";

      const haloRadius = 175 + twilightFactor * 55;
      const sunGrad = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, haloRadius);
      sunGrad.addColorStop(0, `${coreColor}${(0.96 * sunAlpha).toFixed(3)})`);
      sunGrad.addColorStop(0.28, `${glowColor}${(0.52 * sunAlpha).toFixed(3)})`);
      sunGrad.addColorStop(0.65, `${glowColor}${(0.16 * sunAlpha).toFixed(3)})`);
      sunGrad.addColorStop(1, `${glowColor}0)`);
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(sunX, sunY, haloRadius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Warm Horizon Atmospheric Glow Band
    if (twilightFactor > 0.05 && clearSkyVis > 0.05) {
      const bandGrad = ctx.createLinearGradient(0, H * 0.48, 0, H);
      bandGrad.addColorStop(0, "rgba(251, 146, 60, 0)");
      if (env.dawn > env.dusk) {
        bandGrad.addColorStop(0.65, `rgba(253, 186, 116, ${(env.dawn * 0.26 * clearSkyVis).toFixed(3)})`);
        bandGrad.addColorStop(1, `rgba(244, 114, 182, ${(env.dawn * 0.22 * clearSkyVis).toFixed(3)})`);
      } else {
        bandGrad.addColorStop(0.65, `rgba(249, 115, 22, ${(twilightFactor * 0.34 * clearSkyVis).toFixed(3)})`);
        bandGrad.addColorStop(1, `rgba(190, 24, 93, ${(env.dusk * 0.20 * clearSkyVis).toFixed(3)})`);
      }
      ctx.fillStyle = bandGrad;
      ctx.fillRect(0, H * 0.48, W, H * 0.52);
    }

    // Soft High-Altitude Overcast Cloud Veil at the Top (Smoothly fades in during rain)
    if (env.overcast > 0.02) {
      drawGatheredTopClouds(env);
    }
  }

  function drawGatheredTopClouds(env) {
    const w = env.weather;
    const overcastRatio = Math.min(1, env.overcast / 0.62);

    let upperCloud = [68, 82, 102];
    let lowerCloud = [98, 114, 134];

    if (env.night > 0) {
      upperCloud = lerpRgb(upperCloud, [10, 16, 28], env.night * 0.85);
      lowerCloud = lerpRgb(lowerCloud, [16, 24, 40], env.night * 0.85);
    }

    const ceilingHeight = 96;
    const topAlpha = 0.42 * overcastRatio;

    const canopyGrad = ctx.createLinearGradient(0, 0, 0, ceilingHeight);
    canopyGrad.addColorStop(0, rgbStr(upperCloud, topAlpha));
    canopyGrad.addColorStop(0.55, rgbStr(lowerCloud, topAlpha * 0.65));
    canopyGrad.addColorStop(1, rgbStr(lowerCloud, 0));
    ctx.fillStyle = canopyGrad;
    ctx.fillRect(0, 0, W, ceilingHeight);

    const drift = state.camX * 0.05 + state.strobeTimer * (10 + w.windStrength * 20);
    const step = 135;
    const startX = -step * 2;
    const endX = W + step * 2;

    ctx.fillStyle = rgbStr(upperCloud, topAlpha * 0.5);
    ctx.beginPath();
    for (let sx = startX; sx <= endX; sx += step) {
      const worldIndex = Math.floor((sx + drift * 0.6) / step);
      const offset = ((sx + drift * 0.6) % step + step) % step;
      const drawX = sx - offset + step * 0.5;
      const wave = Math.sin(worldIndex * 1.7) * 12 + Math.cos(worldIndex * 2.9) * 7;
      const puffY = 26 + wave * 0.45;
      const puffR = 54 + Math.abs(Math.sin(worldIndex * 3.1)) * 16;
      ctx.moveTo(drawX + puffR, puffY);
      ctx.arc(drawX, puffY, puffR, 0, Math.PI * 2);
    }
    ctx.fill();
  }

  function drawRainAndWeatherMist(env) {
    const w = env.weather;
    if (w.rainCount <= 0 && w.mistAlpha <= 0) return;

    // Atmospheric low-visibility rain mist
    if (w.mistAlpha > 0) {
      const mistCol = lerpRgb([186, 202, 220], [18, 28, 44], env.night * 0.85);
      const mistGrad = ctx.createLinearGradient(0, H * 0.35, 0, H);
      mistGrad.addColorStop(0, rgbStr(mistCol, 0));
      mistGrad.addColorStop(1, rgbStr(mistCol, w.mistAlpha));
      ctx.fillStyle = mistGrad;
      ctx.fillRect(0, H * 0.35, W, H * 0.65);
    }

    // Aircraft-Velocity-Responsive Rain Streaks (2 depth passes for 2.5D realism)
    if (w.rainCount > 0) {
      const exposure = 0.026; // Motion-blur streak persistence time (seconds)
      const maxStreak = 42;

      const farCol =
        env.night > 0.5
          ? `rgba(186, 214, 242, ${(w.rainAlpha * 0.58).toFixed(2)})`
          : `rgba(226, 238, 252, ${(w.rainAlpha * 0.72).toFixed(2)})`;
      const nearCol =
        env.night > 0.5
          ? `rgba(205, 228, 250, ${(w.rainAlpha * 0.85).toFixed(2)})`
          : `rgba(240, 248, 255, ${w.rainAlpha.toFixed(2)})`;

      ctx.save();
      ctx.lineCap = "round";

      // Pass 1: Background finer raindrops
      ctx.strokeStyle = farCol;
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      for (let i = 0; i < w.rainCount; i++) {
        const d = rainDrops[i];
        if (d.depth >= 0.95) continue;

        let dx = d.relVx * exposure;
        let dy = d.relVy * exposure;
        const len = Math.hypot(dx, dy);
        if (len > maxStreak) {
          const scale = maxStreak / len;
          dx *= scale;
          dy *= scale;
        }

        const rx = d.nx * W;
        const ry = d.ny * H;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx + dx, ry + dy);
      }
      ctx.stroke();

      // Pass 2: Foreground closer raindrops
      ctx.strokeStyle = nearCol;
      ctx.lineWidth = 1.55;
      ctx.beginPath();
      for (let i = 0; i < w.rainCount; i++) {
        const d = rainDrops[i];
        if (d.depth < 0.95) continue;

        let dx = d.relVx * exposure;
        let dy = d.relVy * exposure;
        const len = Math.hypot(dx, dy);
        if (len > maxStreak) {
          const scale = maxStreak / len;
          dx *= scale;
          dy *= scale;
        }

        const rx = d.nx * W;
        const ry = d.ny * H;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx + dx, ry + dy);
      }
      ctx.stroke();

      ctx.restore();
    }
  }

  function drawParallaxMountains(env, customHorizonY = null) {
    const horizonScreenY = customHorizonY !== null ? customHorizonY : H * 0.5 - state.camY * state.camZoom;

    let farCol = [91, 134, 181];
    let nearCol = [59, 110, 140];

    if (env.sunset > 0) {
      farCol = lerpRgb(farCol, [118, 68, 96], env.sunset);
      nearCol = lerpRgb(nearCol, [76, 42, 68], env.sunset);
    }
    if (env.dawn > 0) {
      farCol = lerpRgb(farCol, [132, 86, 118], env.dawn * 0.65);
      nearCol = lerpRgb(nearCol, [82, 54, 86], env.dawn * 0.65);
    }
    if (env.overcast > 0) {
      farCol = lerpRgb(farCol, [74, 88, 108], env.overcast * 0.85);
      nearCol = lerpRgb(nearCol, [52, 66, 84], env.overcast * 0.85);
    }
    if (env.night > 0) {
      farCol = lerpRgb(farCol, [13, 24, 48], env.night);
      nearCol = lerpRgb(nearCol, [8, 16, 34], env.night);
    }

    // Far Mountain Range
    ctx.fillStyle = rgbStr(farCol);
    ctx.beginPath();
    ctx.moveTo(0, H);
    const step1 = 220;
    const start1 = Math.floor((state.camX * 0.14 - W) / step1) * step1;
    for (let wx = start1; wx <= start1 + W + step1 * 3; wx += step1) {
      const sx = wx - state.camX * 0.14 + W * 0.5;
      const peakH = 155 + Math.abs(Math.sin(wx * 0.0031) * 175 + Math.cos(wx * 0.0017) * 90);
      ctx.lineTo(sx, horizonScreenY - peakH * 0.68);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();

    // Warm Sunset / Dawn Rim Glow on Mountain Ridge
    const ridgeGlow = Math.max(env.dusk, env.dawn * 0.9);
    if (ridgeGlow > 0.1) {
      ctx.strokeStyle =
        env.dawn > env.dusk
          ? `rgba(254, 215, 170, ${(ridgeGlow * 0.42).toFixed(3)})`
          : `rgba(251, 146, 60, ${(ridgeGlow * 0.48).toFixed(3)})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let wx = start1; wx <= start1 + W + step1 * 3; wx += step1) {
        const sx = wx - state.camX * 0.14 + W * 0.5;
        const peakH = 155 + Math.abs(Math.sin(wx * 0.0031) * 175 + Math.cos(wx * 0.0017) * 90);
        const py = horizonScreenY - peakH * 0.68;
        if (wx === start1) ctx.moveTo(sx, py);
        else ctx.lineTo(sx, py);
      }
      ctx.stroke();
    }

    // Near Foothills
    ctx.fillStyle = rgbStr(nearCol);
    ctx.beginPath();
    ctx.moveTo(0, H);
    const step2 = 160;
    const start2 = Math.floor((state.camX * 0.30 - W) / step2) * step2;
    for (let wx = start2; wx <= start2 + W + step2 * 3; wx += step2) {
      const sx = wx - state.camX * 0.30 + W * 0.5;
      const hillH = 72 + Math.abs(Math.sin(wx * 0.0052 + 1.4) * 98);
      ctx.lineTo(sx, horizonScreenY - hillH * 0.56);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
  }

  // Low-Rise City Skyline in Front of Mountains
  function drawCitySkyline(env, customHorizonY = null) {
    const horizonScreenY = customHorizonY !== null ? customHorizonY : H * 0.5 - state.camY * state.camZoom;
    const parallax = 0.46;
    const blockW = 240;
    const startBlock = Math.floor((state.camX * parallax - W) / blockW) * blockW;
    const endBlock = startBlock + W + blockW * 3;

    const twilightGlow = Math.max(env.dusk, env.dawn * 0.85, env.night * 0.65);
    if (twilightGlow > 0.12) {
      const hazeGrad = ctx.createLinearGradient(0, horizonScreenY - 78, 0, horizonScreenY + 12);
      hazeGrad.addColorStop(0, "rgba(251, 191, 36, 0)");
      hazeGrad.addColorStop(
        0.75,
        env.night > 0.65
          ? `rgba(245, 158, 11, ${(env.night * 0.16).toFixed(3)})`
          : `rgba(251, 146, 60, ${(twilightGlow * 0.24).toFixed(3)})`
      );
      hazeGrad.addColorStop(1, "rgba(251, 191, 36, 0)");
      ctx.fillStyle = hazeGrad;
      ctx.fillRect(0, horizonScreenY - 78, W, 90);
    }

    let bldgBack = [46, 78, 112];
    let bldgFront = [34, 60, 90];
    if (env.sunset > 0) {
      bldgBack = lerpRgb(bldgBack, [58, 36, 62], env.sunset * 0.85);
      bldgFront = lerpRgb(bldgFront, [42, 26, 48], env.sunset * 0.85);
    }
    if (env.overcast > 0) {
      bldgBack = lerpRgb(bldgBack, [36, 46, 62], env.overcast * 0.85);
      bldgFront = lerpRgb(bldgFront, [26, 34, 48], env.overcast * 0.85);
    }
    if (env.night > 0) {
      bldgBack = lerpRgb(bldgBack, [12, 20, 38], env.night);
      bldgFront = lerpRgb(bldgFront, [8, 14, 28], env.night);
    }

    const windowGlow = Math.max(env.lowLight, env.dusk * 0.88, env.dawn * 0.62);

    for (let bx = startBlock; bx <= endBlock; bx += blockW) {
      const idx = Math.round(bx / blockW);
      const clusterWave = Math.sin(idx * 0.72) + Math.cos(idx * 0.31);
      if (clusterWave < -0.55) continue;

      const screenBaseX = bx - state.camX * parallax + W * 0.5;
      const bldgCount = 5;

      for (let i = 0; i < bldgCount; i++) {
        const seed = Math.abs(Math.sin(idx * 19.37 + i * 7.91));
        const seed2 = Math.abs(Math.cos(idx * 11.13 + i * 13.7));

        const bw = 24 + Math.round(seed * 18);
        const bh = 16 + Math.round(seed2 * 38);
        const offsetX = i * 44 + Math.round(seed * 8);
        const x = screenBaseX + offsetX;
        const y = horizonScreenY - bh;

        ctx.fillStyle = i % 2 === 0 ? rgbStr(bldgBack) : rgbStr(bldgFront);
        ctx.fillRect(x, y, bw, bh + 18);

        if (twilightGlow > 0.18 && env.night < 0.85) {
          ctx.fillStyle =
            env.dawn > env.dusk
              ? `rgba(254, 215, 170, ${(twilightGlow * 0.35).toFixed(3)})`
              : `rgba(251, 146, 60, ${(twilightGlow * 0.42).toFixed(3)})`;
          ctx.fillRect(x, y, bw, 1.8);
        }

        if (bh > 42 && seed > 0.55) {
          ctx.fillStyle = rgbStr(bldgFront);
          ctx.fillRect(x + bw * 0.3, y - 5, bw * 0.4, 5);
          ctx.fillRect(x + bw * 0.5 - 0.8, y - 13, 1.6, 8);

          if (windowGlow > 0.25 && Math.floor(state.strobeTimer * 2 + i) % 2 === 0) {
            ctx.fillStyle = `rgba(239, 68, 68, ${(windowGlow * 0.85).toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(x + bw * 0.5, y - 14, 1.8, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        if (windowGlow > 0.14 && bh >= 22) {
          const cols = Math.max(2, Math.floor((bw - 8) / 6));
          const rows = Math.max(2, Math.floor((bh - 8) / 7));
          for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
              const winHash = (Math.abs(idx * 3 + i * 5 + r * 7 + c * 11)) % 7;
              if (winHash <= 2) {
                const wx = x + 4 + c * 6;
                const wy = y + 5 + r * 7;
                ctx.fillStyle =
                  winHash === 0
                    ? `rgba(253, 224, 71, ${(windowGlow * 0.82).toFixed(2)})`
                    : winHash === 1
                    ? `rgba(253, 186, 116, ${(windowGlow * 0.72).toFixed(2)})`
                    : `rgba(224, 242, 254, ${(windowGlow * 0.65).toFixed(2)})`;
                ctx.fillRect(wx, wy, 3, 3.5);
              }
            }
          }
        }
      }
    }
  }

  // Realistic Volumetric Multi-Layer Clouds (Rendered in BOTH CERAH & HUJAN)
  function drawCloud(c, env) {
    const isRain = env.weather.id === "hujan" || env.overcast > 0.25;
    const overcastAmt = env.overcast;

    ctx.save();
    ctx.translate(c.x, c.y);

    // Rain clouds stretch horizontally into heavier stratocumulus / nimbostratus formations
    const stretchX = 1 + overcastAmt * 0.36;
    ctx.scale(c.scale * stretchX, c.scale);

    // Top crown color (lit by sky/sun) vs bottom belly color (shaded cloud base)
    let topCol = c.layer === 0 ? [255, 255, 255] : [241, 245, 249];
    let bottomCol = c.layer === 0 ? [203, 213, 225] : [186, 198, 214];
    let cloudAlpha = c.layer === 0 ? 0.90 : 0.66;

    if (env.sunset > 0) {
      topCol = lerpRgb(topCol, [254, 205, 158], env.sunset * 0.85);
      bottomCol = lerpRgb(bottomCol, [180, 112, 118], env.sunset * 0.78);
    }
    if (env.dawn > 0) {
      topCol = lerpRgb(topCol, [254, 222, 196], env.dawn * 0.75);
      bottomCol = lerpRgb(bottomCol, [176, 134, 152], env.dawn * 0.68);
    }

    // Overcast / Rain Darkening (Awan Mendung)
    if (overcastAmt > 0) {
      const stormTop = c.layer === 0 ? [122, 136, 156] : [104, 118, 138];
      const stormBottom = c.layer === 0 ? [48, 60, 78] : [60, 72, 92];
      const stormBlend = Math.min(1, overcastAmt * 1.45);

      topCol = lerpRgb(topCol, stormTop, stormBlend);
      bottomCol = lerpRgb(bottomCol, stormBottom, stormBlend);
      cloudAlpha = lerp(cloudAlpha, c.layer === 0 ? 0.94 : 0.76, stormBlend);
    }

    if (env.night > 0) {
      topCol = lerpRgb(topCol, isRain ? [22, 32, 48] : [54, 68, 96], env.night);
      bottomCol = lerpRgb(bottomCol, isRain ? [11, 17, 28] : [26, 36, 56], env.night);
      cloudAlpha = lerp(
        cloudAlpha,
        c.layer === 0 ? (isRain ? 0.62 : 0.38) : isRain ? 0.44 : 0.24,
        env.night
      );
    }

    // Soft underbelly shadow layer for realistic 3D thickness
    ctx.fillStyle = rgbStr(bottomCol, cloudAlpha * 0.55);
    ctx.beginPath();
    ctx.ellipse(26, 18, 72, 16, 0, 0, Math.PI * 2);
    ctx.fill();

    // Vertical 3D lighting gradient across the main cloud puffs
    const grad = ctx.createLinearGradient(0, -56, 0, 38);
    grad.addColorStop(0, rgbStr(topCol, cloudAlpha));
    grad.addColorStop(0.62, rgbStr(lerpRgb(topCol, bottomCol, 0.35), cloudAlpha));
    grad.addColorStop(1, rgbStr(bottomCol, cloudAlpha));

    ctx.fillStyle = grad;
    ctx.beginPath();
    for (const p of c.puffs) {
      ctx.moveTo(p.dx + p.r, p.dy);
      ctx.arc(p.dx, p.dy, p.r, 0, Math.PI * 2);
    }
    ctx.fill();

    // Subtle upper rim highlight (bright sunlight in Cerah, diffused sky-glow in Hujan)
    const rimAlpha = isRain
      ? (1 - env.night * 0.7) * 0.16
      : (1 - env.night * 0.75) * 0.34;
    if (rimAlpha > 0.02) {
      ctx.fillStyle = rgbStr(
        isRain ? lerpRgb(topCol, [215, 226, 240], 0.45) : [255, 255, 255],
        rimAlpha
      );
      ctx.beginPath();
      for (let i = 1; i < Math.min(4, c.puffs.length); i++) {
        const p = c.puffs[i];
        const rInner = p.r * 0.76;
        ctx.moveTo(p.dx + rInner, p.dy - 4);
        ctx.arc(p.dx, p.dy - 4, rInner, 0, Math.PI * 2);
      }
      ctx.fill();
    }

    ctx.restore();
  }

  function drawAirportsAndTerrain(env) {
    const viewLeft = state.camX - (W * 0.75) / state.camZoom;
    const viewRight = state.camX + (W * 0.75) / state.camZoom;

    let grassTop = [22, 163, 74];
    let grassDeep = [21, 128, 61];
    if (env.sunset > 0) {
      grassTop = lerpRgb(grassTop, [74, 112, 52], env.sunset * 0.65);
      grassDeep = lerpRgb(grassDeep, [52, 84, 38], env.sunset * 0.65);
    }
    if (env.dawn > 0) {
      grassTop = lerpRgb(grassTop, [54, 118, 68], env.dawn * 0.5);
      grassDeep = lerpRgb(grassDeep, [38, 88, 50], env.dawn * 0.5);
    }
    if (env.overcast > 0) {
      grassTop = lerpRgb(grassTop, [18, 82, 46], env.overcast * 0.65);
      grassDeep = lerpRgb(grassDeep, [14, 62, 36], env.overcast * 0.65);
    }
    if (env.night > 0) {
      grassTop = lerpRgb(grassTop, [8, 36, 22], env.night);
      grassDeep = lerpRgb(grassDeep, [5, 24, 15], env.night);
    }

    ctx.fillStyle = rgbStr(grassTop);
    ctx.fillRect(viewLeft, GROUND_Y, viewRight - viewLeft, 24);
    ctx.fillStyle = rgbStr(grassDeep);
    ctx.fillRect(viewLeft, GROUND_Y + 24, viewRight - viewLeft, 1400);

    // Distance markers every 500m along terrain
    const firstMark = Math.floor(viewLeft / (500 * PIXELS_PER_METER)) * (500 * PIXELS_PER_METER);
    for (let mx = firstMark; mx <= viewRight; mx += 500 * PIXELS_PER_METER) {
      const meters = Math.round(mx / PIXELS_PER_METER);
      if (meters < 0) continue;
      ctx.fillStyle = env.lowLight > 0.5 ? "rgba(255,255,255,0.35)" : "rgba(255,255,255,0.6)";
      ctx.fillRect(mx - 1, GROUND_Y, 2, 14);
      ctx.font = "bold 12px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      const label = meters >= 1000 ? `${(meters / 1000).toFixed(1)} KM` : `${meters} M`;
      ctx.fillText(label, mx, GROUND_Y + 32);
    }

    const startIdx = Math.max(0, Math.floor((viewLeft - 3200) / AIRPORT_SPACING_PX));
    const endIdx = Math.max(0, Math.ceil((viewRight + 1000) / AIRPORT_SPACING_PX));
    const lowLightFactor = Math.max(env.lowLight, env.dusk * 0.85, env.dawn * 0.75);
    const windSpeed = env.weather.windStrength;

    for (let idx = startIdx; idx <= endIdx; idx++) {
      const ap = getAirportByIndex(idx);
      if (ap.endX + 400 < viewLeft || ap.startX - 400 > viewRight) continue;

      const rwW = ap.endX - ap.startX;

      // Hangar
      const hx = ap.towerX - 180;
      ctx.fillStyle = env.lowLight > 0.5 ? "#1e293b" : "#475569";
      ctx.fillRect(hx, -78, 130, 78);
      ctx.fillStyle = env.lowLight > 0.5 ? "#0f172a" : "#1e293b";
      ctx.beginPath();
      ctx.arc(hx + 65, -78, 65, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = env.lowLight > 0.5 ? "#334155" : "#94a3b8";
      ctx.fillRect(hx + 20, -52, 90, 52);

      // Hangar warm interior lights at dusk / night / dawn / rain
      if (lowLightFactor > 0.25) {
        ctx.fillStyle = `rgba(253, 224, 71, ${(lowLightFactor * 0.78).toFixed(2)})`;
        ctx.fillRect(hx + 32, -40, 24, 14);
        ctx.fillRect(hx + 74, -40, 24, 14);
      }

      // Control Tower
      const tx = ap.towerX;
      ctx.fillStyle = env.lowLight > 0.5 ? "#64748b" : "#e2e8f0";
      ctx.fillRect(tx - 16, -135, 32, 135);
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.moveTo(tx - 28, -135);
      ctx.lineTo(tx + 28, -135);
      ctx.lineTo(tx + 22, -162);
      ctx.lineTo(tx - 22, -162);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = lowLightFactor > 0.25 ? "#fef08a" : "#38bdf8";
      ctx.fillRect(tx - 21, -156, 42, 14);

      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(tx, -162);
      ctx.lineTo(tx, -184);
      ctx.stroke();

      // Flashing Red Tower Beacon at Dusk / Night / Dawn / Rain
      const beaconOn = Math.floor(state.strobeTimer * 2.5) % 2 === 0;
      if (lowLightFactor > 0.2 && beaconOn) {
        ctx.fillStyle = "rgba(239, 68, 68, 0.38)";
        ctx.beginPath();
        ctx.arc(tx, -186, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ef4444";
        ctx.beginPath();
        ctx.arc(tx, -186, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Airport Label
      pathRoundRect(tx - 105, -216, 210, 26, 6);
      ctx.fillStyle = "rgba(15, 23, 42, 0.76)";
      ctx.fill();
      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 12px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`${ap.code} • ${ap.name}`, tx, -203);

      // Windsock
      const wx = ap.startX + 90;
      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(wx, 0);
      ctx.lineTo(wx, -56);
      ctx.stroke();

      const sockLift = (1 - windSpeed) * 14;
      const sockFlutter = Math.sin(state.strobeTimer * (6 + windSpeed * 14)) * (2.5 + windSpeed * 4);
      ctx.fillStyle = "#f97316";
      ctx.beginPath();
      ctx.moveTo(wx, -56);
      ctx.lineTo(wx + 34, -56 + sockLift + sockFlutter);
      ctx.lineTo(wx + 34, -48 + sockLift + sockFlutter);
      ctx.lineTo(wx, -46);
      ctx.closePath();
      ctx.fill();

      // Runway Asphalt (darker wet sheen when raining)
      ctx.fillStyle = env.weather.wetRunway ? "#0b1220" : env.lowLight > 0.5 ? "#0f172a" : "#1e293b";
      ctx.fillRect(ap.startX, GROUND_Y - 2, rwW, 18);

      // Centerline Dashes
      ctx.fillStyle = env.lowLight > 0.5 ? "#cbd5e1" : "#f8fafc";
      for (let lx = ap.startX + 40; lx < ap.endX - 40; lx += 75) {
        ctx.fillRect(lx, GROUND_Y + 4, 38, 4);
      }

      // Runway Edge Lights
      const glowAlpha = Math.max(0, (lowLightFactor - 0.15) * 0.48);
      for (let lx = ap.startX; lx <= ap.endX; lx += 160) {
        const isStart = lx < ap.startX + 350;
        const isEnd = lx > ap.endX - 350;
        const lightColor = isStart ? "#22c55e" : isEnd ? "#ef4444" : "#facc15";

        if (glowAlpha > 0.02) {
          ctx.fillStyle = isStart
            ? `rgba(34, 197, 94, ${glowAlpha.toFixed(2)})`
            : isEnd
            ? `rgba(239, 68, 68, ${glowAlpha.toFixed(2)})`
            : `rgba(250, 204, 21, ${glowAlpha.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(lx, GROUND_Y - 4, 14, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = lightColor;
        ctx.beginPath();
        ctx.arc(lx, GROUND_Y - 4, lowLightFactor > 0.35 ? 3.8 : 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawSkyRings() {
    if (scene !== "timeflight") return;
    for (const ring of skyRings) {
      ctx.save();
      ctx.translate(ring.x, ring.y);
      ctx.strokeStyle = ring.passed ? "rgba(74, 222, 128, 0.35)" : "#facc15";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.ellipse(0, 0, 18, ring.r, 0, 0, Math.PI * 2);
      ctx.stroke();

      if (!ring.passed) {
        ctx.fillStyle = "#fef08a";
        ctx.font = "bold 13px monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "alphabetic";
        ctx.fillText("-3s", 0, -ring.r - 10);
      }
      ctx.restore();
    }
  }

  // Wreckage matching the Dogfight Trainer Jet
  function drawWreckedAircraft() {
    ctx.fillStyle = "rgba(15, 23, 42, 0.65)";
    ctx.beginPath();
    ctx.ellipse(state.x, GROUND_Y + 2, 72, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    for (const d of state.debris) {
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.rot);
      ctx.fillStyle = d.color;
      ctx.fillRect(-d.w * 0.5, -d.h * 0.5, d.w, d.h);
      ctx.restore();
    }

    // Detached swept fighter tail section
    ctx.save();
    ctx.translate(state.x - 40, state.y + 3);
    ctx.rotate(-0.36);

    ctx.fillStyle = "#64748b";
    ctx.beginPath();
    ctx.moveTo(8, -2);
    ctx.lineTo(-14, -25);
    ctx.lineTo(-22, -25);
    ctx.lineTo(-14, 4);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#ea580c";
    ctx.fillRect(-17, -18, 12, 5);

    ctx.fillStyle = "#94a3b8";
    ctx.beginPath();
    ctx.moveTo(14, -5);
    ctx.lineTo(-16, -4);
    ctx.lineTo(-16, 5);
    ctx.lineTo(12, 7);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#1e293b";
    ctx.fillRect(-20, -4, 6, 9);
    ctx.restore();

    // Forward dogfight trainer fuselage & tandem canopy
    ctx.save();
    ctx.translate(state.x + 14, state.y + 4);
    ctx.rotate(0.15);

    ctx.fillStyle = "#94a3b8";
    ctx.beginPath();
    ctx.moveTo(42, 1);
    ctx.lineTo(14, -10);
    ctx.lineTo(-18, -11);
    ctx.lineTo(-24, -4);
    ctx.lineTo(-22, 8);
    ctx.lineTo(16, 8);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#ea580c";
    ctx.fillRect(-20, 0, 48, 3.5);

    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.moveTo(12, -8);
    ctx.quadraticCurveTo(-2, -18, -16, -8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-2, -14);
    ctx.lineTo(-7, -8);
    ctx.moveTo(3, -12);
    ctx.lineTo(-1, -8);
    ctx.stroke();

    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.moveTo(48, 1);
    ctx.lineTo(36, -3);
    ctx.lineTo(36, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    for (const s of state.smoke) {
      ctx.fillStyle = s.color;
      ctx.globalAlpha = Math.max(0, s.alpha);
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (const f of state.flames) {
      ctx.fillStyle = f.hue;
      ctx.globalAlpha = Math.max(0, f.alpha);
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // =========================================================================
  // PESAWAT LATIH DOGFIGHT (TANDEM TWO-SEAT FIGHTER TRAINER JET)
  // =========================================================================
  function drawAircraft(env) {
    for (const t of state.trails) {
      ctx.fillStyle = `rgba(255, 255, 255, ${t.alpha})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    if (state.crashed) {
      drawWreckedAircraft();
      return;
    }

    const lowLightFactor = Math.max(env.lowLight, env.dusk * 0.85, env.dawn * 0.75);
    const twilightRim = Math.max(env.dusk, env.dawn * 0.9);

    ctx.save();
    ctx.translate(state.x, state.y);
    ctx.rotate(state.pitch);

    // Forward Landing Spotlight Cone at Dusk / Night / Pre-Dawn / Rain
    if (lowLightFactor > 0.22 && (state.engine || state.gearDown)) {
      const beamAlpha = Math.min(0.38, (lowLightFactor - 0.18) * 0.50);
      const beamGrad = ctx.createLinearGradient(48, 4, 300, 26);
      beamGrad.addColorStop(0, `rgba(254, 249, 195, ${beamAlpha.toFixed(3)})`);
      beamGrad.addColorStop(1, "rgba(254, 249, 195, 0)");
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(48, 2);
      ctx.lineTo(300, -22);
      ctx.lineTo(300, 64);
      ctx.lineTo(48, 8);
      ctx.closePath();
      ctx.fill();
    }

    // Dynamic Jet Exhaust & Afterburner Plume
    if (state.engine && state.rpm > 0.05) {
      const flicker = 0.88 + 0.12 * Math.sin(state.propPhase * 1.9);
      const flameLen = (14 + state.rpm * 48) * flicker;
      const flameHalfH = 3.2 + state.rpm * 2.6;

      const outerGrad = ctx.createLinearGradient(-47, 1, -47 - flameLen, 1);
      outerGrad.addColorStop(0, "rgba(251, 146, 60, 0.95)");
      outerGrad.addColorStop(0.55, "rgba(239, 68, 68, 0.58)");
      outerGrad.addColorStop(1, "rgba(239, 68, 68, 0)");
      ctx.fillStyle = outerGrad;
      ctx.beginPath();
      ctx.moveTo(-47, 1 - flameHalfH);
      ctx.quadraticCurveTo(-47 - flameLen * 0.6, 1 - flameHalfH * 0.55, -47 - flameLen, 1);
      ctx.quadraticCurveTo(-47 - flameLen * 0.6, 1 + flameHalfH * 0.55, -47, 1 + flameHalfH);
      ctx.closePath();
      ctx.fill();

      const innerLen = flameLen * 0.55;
      const innerGrad = ctx.createLinearGradient(-47, 1, -47 - innerLen, 1);
      innerGrad.addColorStop(0, "rgba(255, 255, 255, 0.98)");
      innerGrad.addColorStop(
        0.6,
        state.rpm > 0.72 ? "rgba(125, 211, 252, 0.85)" : "rgba(254, 240, 138, 0.85)"
      );
      innerGrad.addColorStop(1, "rgba(254, 240, 138, 0)");
      ctx.fillStyle = innerGrad;
      ctx.beginPath();
      ctx.moveTo(-47, 1 - flameHalfH * 0.52);
      ctx.lineTo(-47 - innerLen, 1);
      ctx.lineTo(-47, 1 + flameHalfH * 0.52);
      ctx.closePath();
      ctx.fill();
    }

    // Retractable Tricycle Landing Gear (Nose + Main Gear)
    const deploy = state.gearDeploy;
    if (deploy > 0.03) {
      const gearDrop = deploy * (14 - state.gearCompression);
      const wheelRadiusMain = 5.4 * Math.min(1, deploy * 1.25);
      const wheelRadiusNose = 4.2 * Math.min(1, deploy * 1.25);

      const mainAxleX = -4 - 3 * (1 - deploy);
      const mainAxleY = 6 + gearDrop;
      const noseAxleX = 24 + 4 * (1 - deploy);
      const noseAxleY = 6 + gearDrop * 0.92;

      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-2, 6);
      ctx.lineTo(mainAxleX, mainAxleY);
      ctx.moveTo(22, 6);
      ctx.lineTo(noseAxleX, noseAxleY);
      ctx.stroke();

      ctx.fillStyle = "#64748b";
      ctx.fillRect(-7, 6, 4, 7 * deploy);
      ctx.fillRect(21, 6, 3.5, 6 * deploy);

      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.arc(mainAxleX, mainAxleY, wheelRadiusMain, 0, Math.PI * 2);
      ctx.arc(noseAxleX, noseAxleY, wheelRadiusNose, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#e2e8f0";
      ctx.beginPath();
      ctx.arc(mainAxleX, mainAxleY, wheelRadiusMain * 0.4, 0, Math.PI * 2);
      ctx.arc(noseAxleX, noseAxleY, wheelRadiusNose * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Swept Vertical Tail Fin (Stabilizer)
    ctx.fillStyle = "#64748b";
    ctx.beginPath();
    ctx.moveTo(-22, -4);
    ctx.lineTo(-42, -28);
    ctx.lineTo(-49, -28);
    ctx.lineTo(-44, -2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#ea580c";
    ctx.beginPath();
    ctx.moveTo(-33, -17);
    ctx.lineTo(-42, -28);
    ctx.lineTo(-49, -28);
    ctx.lineTo(-46, -17);
    ctx.closePath();
    ctx.fill();

    // Moving All-Moving Horizontal Tailplane (Elevator)
    ctx.save();
    ctx.translate(-39, 1);
    ctx.rotate(-state.elevator * 0.38);
    ctx.fillStyle = "#475569";
    ctx.beginPath();
    ctx.moveTo(5, -2);
    ctx.lineTo(-13, -1);
    ctx.lineTo(-13, 2);
    ctx.lineTo(5, 2.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Jet Exhaust Nozzle
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.moveTo(-42, -4);
    ctx.lineTo(-48, -3);
    ctx.lineTo(-48, 5);
    ctx.lineTo(-42, 6);
    ctx.closePath();
    ctx.fill();

    // Sleek Dogfight Trainer Fuselage
    ctx.fillStyle = "#94a3b8";
    ctx.beginPath();
    ctx.moveTo(54, 1);
    ctx.lineTo(26, -7);
    ctx.lineTo(-16, -9);
    ctx.lineTo(-43, -4);
    ctx.lineTo(-43, 6);
    ctx.lineTo(-8, 8);
    ctx.lineTo(28, 7);
    ctx.closePath();
    ctx.fill();

    // Lower fuselage belly shading
    ctx.fillStyle = "#cbd5e1";
    ctx.beginPath();
    ctx.moveTo(54, 1);
    ctx.lineTo(28, 7);
    ctx.lineTo(-8, 8);
    ctx.lineTo(-43, 6);
    ctx.lineTo(-43, 2);
    ctx.lineTo(30, 2);
    ctx.closePath();
    ctx.fill();

    // High-Visibility Dogfight Trainer Orange Stripes
    ctx.fillStyle = "#ea580c";
    ctx.beginPath();
    ctx.moveTo(46, -1);
    ctx.lineTo(36, -4);
    ctx.lineTo(36, 4.5);
    ctx.lineTo(46, 2.8);
    ctx.closePath();
    ctx.fill();

    ctx.fillRect(-34, -1, 46, 2.8);

    // Anti-glare dark nose panel + Pitot tube probe
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.moveTo(54, 1);
    ctx.lineTo(45, -1.5);
    ctx.lineTo(45, 2.2);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(54, 1);
    ctx.lineTo(63, 1);
    ctx.stroke();

    // Twilight Rim Highlight
    if (twilightRim > 0.12) {
      ctx.strokeStyle =
        env.dawn > env.dusk
          ? `rgba(254, 215, 170, ${(twilightRim * 0.72).toFixed(3)})`
          : `rgba(251, 146, 60, ${(twilightRim * 0.78).toFixed(3)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(52, 0.5);
      ctx.lineTo(26, -7);
      ctx.lineTo(-16, -9);
      ctx.lineTo(-42, -4);
      ctx.stroke();
    }

    // Tandem Two-Seat Bubble Canopy
    ctx.fillStyle = lowLightFactor > 0.35 ? "#0c4a6e" : "#0284c7";
    ctx.beginPath();
    ctx.moveTo(25, -7);
    ctx.quadraticCurveTo(14, -18, 2, -17.5);
    ctx.quadraticCurveTo(-8, -17, -15, -9);
    ctx.closePath();
    ctx.fill();

    // Two Pilot Helmets & Visors
    ctx.fillStyle = "#f8fafc";
    ctx.beginPath();
    ctx.arc(11, -11.5, 2.6, 0, Math.PI * 2);
    ctx.arc(-1, -12.2, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(11.5, -12.5, 2.2, 1.6);
    ctx.fillRect(-0.5, -13.2, 2.2, 1.6);

    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(25, -7);
    ctx.quadraticCurveTo(14, -18, 2, -17.5);
    ctx.quadraticCurveTo(-8, -17, -15, -9);
    ctx.moveTo(4, -17.5);
    ctx.lineTo(3, -8.5);
    ctx.stroke();

    ctx.strokeStyle = "rgba(224, 242, 254, 0.75)";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(19, -10.5);
    ctx.quadraticCurveTo(12, -15.5, 6, -15.2);
    ctx.stroke();

    // Side Jet Engine Air Intake
    ctx.fillStyle = "#475569";
    ctx.beginPath();
    ctx.moveTo(16, 1);
    ctx.lineTo(2, 1);
    ctx.lineTo(0, 7);
    ctx.lineTo(14, 7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(14, 1.5, 3, 5);

    // Swept Delta Main Wing + Dogfight Telemetry Pod
    ctx.fillStyle = "#64748b";
    ctx.beginPath();
    ctx.moveTo(12, 1.5);
    ctx.lineTo(-16, 2.5);
    ctx.lineTo(-18, 6);
    ctx.lineTo(8, 5.5);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#ea580c";
    pathRoundRect(-17, 4.5, 24, 3, 1.5);
    ctx.fill();

    // Navigation Strobe Light on Wingtip
    const strobeOn = Math.floor(state.strobeTimer * 4) % 2 === 0;
    if (strobeOn && lowLightFactor > 0.2) {
      ctx.fillStyle = "rgba(34, 197, 94, 0.42)";
      ctx.beginPath();
      ctx.arc(6, 5.5, 9.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = strobeOn ? "#22c55e" : "#15803d";
    ctx.beginPath();
    ctx.arc(6, 5.5, 2.4, 0, Math.PI * 2);
    ctx.fill();

    // Tail Anti-Collision Red Strobe Beacon
    if (!strobeOn && lowLightFactor > 0.2) {
      ctx.fillStyle = "rgba(239, 68, 68, 0.45)";
      ctx.beginPath();
      ctx.arc(-45.5, -28, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ef4444";
      ctx.beginPath();
      ctx.arc(-45.5, -28, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // Draw pilot name & leaderboard rank badge in Co-op mode
    if (scene === "coop") {
      const myRank = getPilotRankById(pilotDeviceId, pilotCallsign);
      drawPilotNameplate(state.x, state.y - 36, pilotCallsign, myRank, "");
    }
  }

  function drawPilotNameplate(wx, wy, name, rank, subDistText) {
    const style = getRankStyle(rank);
    const labelText = style.tag ? `${style.tag} ${name}` : name;

    ctx.save();
    ctx.font = "bold 11px monospace";
    const textW = ctx.measureText(labelText).width;
    const pillW = textW + 16;
    const pillH = subDistText ? 30 : 20;
    const px = wx - pillW * 0.5;
    const py = wy - pillH;

    pathRoundRect(px, py, pillW, pillH, 7);
    ctx.fillStyle = style.badgeBg || "rgba(15, 23, 42, 0.68)";
    ctx.fill();
    ctx.strokeStyle = style.color;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    setTextShadow(true);
    ctx.fillStyle = style.color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(labelText, wx, subDistText ? py + 10 : py + pillH * 0.5);

    if (subDistText) {
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "bold 9px monospace";
      ctx.fillText(subDistText, wx, py + 22);
    }
    setTextShadow(false);
    ctx.restore();
  }

  function drawCoopMateAircraft(env) {
    if (scene !== "coop" || !coopFlight.active || coopFlight.mates.size === 0) return;

    const savedX = state.x;
    const savedY = state.y;
    const savedPitch = state.pitch;
    const savedRpm = state.rpm;
    const savedEngine = state.engine;
    const savedGearDeploy = state.gearDeploy;
    const savedCrashed = state.crashed;
    const savedTrails = state.trails;
    const prevScene = scene;

    for (const mate of coopFlight.mates.values()) {
      state.x = mate.x;
      state.y = mate.y;
      state.pitch = mate.pitch;
      state.rpm = mate.rpm;
      state.engine = mate.rpm > 0.04;
      state.gearDeploy = mate.gearDeploy;
      state.crashed = false;
      state.trails = [];
      scene = "timeflight";

      drawAircraft(env);

      const deltaMeters = Math.round((mate.x - savedX) / PIXELS_PER_METER);
      const distTag = mate.crashed
        ? "CRASHED"
        : mate.landedAirportCode
        ? `PARKED ${mate.landedAirportCode}`
        : deltaMeters >= 0
        ? `+${deltaMeters}M DEPAN`
        : `${deltaMeters}M BELAKANG`;

      drawPilotNameplate(mate.x, mate.y - 36, mate.name, mate.rank, distTag);
    }

    state.x = savedX;
    state.y = savedY;
    state.pitch = savedPitch;
    state.rpm = savedRpm;
    state.engine = savedEngine;
    state.gearDeploy = savedGearDeploy;
    state.crashed = savedCrashed;
    state.trails = savedTrails;
    scene = prevScene;
  }

  function drawCoopMateOffscreenIndicator() {
    if (scene !== "coop" || !coopFlight.active || coopFlight.mates.size === 0) return;

    const padX = 56;
    const topSafe = isPortrait ? 132 : 108;
    const botSafe = isPortrait ? H - 224 : H - 104;

    const leftSlotsUsed = [];
    const rightSlotsUsed = [];

    for (const mate of coopFlight.mates.values()) {
      const sx = W * 0.5 + (mate.x - state.camX) * state.camZoom;
      const sy = H * 0.5 + (mate.y - state.camY) * state.camZoom;

      const isOffscreen = sx < padX || sx > W - padX || sy < topSafe || sy > botSafe;
      if (!isOffscreen) continue;

      const isAhead = mate.x >= state.x;
      const deltaMeters = Math.round((mate.x - state.x) / PIXELS_PER_METER);
      const absM = Math.abs(deltaMeters);
      const distLabel = absM >= 1000 ? `${(absM / 1000).toFixed(2)} KM` : `${absM} M`;
      const posLabel = isAhead ? `DEPAN • ${distLabel}` : `BELAKANG • ${distLabel}`;

      const style = getRankStyle(mate.rank);
      const accentColor = style.color || "#7dd3fc";

      let clampedY = Math.max(topSafe + 18, Math.min(botSafe - 18, sy));
      const usedList = isAhead ? rightSlotsUsed : leftSlotsUsed;
      for (const prevY of usedList) {
        if (Math.abs(clampedY - prevY) < 34) {
          clampedY = Math.min(botSafe - 18, prevY + 34);
        }
      }
      usedList.push(clampedY);

      const edgeX = isAhead ? W - 26 : 26;

      ctx.save();
      ctx.fillStyle = accentColor;
      ctx.strokeStyle = "rgba(15, 23, 42, 0.85)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (isAhead) {
        ctx.moveTo(edgeX + 12, clampedY);
        ctx.lineTo(edgeX - 8, clampedY - 11);
        ctx.lineTo(edgeX - 8, clampedY + 11);
      } else {
        ctx.moveTo(edgeX - 12, clampedY);
        ctx.lineTo(edgeX + 8, clampedY - 11);
        ctx.lineTo(edgeX + 8, clampedY + 11);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      const tagText = style.tag ? `${style.tag} ${mate.name}` : mate.name;
      ctx.font = "bold 10px monospace";
      const line1W = ctx.measureText(tagText).width;
      const line2W = ctx.measureText(posLabel).width;
      const boxW = Math.max(line1W, line2W) + 14;
      const boxH = 28;
      const boxX = isAhead ? edgeX - 16 - boxW : edgeX + 16;
      const boxY = clampedY - boxH * 0.5;

      pathRoundRect(boxX, boxY, boxW, boxH, 7);
      ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
      ctx.fill();
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      setTextShadow(true);
      ctx.textAlign = isAhead ? "right" : "left";
      ctx.textBaseline = "middle";
      const textX = isAhead ? boxX + boxW - 7 : boxX + 7;
      ctx.fillStyle = accentColor;
      ctx.font = "bold 10px monospace";
      ctx.fillText(tagText, textX, boxY + 9);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(posLabel, textX, boxY + 20);
      setTextShadow(false);

      ctx.restore();
    }
  }

  // Bright Translucent Glass Cockpit HUD
  function drawCockpitHud(env) {
    const hud = getHudLayout();
    const w = env.weather;

    // Top-left utility buttons
    drawGlassButton(hud.menuBtn, {
      title: "MENU",
      pressed: uiPress.menu,
      radius: 12,
      titleFont: "bold 12px sans-serif"
    });

    drawGlassButton(hud.muteBtn, {
      title: audio.muted ? "OFF" : "SFX",
      pressed: uiPress.mute,
      radius: 12,
      titleFont: "bold 11px monospace"
    });

    drawGlassButton(hud.fsBtn, {
      title: "FULL",
      pressed: uiPress.fs,
      radius: 12,
      titleFont: "bold 11px monospace"
    });

    // Weather Quick-Switch Pill Button (REAL WEATHER <-> CERAH <-> HUJAN)
    const weatherTint =
      w.id === "hujan"
        ? "rgba(56, 189, 248, 0.36)"
        : w.isAuto
        ? "rgba(74, 222, 128, 0.28)"
        : "rgba(255, 255, 255, 0.22)";

    drawGlassButton(hud.weatherBtn, {
      title: w.shortLabel,
      sub: w.isAuto ? "REAL WX ⟳" : "MANUAL ⟳",
      pressed: uiPress.weather,
      radius: 12,
      tint: weatherTint,
      titleFont: "bold 11px monospace",
      subFont: "bold 9px monospace"
    });

    // Live Local Time / Cycle Pill Button
    drawGlassButton(hud.timeBtn, {
      title: `${env.timeText} ${env.phaseLabel}`,
      sub: env.mode === "auto" ? "REAL-TIME" : "PREVIEW",
      pressed: uiPress.time,
      radius: 12,
      tint:
        env.phaseLabel === "SORE"
          ? "rgba(249, 115, 22, 0.34)"
          : env.phaseLabel === "MALAM"
          ? "rgba(30, 58, 138, 0.42)"
          : env.phaseLabel === "SUBUH" || env.phaseLabel === "PAGI"
          ? "rgba(251, 191, 36, 0.30)"
          : "rgba(255, 255, 255, 0.22)",
      titleFont: "bold 11px monospace",
      subFont: "bold 9px monospace"
    });

    // Live distance to active target airport (KM -> M)
    const targetAp = getActiveTargetAirport();
    const distPx = Math.max(0, targetAp.startX - state.x);
    const distMeters = distPx / PIXELS_PER_METER;
    const distText = formatDistance(distMeters);

    // Translucent Glass Telemetry Bar
    const tp = hud.telemetry;
    pathRoundRect(tp.x, tp.y, tp.w, tp.h, 14);
    ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
    ctx.lineWidth = 1.6;
    ctx.stroke();

    const cols = [
      {
        label: state.reversing ? "REVERSE" : "AIRSPEED",
        val: `${Math.round(state.airspeedKts)} KTS`,
        color: state.stalling ? "#fecaca" : "#ffffff"
      },
      {
        label: "ALTITUDE",
        val: `${state.altitudeFt} FT`,
        color: "#ffffff"
      },
      {
        label: `JARAK (${targetAp.code})`,
        val: distText,
        color: distMeters < 1000 ? "#bbf7d0" : "#fef08a"
      },
      scene === "timeflight"
        ? {
            label: "WAKTU",
            val: `${Math.max(0, Math.round(state.elapsedTime - state.bonusSeconds))} DETIK`,
            color: "#ffffff"
          }
        : scene === "coop"
        ? (() => {
            const totalPilots = Math.min(4, Math.max(1, coopFlight.mates.size + 1));
            const nearestMate = getNearestCoopMate();
            if (nearestMate) {
              const dm = Math.round((nearestMate.x - state.x) / PIXELS_PER_METER);
              return {
                label: `CO-OP (${totalPilots}/4)`,
                val: dm >= 0 ? `+${dm}M DEPAN` : `${dm}M BELAKANG`,
                color: "#7dd3fc"
              };
            }
            return {
              label: `CO-OP (${totalPilots}/4)`,
              val: `${targetAp.code} • ${targetAp.index * 12} KM`,
              color: "#bbf7d0"
            };
          })()
        : {
            label: "TUJUAN",
            val: `${targetAp.code} • ${targetAp.index * 12} KM`,
            color: "#ffffff"
          }
    ];

    const colW = tp.w / 4;
    const maxValW = colW - 8;
    setTextShadow(true);
    cols.forEach((c, idx) => {
      const cx = tp.x + colW * (idx + 0.5);
      ctx.fillStyle = "rgba(255, 255, 255, 0.88)";
      ctx.font = "bold 9px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(c.label, cx, tp.y + 17);

      let valFontSize = isPortrait ? 11 : 13;
      ctx.font = `bold ${valFontSize}px monospace`;
      while (valFontSize > 9 && ctx.measureText(c.val).width > maxValW) {
        valFontSize -= 1;
        ctx.font = `bold ${valFontSize}px monospace`;
      }

      ctx.fillStyle = c.color;
      ctx.fillText(c.val, cx, tp.y + 39);
    });
    setTextShadow(false);

    // Top-Right Artificial Horizon
    const ahX = hud.horizon.x;
    const ahY = hud.horizon.y;
    const ahR = hud.horizon.r;
    ctx.save();
    ctx.beginPath();
    ctx.arc(ahX, ahY, ahR, 0, Math.PI * 2);
    ctx.clip();

    ctx.translate(ahX, ahY);
    ctx.rotate(-state.pitch);
    const pitchShift = Math.sin(state.pitch) * (ahR * 1.15);
    ctx.fillStyle = "rgba(56, 189, 248, 0.85)";
    ctx.fillRect(-ahR * 1.5, -ahR * 1.5 + pitchShift, ahR * 3, ahR * 1.5);
    ctx.fillStyle = "rgba(180, 83, 9, 0.82)";
    ctx.fillRect(-ahR * 1.5, pitchShift, ahR * 3, ahR * 1.5);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-ahR * 1.3, pitchShift);
    ctx.lineTo(ahR * 1.3, pitchShift);
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = "rgba(255, 255, 255, 0.82)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ahX, ahY, ahR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "#fef08a";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(ahX - ahR * 0.45, ahY);
    ctx.lineTo(ahX - ahR * 0.15, ahY);
    ctx.lineTo(ahX, ahY + 4);
    ctx.lineTo(ahX + ahR * 0.15, ahY);
    ctx.lineTo(ahX + ahR * 0.45, ahY);
    ctx.stroke();

    // Low-altitude Gear Warning, Stall Warning, Status Banner, or Waypoint Pill
    const lowGearWarning =
      !state.onGround && !state.crashed && !state.gearDown && state.altitudeFt < 260 && state.vy > 20;

    if (lowGearWarning) {
      const bw = Math.min(360, W - 36);
      pathRoundRect(W * 0.5 - bw * 0.5, hud.bannerY, bw, 32, 10);
      ctx.fillStyle = "rgba(239, 68, 68, 0.58)";
      ctx.fill();
      ctx.strokeStyle = "rgba(254, 202, 202, 0.88)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      setTextShadow(true);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 13px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("GEAR WARNING — TURUNKAN RODA [GEAR]", W * 0.5, hud.bannerY + 16);
      setTextShadow(false);
    } else if (state.stalling && !state.onGround && !state.crashed) {
      const bw = Math.min(310, W - 36);
      pathRoundRect(W * 0.5 - bw * 0.5, hud.bannerY, bw, 32, 10);
      ctx.fillStyle = "rgba(239, 68, 68, 0.55)";
      ctx.fill();
      ctx.strokeStyle = "rgba(254, 202, 202, 0.85)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      setTextShadow(true);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 13px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("STALL WARNING — TURUNKAN HIDUNG", W * 0.5, hud.bannerY + 16);
      setTextShadow(false);
    } else if (state.statusTimer > 0 && state.statusMessage) {
      const bw = Math.min(460, W - 36);
      pathRoundRect(W * 0.5 - bw * 0.5, hud.bannerY, bw, 30, 10);
      ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
      ctx.lineWidth = 1.4;
      ctx.stroke();

      setTextShadow(true);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 12px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(state.statusMessage, W * 0.5, hud.bannerY + 15);
      setTextShadow(false);
    } else if (!state.crashed) {
      const bw = Math.min(360, W - 40);
      pathRoundRect(W * 0.5 - bw * 0.5, hud.bannerY, bw, 28, 10);
      ctx.fillStyle = "rgba(255, 255, 255, 0.2)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.5)";
      ctx.lineWidth = 1.3;
      ctx.stroke();

      setTextShadow(true);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 12px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const apStatus =
        distMeters <= 0
          ? `LANDASAN ${targetAp.code} (${targetAp.name})`
          : `➔ ${targetAp.code} • JARAK: ${distText} • ${w.label}`;
      ctx.fillText(apStatus, W * 0.5, hud.bannerY + 14);
      setTextShadow(false);
    }

    // Center Console Buttons: ENGINE, GEAR, and BRAKE / REV
    drawGlassButton(hud.engineBtn, {
      title: state.engine ? "ENGINE ON" : "ENGINE OFF",
      pressed: uiPress.engine,
      radius: 14,
      tint: state.engine ? "rgba(74, 222, 128, 0.34)" : "rgba(255, 255, 255, 0.22)",
      border: state.engine ? "rgba(187, 247, 208, 0.85)" : "rgba(255, 255, 255, 0.65)",
      titleFont: isPortrait ? "bold 13px monospace" : "bold 14px monospace"
    });

    const gearMoving = Math.abs((state.gearDown ? 1 : 0) - state.gearDeploy) > 0.05;
    const gearTitle = gearMoving ? "GEAR ..." : state.gearDown ? "GEAR DOWN" : "GEAR UP";
    drawGlassButton(hud.gearBtn, {
      title: gearTitle,
      pressed: uiPress.gear,
      radius: 14,
      tint: state.gearDown ? "rgba(56, 189, 248, 0.32)" : "rgba(250, 204, 21, 0.3)",
      border: state.gearDown ? "rgba(186, 230, 253, 0.85)" : "rgba(254, 240, 138, 0.85)",
      titleFont: isPortrait ? "bold 13px monospace" : "bold 14px monospace"
    });

    const brakeActive = state.input.brake || keys.has("Space") || keys.has("KeyB");
    drawGlassButton(hud.brakeBtn, {
      title: state.reversing ? "REVERSE ◀" : "BRAKE / REV",
      pressed: brakeActive,
      radius: 14,
      tint: state.reversing ? "rgba(250, 204, 21, 0.34)" : "rgba(255, 255, 255, 0.22)",
      border: state.reversing ? "rgba(254, 240, 138, 0.88)" : "rgba(255, 255, 255, 0.65)",
      titleFont: isPortrait ? "bold 13px monospace" : "bold 14px monospace"
    });

    // Left Throttle Controls
    const thrUpActive = state.input.throttleUp || keys.has("KeyD") || keys.has("ArrowRight");
    const thrDownActive = state.input.throttleDown || keys.has("KeyA") || keys.has("ArrowLeft");

    drawGlassButton(hud.thrUpBtn, {
      title: "▲",
      sub: "THR +",
      pressed: thrUpActive,
      radius: 16
    });

    drawGlassButton(hud.thrDownBtn, {
      title: "▼",
      sub: "THR -",
      pressed: thrDownActive,
      radius: 16
    });

    // Translucent Vertical Throttle Gauge
    pathRoundRect(hud.thrBar.x, hud.thrBar.y, hud.thrBar.w, hud.thrBar.h, 11);
    ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
    ctx.lineWidth = 1.6;
    ctx.stroke();

    const fillH = (hud.thrBar.h - 8) * state.throttle;
    if (fillH > 1) {
      pathRoundRect(hud.thrBar.x + 4, hud.thrBar.y + hud.thrBar.h - 4 - fillH, hud.thrBar.w - 8, fillH, 7);
      ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
      ctx.fill();
    }

    setTextShadow(true);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 11px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(`${Math.round(state.throttle * 100)}%`, hud.thrBar.x + hud.thrBar.w * 0.5, hud.thrBar.y - 7);
    setTextShadow(false);

    // Right Elevator Pitch Controls
    const noseUpActive = state.input.noseUp || keys.has("KeyW") || keys.has("ArrowUp");
    const noseDownActive = state.input.noseDown || keys.has("KeyS") || keys.has("ArrowDown");

    drawGlassButton(hud.noseUpBtn, {
      title: "▲",
      sub: "NOSE UP",
      pressed: noseUpActive,
      radius: 16
    });

    drawGlassButton(hud.noseDownBtn, {
      title: "▼",
      sub: "NOSE DN",
      pressed: noseDownActive,
      radius: 16
    });

    // Crash Overlay Modal
    if (state.crashed) {
      ctx.fillStyle = "rgba(7, 17, 31, 0.45)";
      ctx.fillRect(0, 0, W, H);

      const modalW = Math.min(500, W - 36);
      pathRoundRect(W * 0.5 - modalW * 0.5, H * 0.5 - 115, modalW, 240, 20);
      ctx.fillStyle = "rgba(255, 255, 255, 0.24)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.75)";
      ctx.lineWidth = 2;
      ctx.stroke();

      setTextShadow(true);
      ctx.fillStyle = "#fecaca";
      ctx.font = isPortrait ? "bold 28px sans-serif" : "bold 32px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("AIRCRAFT DESTROYED", W * 0.5, H * 0.5 - 56);

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 14px sans-serif";
      ctx.fillText(state.crashReason, W * 0.5, H * 0.5 - 12);
      setTextShadow(false);

      drawGlassButton(hud.retryBtn, {
        title: scene === "coop" ? "RESPAWN CO-OP" : "TERBANG ULANG",
        pressed: uiPress.retry,
        radius: 14,
        titleFont: "bold 16px sans-serif"
      });
    }
  }

  function drawMenuClouds(env) {
    const step = 360;
    const drift = state.strobeTimer * (12 + env.weather.windStrength * 24);
    for (let i = 0; i < 6; i++) {
      const sample = clouds[i * 3];
      const baseX = ((i * step - drift) % (W + step * 2) + (W + step * 2)) % (W + step * 2) - step;
      const baseY = 95 + (i % 3) * 62;
      drawCloud(
        {
          x: baseX,
          y: baseY,
          scale: 0.72 + (i % 3) * 0.14,
          layer: i % 2,
          puffs: sample.puffs
        },
        env
      );
    }
  }

  function drawBgmSettingsModal(bp) {
    // Backdrop Dimming
    ctx.fillStyle = "rgba(6, 14, 30, 0.56)";
    ctx.fillRect(0, 0, W, H);

    const { box, closeBtn, sliderTrack, volDownBtn, volMuteBtn, volUpBtn, doneBtn } = bp;
    const volPct = Math.round(audio.bgmVolume * 100);
    const isMuted = volPct === 0;

    // Translucent Glass Panel Card
    pathRoundRect(box.x, box.y, box.w, box.h, 22);
    ctx.fillStyle = "rgba(18, 32, 58, 0.88)";
    ctx.fill();
    ctx.strokeStyle = "rgba(254, 240, 138, 0.82)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Top Inner Gloss Sheen
    pathRoundRect(box.x + 2, box.y + 2, box.w - 4, 44, 20);
    ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
    ctx.fill();

    // Header Title
    setTextShadow(true);
    ctx.fillStyle = "#fef08a";
    ctx.font = "bold 15px monospace";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("♪ PENGATURAN BGM", box.x + 24, box.y + 29);
    setTextShadow(false);

    // Close Button [✕]
    drawGlassButton(closeBtn, {
      title: "✕",
      pressed: uiPress.bgmClose,
      radius: 9,
      tint: "rgba(239, 68, 68, 0.34)",
      border: "rgba(254, 202, 202, 0.75)",
      titleFont: "bold 14px sans-serif"
    });

    // Live Volume Percentage & Animated Equalizer Bars
    const centerX = box.x + box.w * 0.5;
    setTextShadow(true);
    ctx.fillStyle = isMuted ? "#fca5a5" : "#ffffff";
    ctx.font = "bold 32px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(isMuted ? "MUTED (0%)" : `${volPct}%`, centerX, box.y + 72);
    setTextShadow(false);

    // 11 Mini Equalizer Bars under percentage
    const barCount = 11;
    const barW = 6;
    const barGap = 5;
    const totalEqW = barCount * barW + (barCount - 1) * barGap;
    const eqStartX = centerX - totalEqW * 0.5;
    const eqBaseY = box.y + 112;
    for (let i = 0; i < barCount; i++) {
      const wave =
        0.35 +
        0.65 *
          Math.abs(Math.sin(state.strobeTimer * 5.2 + i * 0.85)) *
          (0.45 + audio.bgmPulse * 0.55);
      const barH = isMuted ? 3 : Math.max(4, Math.round(18 * audio.bgmVolume * wave));
      ctx.fillStyle = isMuted
        ? "rgba(148, 163, 184, 0.45)"
        : i % 2 === 0
        ? "#38bdf8"
        : "#fef08a";
      pathRoundRect(eqStartX + i * (barW + barGap), eqBaseY - barH, barW, barH, 3);
      ctx.fill();
    }

    // Horizontal Volume Slider Track
    pathRoundRect(sliderTrack.x, sliderTrack.y, sliderTrack.w, sliderTrack.h, 8);
    ctx.fillStyle = "rgba(255, 255, 255, 0.18)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Active Filled Track
    const fillW = sliderTrack.w * audio.bgmVolume;
    if (fillW > 2) {
      const fillGrad = ctx.createLinearGradient(sliderTrack.x, 0, sliderTrack.x + sliderTrack.w, 0);
      fillGrad.addColorStop(0, "#38bdf8");
      fillGrad.addColorStop(0.65, "#4ade80");
      fillGrad.addColorStop(1, "#facc15");
      pathRoundRect(sliderTrack.x, sliderTrack.y, fillW, sliderTrack.h, 8);
      ctx.fillStyle = fillGrad;
      ctx.fill();
    }

    // Slider Thumb Knob
    const knobX = sliderTrack.x + fillW;
    const knobY = sliderTrack.y + sliderTrack.h * 0.5;
    const isDragging = bgmSliderPointerId !== null;
    const knobR = isDragging ? 15 : 13;

    ctx.fillStyle = "rgba(254, 240, 138, 0.35)";
    ctx.beginPath();
    ctx.arc(knobX, knobY, knobR + 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(knobX, knobY, knobR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.fillStyle = "#0284c7";
    ctx.beginPath();
    ctx.arc(knobX, knobY, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Quick Adjustment Buttons (-10%, MUTE/60%, +10%)
    drawGlassButton(volDownBtn, {
      title: "- 10%",
      pressed: uiPress.bgmDown,
      radius: 10,
      tint: "rgba(255, 255, 255, 0.16)",
      titleFont: "bold 12px monospace"
    });

    drawGlassButton(volMuteBtn, {
      title: isMuted ? "UNMUTE" : "MUTE",
      pressed: uiPress.bgmMute,
      radius: 10,
      tint: isMuted ? "rgba(74, 222, 128, 0.30)" : "rgba(239, 68, 68, 0.28)",
      titleFont: "bold 12px monospace"
    });

    drawGlassButton(volUpBtn, {
      title: "+ 10%",
      pressed: uiPress.bgmUp,
      radius: 10,
      tint: "rgba(255, 255, 255, 0.16)",
      titleFont: "bold 12px monospace"
    });

    // Done / Apply Button
    drawGlassButton(doneBtn, {
      title: "SELESAI",
      pressed: uiPress.bgmClose,
      radius: 11,
      tint: "rgba(56, 189, 248, 0.36)",
      border: "rgba(186, 230, 253, 0.85)",
      titleFont: "bold 13px monospace"
    });
  }

  function drawMenu(env) {
    const menuHorizonY = H - 86;
    drawSkyGradient(200, env);
    drawMenuClouds(env);
    drawParallaxMountains(env, menuHorizonY);
    drawCitySkyline(env, menuHorizonY);

    const grassCol = env.overcast > 0
      ? rgbStr(lerpRgb([22, 163, 74], [12, 48, 28], Math.max(env.night, env.overcast * 0.75)))
      : env.night > 0.5
      ? "#082416"
      : "#16a34a";
    ctx.fillStyle = grassCol;
    ctx.fillRect(0, menuHorizonY, W, 86);
    ctx.fillStyle = env.weather.wetRunway ? "#0b1220" : env.night > 0.5 ? "#0f172a" : "#1e293b";
    ctx.fillRect(0, H - 68, W, 22);

    // Rain / mist preview directly in menu background
    drawRainAndWeatherMist(env);

    const m = getMenuLayout();

    pathRoundRect(m.cardX, m.cardY, m.cardW, m.cardH, 24);
    ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
    ctx.lineWidth = 1.8;
    ctx.stroke();

    setTextShadow(true);
    ctx.fillStyle = "#e0f2fe";
    ctx.font = "bold 13px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("2D DOGFIGHT TRAINER FLIGHT SIMULATOR", W * 0.5, m.cardY + 34);

    ctx.fillStyle = "#ffffff";
    ctx.font = isPortrait ? "bold 36px sans-serif" : "bold 46px sans-serif";
    ctx.fillText("THE FLIGHT 2D", W * 0.5, m.cardY + 78);

    ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
    ctx.font = "13px sans-serif";
    ctx.fillText("Jarak Antar Bandara 12.00 KM • Real-Time Day-Night & Cuaca", W * 0.5, m.cardY + 114);
    setTextShadow(false);

    // Real-Time / Day-Night Preview Selector Pill
    const timePillLabel =
      env.mode === "auto"
        ? isPortrait
          ? `WAKTU: ${env.timeText} (${env.phaseLabel}) ⟳`
          : `WAKTU NYATA: ${env.timeText} (${env.phaseLabel}) ⟳`
        : isPortrait
        ? `WAKTU: ${env.phaseLabel} (${env.timeText}) ⟳`
        : `PREVIEW WAKTU: ${env.phaseLabel} (${env.timeText}) ⟳`;
    drawGlassButton(m.timeBtn, {
      title: timePillLabel,
      pressed: uiPress.time,
      radius: 11,
      tint:
        env.phaseLabel === "SORE"
          ? "rgba(249, 115, 22, 0.36)"
          : env.phaseLabel === "MALAM"
          ? "rgba(30, 58, 138, 0.44)"
          : env.phaseLabel === "SUBUH" || env.phaseLabel === "PAGI"
          ? "rgba(251, 191, 36, 0.32)"
          : "rgba(255, 255, 255, 0.22)",
      titleFont: "bold 12px monospace"
    });

    // BGM Settings Button in Main Menu (Opens Adjustable Volume Control)
    const volPct = Math.round(audio.bgmVolume * 100);
    const bgmLabel = volPct === 0 ? "♪ BGM: OFF ⚙" : `♪ BGM: ${volPct}% ⚙`;
    drawGlassButton(m.bgmBtn, {
      title: bgmLabel,
      pressed: uiPress.bgm || bgmMenuOpen,
      radius: 11,
      tint: bgmMenuOpen
        ? "rgba(250, 204, 21, 0.42)"
        : volPct > 0
        ? "rgba(56, 189, 248, 0.34)"
        : "rgba(239, 68, 68, 0.30)",
      border: bgmMenuOpen ? "#fef08a" : "rgba(255, 255, 255, 0.65)",
      titleFont: "bold 12px monospace"
    });

    // Leaderboard Online Button in Main Menu
    drawGlassButton(m.lbBtn, {
      title: isPortrait ? "🏆 TOP 10" : "🏆 LEADERBOARD",
      pressed: leaderboardState.open,
      radius: 11,
      tint: leaderboardState.open ? "rgba(250, 204, 21, 0.42)" : "rgba(74, 222, 128, 0.26)",
      border: leaderboardState.open ? "#fef08a" : "rgba(255, 255, 255, 0.65)",
      titleFont: "bold 12px monospace"
    });

    // Weather Selection Header & 2 Weather Pills (CERAH & HUJAN)
    setTextShadow(true);
    ctx.fillStyle = "#fef08a";
    ctx.font = "bold 11px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`PILIH CUACA: ${env.weather.label} — ${env.weather.desc}`, W * 0.5, m.weatherLabelY);
    setTextShadow(false);

    for (const wb of m.weatherBtns) {
      const wm = WEATHER_MODES[wb.idx];
      const isSelected = wb.idx === weatherIndex;
      const activeTint =
        wm.id === "auto"
          ? "rgba(74, 222, 128, 0.38)"
          : wm.id === "hujan"
          ? "rgba(56, 189, 248, 0.44)"
          : "rgba(250, 204, 21, 0.36)";

      drawGlassButton(wb, {
        title: isPortrait && wm.id === "auto" ? "REAL WX" : wm.label,
        pressed: uiPress.weatherIdx === wb.idx,
        radius: 11,
        tint: isSelected ? activeTint : "rgba(255, 255, 255, 0.14)",
        border: isSelected ? "#fef08a" : "rgba(255, 255, 255, 0.42)",
        titleFont: isPortrait ? "bold 11px monospace" : "bold 12px monospace"
      });
    }

    // Mode 1: Time Flight
    drawGlassButton(m.btnTime, {
      title: "TIME FLIGHT",
      sub: bestTime ? `SOC (12.00 KM) • Rekor: ${bestTime}s` : "Terbang ke SOC (12.00 KM)",
      pressed: uiPress.menuTime,
      radius: 16,
      tint: menuSelectedMode === 0 ? "rgba(56, 189, 248, 0.30)" : "rgba(255, 255, 255, 0.22)",
      border: menuSelectedMode === 0 ? "#fef08a" : "rgba(255, 255, 255, 0.65)",
      titleFont: "bold 20px sans-serif",
      subFont: "13px sans-serif"
    });

    // Mode 2: Free Flight
    drawGlassButton(m.btnFree, {
      title: "FREE FLIGHT",
      sub: "Jelajah Bebas • Jarak 12.00 KM",
      pressed: uiPress.menuFree,
      radius: 16,
      tint: menuSelectedMode === 1 ? "rgba(56, 189, 248, 0.30)" : "rgba(255, 255, 255, 0.22)",
      border: menuSelectedMode === 1 ? "#fef08a" : "rgba(255, 255, 255, 0.65)",
      titleFont: "bold 20px sans-serif",
      subFont: "13px sans-serif"
    });

    // Mode 3: Online Co-op Flight (Tanpa Room Code, Maksimal 4 Player)
    drawGlassButton(m.btnCoop, {
      title: "🛫 CO-OP FLIGHT (MULTIPLAYER 4 PLAYER)",
      sub: "Tanpa Room Code • Quick Join / Buat Room / Gabung Room Terbuka",
      pressed: false,
      radius: 15,
      tint: "rgba(56, 189, 248, 0.34)",
      border: "rgba(125, 211, 252, 0.88)",
      titleFont: isPortrait ? "bold 14px sans-serif" : "bold 16px sans-serif",
      subFont: "11px sans-serif"
    });

    setTextShadow(true);
    ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
    ctx.font = "12px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(
      isPortrait ? "[ENGINE] → [THR+] → [NOSE UP] → [GEAR]" : "KONTROL: [ENGINE] → [THR+] → [NOSE UP] → [GEAR] • [C] CUACA • [T] WAKTU",
      W * 0.5,
      m.cardY + m.cardH - 44
    );
    ctx.fillText("BY GAMER ID 62 • AERO EDITION", W * 0.5, m.cardY + m.cardH - 22);
    setTextShadow(false);

    // Draw BGM Settings Popover when opened
    if (bgmMenuOpen) {
      drawBgmSettingsModal(m.bgmPanel);
    }

    // Draw Online Leaderboard Modal when opened
    if (leaderboardState.open) {
      drawLeaderboardModal(m.lbPanel);
    }

  }

  function drawLeaderboardModal(lp) {
    ctx.fillStyle = "rgba(6, 14, 30, 0.62)";
    ctx.fillRect(0, 0, W, H);

    const { box, closeBtn, refreshBtn, nameBtn } = lp;

    pathRoundRect(box.x, box.y, box.w, box.h, 22);
    ctx.fillStyle = "rgba(15, 26, 48, 0.92)";
    ctx.fill();
    ctx.strokeStyle = "rgba(254, 240, 138, 0.85)";
    ctx.lineWidth = 2;
    ctx.stroke();

    setTextShadow(true);
    ctx.fillStyle = "#fef08a";
    ctx.font = "bold 15px monospace";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("🏆 GLOBAL LEADERBOARD (SOC 12KM)", box.x + 22, box.y + 29);

    ctx.fillStyle = "#bae6fd";
    ctx.font = "bold 11px monospace";
    ctx.textAlign = "right";
    ctx.fillText(`PILOT: ${pilotCallsign}`, box.x + box.w - 54, box.y + 29);
    setTextShadow(false);

    drawGlassButton(closeBtn, {
      title: "✕",
      pressed: false,
      radius: 9,
      tint: "rgba(239, 68, 68, 0.36)",
      border: "rgba(254, 202, 202, 0.75)",
      titleFont: "bold 14px sans-serif"
    });

    const listTop = box.y + 54;
    const listH = box.h - 114;
    pathRoundRect(box.x + 18, listTop, box.w - 36, listH, 14);
    ctx.fillStyle = "rgba(255, 255, 255, 0.06)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    if (leaderboardState.loading) {
      setTextShadow(true);
      ctx.fillStyle = "#e0f2fe";
      ctx.font = "bold 14px monospace";
      ctx.textAlign = "center";
      ctx.fillText("Memuat peringkat online...", box.x + box.w * 0.5, listTop + listH * 0.5);
      setTextShadow(false);
    } else if (leaderboardState.error) {
      setTextShadow(true);
      ctx.fillStyle = "#fca5a5";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(leaderboardState.error, box.x + box.w * 0.5, listTop + listH * 0.5);
      setTextShadow(false);
    } else if (leaderboardState.entries.length === 0) {
      setTextShadow(true);
      ctx.fillStyle = "#cbd5e1";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Belum ada catatan waktu. Jadilah yang pertama!", box.x + box.w * 0.5, listTop + listH * 0.5);
      setTextShadow(false);
    } else {
      const maxRows = Math.min(10, leaderboardState.entries.length);
      const rowH = Math.max(24, Math.min(32, Math.floor((listH - 12) / 10)));

      for (let i = 0; i < maxRows; i++) {
        const entry = leaderboardState.entries[i];
        const ry = listTop + 8 + i * rowH;
        const isMe = entry.id === pilotDeviceId;

        if (isMe) {
          pathRoundRect(box.x + 24, ry - 2, box.w - 48, rowH - 3, 7);
          ctx.fillStyle = "rgba(56, 189, 248, 0.24)";
          ctx.fill();
        }

        const rankColor = i === 0 ? "#facc15" : i === 1 ? "#e2e8f0" : i === 2 ? "#fb923c" : "#94a3b8";
        ctx.font = "bold 12px monospace";
        ctx.textBaseline = "middle";

        ctx.fillStyle = rankColor;
        ctx.textAlign = "left";
        ctx.fillText(`#${i + 1}`, box.x + 30, ry + rowH * 0.45);

        ctx.fillStyle = isMe ? "#fef08a" : "#ffffff";
        ctx.fillText(entry.name, box.x + 64, ry + rowH * 0.45);

        ctx.fillStyle = entry.weather === "HUJAN" ? "#7dd3fc" : "#bbf7d0";
        ctx.textAlign = "center";
        ctx.fillText(entry.weather, box.x + box.w * 0.64, ry + rowH * 0.45);

        ctx.fillStyle = "#fef08a";
        ctx.textAlign = "right";
        ctx.fillText(`${entry.time}s`, box.x + box.w - 30, ry + rowH * 0.45);
      }
    }

    const hasPending = Boolean(getPendingScore());
    drawGlassButton(refreshBtn, {
      title: hasPending ? "⬆ KIRIM ULANG" : "⟳ REFRESH",
      pressed: false,
      radius: 10,
      tint: hasPending ? "rgba(250, 204, 21, 0.34)" : "rgba(255, 255, 255, 0.16)",
      titleFont: "bold 12px monospace"
    });

    drawGlassButton(nameBtn, {
      title: `✏ NAMA: ${pilotCallsign}`,
      pressed: false,
      radius: 10,
      tint: "rgba(56, 189, 248, 0.32)",
      titleFont: "bold 12px monospace"
    });
  }

  function drawScore(env) {
    const scoreHorizonY = H * 0.82;
    drawSkyGradient(600, env);
    drawMenuClouds(env);
    drawParallaxMountains(env, scoreHorizonY);
    drawCitySkyline(env, scoreHorizonY);
    drawRainAndWeatherMist(env);

    const s = getScoreLayout();

    pathRoundRect(s.cardX, s.cardY, s.cardW, s.cardH, 24);
    ctx.fillStyle = "rgba(255, 255, 255, 0.24)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.7)";
    ctx.lineWidth = 1.8;
    ctx.stroke();

    setTextShadow(true);
    ctx.fillStyle = "#bbf7d0";
    ctx.font = "bold 14px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`MISSION ACCOMPLISHED • SOC (12.00 KM) • ${env.weather.label}`, W * 0.5, s.cardY + 46);

    ctx.fillStyle = "#ffffff";
    ctx.font = isPortrait ? "bold 28px sans-serif" : "bold 34px sans-serif";
    ctx.fillText("PENDARATAN SUKSES", W * 0.5, s.cardY + 94);

    ctx.fillStyle = "#fef08a";
    ctx.font = isPortrait ? "bold 62px monospace" : "bold 72px monospace";
    ctx.fillText(`${state.finalTime} SEC`, W * 0.5, s.cardY + 178);

    ctx.fillStyle = "#ffffff";
    ctx.font = "14px sans-serif";
    ctx.fillText(
      `Waktu: ${Math.round(state.elapsedTime)}s  |  Bonus: -${state.bonusSeconds}s  |  Rekor: ${bestTime}s`,
      W * 0.5,
      s.cardY + 236
    );

    ctx.fillStyle = "#e0f2fe";
    ctx.font = "bold 15px sans-serif";
    ctx.fillText(state.landingRating || "SMOOTH LANDING", W * 0.5, s.cardY + 272);

    if (leaderboardState.statusText) {
      ctx.fillStyle = leaderboardState.lastSubmitOk ? "#bbf7d0" : "#fde68a";
      ctx.font = "bold 12px monospace";
      ctx.fillText(leaderboardState.statusText, W * 0.5, s.cardY + 300);
    }
    setTextShadow(false);

    drawGlassButton(s.againBtn, {
      title: "TERBANG LAGI",
      pressed: uiPress.scoreAgain,
      radius: 14,
      titleFont: "bold 15px sans-serif"
    });

    drawGlassButton(s.menuBtn, {
      title: "MENU UTAMA",
      pressed: uiPress.scoreMenu,
      radius: 14,
      titleFont: "bold 15px sans-serif"
    });
  }

  function render() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const sx = canvas.width / Math.max(1, window.innerWidth);
    const sy = canvas.height / Math.max(1, window.innerHeight);
    ctx.scale(uiScale * sx, uiScale * sy);

    const env = getEnvironmentLighting();

    if (scene === "menu") {
      drawMenu(env);
      return;
    }

    if (scene === "score") {
      drawScore(env);
      return;
    }

    drawSkyGradient(state.altitudeFt, env);
    drawParallaxMountains(env);
    drawCitySkyline(env);

    ctx.save();
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;

    ctx.translate(W * 0.5 + shakeX, H * 0.5 + shakeY);
    ctx.scale(state.camZoom, state.camZoom);
    ctx.translate(-state.camX, -state.camY);

    for (const c of clouds) {
      if (c.layer === 1) drawCloud(c, env);
    }

    drawAirportsAndTerrain(env);
    drawSkyRings();
    drawCoopMateAircraft(env);
    drawAircraft(env);

    for (const c of clouds) {
      if (c.layer === 0) drawCloud(c, env);
    }

    ctx.restore();

    // Foreground Rain & Mist Overlay (Velocity-Synced)
    drawRainAndWeatherMist(env);

    drawCoopMateOffscreenIndicator();
    drawCockpitHud(env);
  }

  let lastTs = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;

    state.strobeTimer += dt;
    updateBgmScheduler(dt);

    if (scene === "timeflight" || scene === "freeflight" || scene === "coop") {
      updateFlight(dt);
    }
    updateWeatherEffects(dt);

    // Kinematic trajectory prediction + critically-damped spring + SSE watchdog
    if (coopFlight.active) {
      updateCoopMatesKinematics(dt, now);
    }

    render();
    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
})();
