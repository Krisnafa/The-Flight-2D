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
  // REAL-TIME DAY / NIGHT CYCLE SYSTEM (Synced to Local Device Clock)
  // =========================================================================
  const TIME_MODES = ["auto", "morning", "day", "sunset", "night"];
  let timeModeIndex = 0; // 0 = "auto" (Real-Time Clock)

  const SKY_KEYFRAMES = [
    { h: 0.0,  top: [4, 10, 26],   mid: [9, 21, 52],    hor: [18, 38, 82],    night: 1.0,  sunset: 0.0  },
    { h: 4.5,  top: [6, 14, 36],   mid: [18, 30, 68],   hor: [48, 45, 92],    night: 0.92, sunset: 0.2  },
    { h: 5.5,  top: [26, 42, 96],  mid: [138, 72, 114], hor: [251, 146, 60],  night: 0.45, sunset: 0.85 },
    { h: 6.5,  top: [24, 112, 208],mid: [115, 178, 232],hor: [253, 224, 152], night: 0.05, sunset: 0.35 },
    { h: 8.5,  top: [18, 128, 224],mid: [105, 181, 239],hor: [192, 234, 254], night: 0.0,  sunset: 0.0  },
    { h: 15.5, top: [18, 128, 224],mid: [105, 181, 239],hor: [192, 234, 254], night: 0.0,  sunset: 0.0  },
    { h: 16.75,top: [28, 104, 196],mid: [168, 156, 176],hor: [253, 186, 116], night: 0.05, sunset: 0.45 },
    { h: 17.75,top: [30, 44, 114], mid: [186, 74, 58],  hor: [251, 146, 36],  night: 0.35, sunset: 1.0  },
    { h: 18.5, top: [14, 22, 64],  mid: [76, 36, 88],   hor: [194, 65, 34],   night: 0.78, sunset: 0.65 },
    { h: 19.3, top: [4, 10, 26],   mid: [9, 21, 52],    hor: [18, 38, 82],    night: 1.0,  sunset: 0.0  },
    { h: 24.0, top: [4, 10, 26],   mid: [9, 21, 52],    hor: [18, 38, 82],    night: 1.0,  sunset: 0.0  }
  ];

  function getEnvironmentLighting() {
    const mode = TIME_MODES[timeModeIndex];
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

    return {
      mode,
      hour,
      timeText,
      phaseLabel,
      top: lerpRgb(k0.top, k1.top, t),
      mid: lerpRgb(k0.mid, k1.mid, t),
      hor: lerpRgb(k0.hor, k1.hor, t),
      night: lerp(k0.night, k1.night, t),
      sunset: lerp(k0.sunset, k1.sunset, t)
    };
  }

  // Twinkling Starfield for Night & Dusk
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

  // Synthesized Propeller Engine Audio (Web Audio API)
  const audio = {
    ctx: null,
    osc1: null,
    osc2: null,
    gain: null,
    filter: null,
    muted: false,
    initialized: false
  };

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
      osc1.frequency.value = 38;
      osc2.frequency.value = 76;

      filter.type = "lowpass";
      filter.frequency.value = 180;
      filter.Q.value = 2.2;

      gain.gain.value = 0.0001;

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(actx.destination);

      osc1.start();
      osc2.start();

      audio.ctx = actx;
      audio.osc1 = osc1;
      audio.osc2 = osc2;
      audio.filter = filter;
      audio.gain = gain;
      audio.initialized = true;
    } catch (_) {
      // Ignore if audio blocked
    }
  }

  function updateAudio(engineOn, rpmRatio) {
    if (!audio.initialized || !audio.ctx) return;
    const now = audio.ctx.currentTime;
    if (audio.muted || !engineOn) {
      audio.gain.gain.setTargetAtTime(0.0001, now, 0.08);
      return;
    }
    const baseFreq = 34 + rpmRatio * 52;
    audio.osc1.frequency.setTargetAtTime(baseFreq, now, 0.06);
    audio.osc2.frequency.setTargetAtTime(baseFreq * 2.02, now, 0.06);
    audio.filter.frequency.setTargetAtTime(140 + rpmRatio * 340, now, 0.08);
    audio.gain.gain.setTargetAtTime(0.03 + rpmRatio * 0.06, now, 0.08);
  }

  // Persistence for Time Flight best record
  const BEST_KEY = "theflight2d_aero_best_sec";
  let bestTime = Number(localStorage.getItem(BEST_KEY));
  if (!Number.isFinite(bestTime) || bestTime <= 0) bestTime = null;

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

  // Clouds (wrap seamlessly across any distance)
  const clouds = [];
  for (let i = 0; i < 65; i++) {
    clouds.push({
      x: -2200 + i * 80 + Math.sin(i * 17.3) * 140,
      y: -360 - ((i * 193) % 1350),
      scale: 0.75 + ((i * 29) % 10) * 0.12,
      speed: 8 + (i % 5) * 3,
      layer: i % 2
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
    state.statusMessage = "TEKAN [ENGINE] LALU TAHAN [THR +] UNTUK TAKE-OFF";
    state.statusTimer = 4.5;

    state.input.throttleUp = false;
    state.input.throttleDown = false;
    state.input.noseUp = false;
    state.input.noseDown = false;
    state.input.brake = false;

    for (let i = 0; i < clouds.length; i++) {
      clouds[i].x = -2200 + i * 80 + Math.sin(i * 17.3) * 140;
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
      const topY = 18;
      return {
        menuBtn: { x: 18, y: topY, w: 72, h: 42 },
        muteBtn: { x: 96, y: topY, w: 42, h: 42 },
        fsBtn: { x: 144, y: topY, w: 42, h: 42 },
        timeBtn: { x: 192, y: topY, w: 94, h: 42 },
        horizon: { x: W - 44, y: topY + 22, r: 24 },
        telemetry: { x: 18, y: topY + 52, w: W - 36, h: 58 },
        bannerY: topY + 120,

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
    const teleW = Math.min(480, W - 430);
    return {
      menuBtn: { x: 22, y: topY, w: 76, h: 44 },
      muteBtn: { x: 104, y: topY, w: 42, h: 44 },
      fsBtn: { x: 152, y: topY, w: 42, h: 44 },
      timeBtn: { x: W - 208, y: topY + 10, w: 104, h: 44 },
      horizon: { x: W - 56, y: topY + 32, r: 34 },
      telemetry: { x: W * 0.5 - teleW * 0.5 - 12, y: topY, w: teleW, h: 58 },
      bannerY: topY + 68,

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
    const cardW = Math.min(640, W - 36);
    const cardH = isPortrait ? Math.min(640, H - 56) : Math.min(460, H - 32);
    const cardX = W * 0.5 - cardW * 0.5;
    const cardY = H * 0.5 - cardH * 0.5;

    if (isPortrait) {
      const btnW = cardW - 48;
      const btnH = 108;
      return {
        cardX,
        cardY,
        cardW,
        cardH,
        timeBtn: { x: cardX + 24, y: cardY + 150, w: btnW, h: 42 },
        btnTime: { x: cardX + 24, y: cardY + 206, w: btnW, h: btnH },
        btnFree: { x: cardX + 24, y: cardY + 328, w: btnW, h: btnH }
      };
    }

    const gap = 22;
    const btnW = (cardW - 48 - gap) * 0.5;
    const btnH = 118;
    return {
      cardX,
      cardY,
      cardW,
      cardH,
      timeBtn: { x: W * 0.5 - 145, y: cardY + 148, w: 290, h: 38 },
      btnTime: { x: cardX + 24, y: cardY + 198, w: btnW, h: btnH },
      btnFree: { x: cardX + 24 + btnW + gap, y: cardY + 198, w: btnW, h: btnH }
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
    uiPress.engine = false;
    uiPress.gear = false;
    uiPress.retry = false;
    uiPress.menuTime = false;
    uiPress.menuFree = false;
    uiPress.scoreAgain = false;
    uiPress.scoreMenu = false;
  }

  function syncTouchButtons() {
    if (scene !== "timeflight" && scene !== "freeflight") return;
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
      if (pointInRect(pt.x, pt.y, m.timeBtn)) {
        uiPress.time = true;
        cycleTimeMode();
      } else if (pointInRect(pt.x, pt.y, m.btnTime)) {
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
        resetFlight("timeflight");
      } else if (pointInRect(pt.x, pt.y, s.menuBtn)) {
        uiPress.scoreMenu = true;
        scene = "menu";
      }
      return;
    }

    if (scene === "timeflight" || scene === "freeflight") {
      const hud = getHudLayout();

      if (pointInRect(pt.x, pt.y, hud.menuBtn)) {
        uiPress.menu = true;
        updateAudio(false, 0);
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

      if (pointInRect(pt.x, pt.y, hud.timeBtn)) {
        uiPress.time = true;
        cycleTimeMode();
        return;
      }

      if ((state.crashed || state.landedSuccess) && pointInRect(pt.x, pt.y, hud.retryBtn)) {
        uiPress.retry = true;
        resetFlight(scene);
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
    pointers.set(id, screenToWorld(clientX, clientY));
    syncTouchButtons();
  }

  function handlePointerUp(id) {
    pointers.delete(id);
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

  // Keyboard Controls
  const keys = new Set();
  window.addEventListener("keydown", (e) => {
    initAudio();
    keys.add(e.code);

    if (e.code === "KeyT") {
      cycleTimeMode();
    }

    if (scene === "timeflight" || scene === "freeflight") {
      if (e.code === "KeyE" && !state.crashed) {
        state.engine = !state.engine;
        if (state.engine && state.throttle < 0.15) state.throttle = 0.25;
      } else if (e.code === "KeyG" && !state.crashed) {
        toggleGear();
      } else if (e.code === "KeyR") {
        resetFlight(scene);
      } else if (e.code === "KeyF") {
        toggleFullscreen();
      } else if (e.code === "Escape") {
        updateAudio(false, 0);
        scene = "menu";
      }
    }
  });
  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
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
      { w: 18, h: 6, color: "#f8fafc" },
      { w: 14, h: 5, color: "#dc2626" },
      { w: 22, h: 4, color: "#334155" },
      { w: 12, h: 12, color: "#0284c7" },
      { w: 16, h: 5, color: "#e2e8f0" },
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

  // Realistic 2D Aerodynamics & Flight Physics
  function updateFlight(dt) {
    state.strobeTimer += dt;

    if (state.statusTimer > 0) {
      state.statusTimer -= dt;
    }

    if (state.shake > 0) {
      state.shake = Math.max(0, state.shake - dt * 32);
    }

    for (let i = state.smoke.length - 1; i >= 0; i--) {
      const s = state.smoke[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= Math.pow(0.55, dt);
      s.vy -= 26 * dt;
      s.size += 18 * dt;
      s.alpha -= 0.36 * dt;
      if (s.alpha <= 0) state.smoke.splice(i, 1);
    }

    for (let i = state.flames.length - 1; i >= 0; i--) {
      const f = state.flames[i];
      f.x += f.vx * dt;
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
      c.x -= c.speed * dt;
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

    if (scene === "timeflight" && !state.landedSuccess) {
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
    const braking = state.input.brake || keys.has("Space");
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

      if (braking && !thrUp) {
        if (state.vx > 8) {
          state.reversing = false;
          state.vx = Math.max(0, state.vx - (310 + aeroDrag + rollDecel) * dt);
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

      const desiredPitchRate = -state.elevator * 1.15 * controlAuthority;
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
      const dx = -Math.cos(gamma) * dragMag;
      const dy = -Math.sin(gamma) * dragMag;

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
      const tailX = state.x - Math.cos(state.pitch) * 34;
      const tailY = state.y - Math.sin(state.pitch) * 34;
      state.trails.push({ x: tailX, y: tailY, alpha: 0.45 });
    }

    if (scene === "timeflight") {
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

    // Twinkling Stars (appear smoothly during dusk, night, and pre-dawn)
    const starVis = Math.max(0, Math.min(1, (env.night - 0.22) / 0.65));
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

    // Glowing Moon at Night / Dusk
    if (env.night > 0.25) {
      const moonAlpha = Math.min(1, (env.night - 0.25) / 0.55);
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

      // Moon disc
      ctx.fillStyle = `rgba(248, 250, 252, ${(0.96 * moonAlpha).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(moonX, moonY, 24, 0, Math.PI * 2);
      ctx.fill();

      // Subtle lunar craters
      ctx.fillStyle = `rgba(203, 213, 225, ${(0.45 * moonAlpha).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(moonX - 7, moonY - 5, 5, 0, Math.PI * 2);
      ctx.arc(moonX + 8, moonY + 4, 4, 0, Math.PI * 2);
      ctx.arc(moonX - 2, moonY + 9, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sun (rises & sets near horizon during morning/sunset, high during day)
    if (env.night < 0.85) {
      const sunAlpha = Math.max(0, Math.min(1, (0.85 - env.night) / 0.5));
      const sunX = W * 0.78 - ((state.camX * 0.004) % 200);
      const lowHorizonDrop = env.sunset * (H * 0.28);
      const sunY = Math.min(H * 0.62, 110 + altFt * 0.02 + lowHorizonDrop);

      const coreColor = env.sunset > 0.35 ? "rgba(255, 237, 213, " : "rgba(255, 253, 232, ";
      const glowColor = env.sunset > 0.35 ? "rgba(249, 115, 22, " : "rgba(254, 240, 138, ";

      const sunGrad = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 175);
      sunGrad.addColorStop(0, `${coreColor}${(0.95 * sunAlpha).toFixed(3)})`);
      sunGrad.addColorStop(0.28, `${glowColor}${(0.48 * sunAlpha).toFixed(3)})`);
      sunGrad.addColorStop(1, `${glowColor}0)`);
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 175, 0, Math.PI * 2);
      ctx.fill();
    }

    // Warm Sunset / Sunrise Horizon Glow Band
    if (env.sunset > 0.05) {
      const bandGrad = ctx.createLinearGradient(0, H * 0.55, 0, H);
      bandGrad.addColorStop(0, "rgba(251, 146, 60, 0)");
      bandGrad.addColorStop(1, `rgba(249, 115, 22, ${(env.sunset * 0.34).toFixed(3)})`);
      ctx.fillStyle = bandGrad;
      ctx.fillRect(0, H * 0.55, W, H * 0.45);
    }
  }

  function drawParallaxMountains(env) {
    const horizonScreenY = H * 0.5 - state.camY * state.camZoom;

    let farCol = [91, 134, 181];
    let nearCol = [59, 110, 140];

    if (env.sunset > 0) {
      farCol = lerpRgb(farCol, [118, 68, 96], env.sunset);
      nearCol = lerpRgb(nearCol, [76, 42, 68], env.sunset);
    }
    if (env.night > 0) {
      farCol = lerpRgb(farCol, [13, 24, 48], env.night);
      nearCol = lerpRgb(nearCol, [8, 16, 34], env.night);
    }

    ctx.fillStyle = rgbStr(farCol);
    ctx.beginPath();
    ctx.moveTo(0, H);
    const step1 = 220;
    const start1 = Math.floor((state.camX * 0.14 - W) / step1) * step1;
    for (let wx = start1; wx <= start1 + W + step1 * 3; wx += step1) {
      const sx = wx - state.camX * 0.14 + W * 0.5;
      const peakH = 140 + Math.abs(Math.sin(wx * 0.0031) * 165 + Math.cos(wx * 0.0017) * 85);
      ctx.lineTo(sx, horizonScreenY - peakH * 0.65);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = rgbStr(nearCol);
    ctx.beginPath();
    ctx.moveTo(0, H);
    const step2 = 160;
    const start2 = Math.floor((state.camX * 0.32 - W) / step2) * step2;
    for (let wx = start2; wx <= start2 + W + step2 * 3; wx += step2) {
      const sx = wx - state.camX * 0.32 + W * 0.5;
      const hillH = 65 + Math.abs(Math.sin(wx * 0.0052 + 1.4) * 95);
      ctx.lineTo(sx, horizonScreenY - hillH * 0.55);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
  }

  function drawCloud(c, env) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.scale(c.scale, c.scale);

    let cloudCol = c.layer === 0 ? [255, 255, 255] : [241, 245, 249];
    let cloudAlpha = c.layer === 0 ? 0.86 : 0.62;

    if (env.sunset > 0) {
      cloudCol = lerpRgb(cloudCol, [254, 196, 146], env.sunset * 0.85);
    }
    if (env.night > 0) {
      cloudCol = lerpRgb(cloudCol, [51, 65, 92], env.night);
      cloudAlpha = lerp(cloudAlpha, c.layer === 0 ? 0.32 : 0.2, env.night);
    }

    ctx.fillStyle = rgbStr(cloudCol, cloudAlpha);
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.arc(32, -10, 42, 0, Math.PI * 2);
    ctx.arc(72, -4, 36, 0, Math.PI * 2);
    ctx.arc(102, 8, 26, 0, Math.PI * 2);
    ctx.arc(-30, 8, 26, 0, Math.PI * 2);
    ctx.fill();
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
      ctx.fillStyle = env.night > 0.5 ? "rgba(255,255,255,0.35)" : "rgba(255,255,255,0.6)";
      ctx.fillRect(mx - 1, GROUND_Y, 2, 14);
      ctx.font = "bold 12px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      const label = meters >= 1000 ? `${(meters / 1000).toFixed(1)} KM` : `${meters} M`;
      ctx.fillText(label, mx, GROUND_Y + 32);
    }

    const startIdx = Math.max(0, Math.floor((viewLeft - 3200) / AIRPORT_SPACING_PX));
    const endIdx = Math.max(0, Math.ceil((viewRight + 1000) / AIRPORT_SPACING_PX));

    for (let idx = startIdx; idx <= endIdx; idx++) {
      const ap = getAirportByIndex(idx);
      if (ap.endX + 400 < viewLeft || ap.startX - 400 > viewRight) continue;

      const rwW = ap.endX - ap.startX;

      // Hangar
      const hx = ap.towerX - 180;
      ctx.fillStyle = env.night > 0.5 ? "#1e293b" : "#475569";
      ctx.fillRect(hx, -78, 130, 78);
      ctx.fillStyle = env.night > 0.5 ? "#0f172a" : "#1e293b";
      ctx.beginPath();
      ctx.arc(hx + 65, -78, 65, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = env.night > 0.5 ? "#334155" : "#94a3b8";
      ctx.fillRect(hx + 20, -52, 90, 52);

      // Hangar warm interior lights at night/dusk
      if (env.night > 0.35) {
        ctx.fillStyle = `rgba(253, 224, 71, ${(env.night * 0.75).toFixed(2)})`;
        ctx.fillRect(hx + 32, -40, 24, 14);
        ctx.fillRect(hx + 74, -40, 24, 14);
      }

      // Control Tower
      const tx = ap.towerX;
      ctx.fillStyle = env.night > 0.5 ? "#64748b" : "#e2e8f0";
      ctx.fillRect(tx - 16, -135, 32, 135);
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.moveTo(tx - 28, -135);
      ctx.lineTo(tx + 28, -135);
      ctx.lineTo(tx + 22, -162);
      ctx.lineTo(tx - 22, -162);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = env.night > 0.35 ? "#fef08a" : "#38bdf8";
      ctx.fillRect(tx - 21, -156, 42, 14);

      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(tx, -162);
      ctx.lineTo(tx, -184);
      ctx.stroke();

      // Flashing Red Tower Beacon at Night/Dusk
      const beaconOn = Math.floor(state.strobeTimer * 2.5) % 2 === 0;
      if (env.night > 0.25 && beaconOn) {
        ctx.fillStyle = "rgba(239, 68, 68, 0.35)";
        ctx.beginPath();
        ctx.arc(tx, -186, 12, 0, Math.PI * 2);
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
      ctx.fillStyle = "#f97316";
      ctx.beginPath();
      ctx.moveTo(wx, -56);
      ctx.lineTo(wx + 34, -50 + Math.sin(state.strobeTimer * 6) * 3);
      ctx.lineTo(wx + 34, -42 + Math.sin(state.strobeTimer * 6) * 3);
      ctx.lineTo(wx, -46);
      ctx.closePath();
      ctx.fill();

      // Runway Asphalt
      ctx.fillStyle = env.night > 0.5 ? "#0f172a" : "#1e293b";
      ctx.fillRect(ap.startX, GROUND_Y - 2, rwW, 18);

      // Centerline Dashes
      ctx.fillStyle = env.night > 0.5 ? "#cbd5e1" : "#f8fafc";
      for (let lx = ap.startX + 40; lx < ap.endX - 40; lx += 75) {
        ctx.fillRect(lx, GROUND_Y + 4, 38, 4);
      }

      // Runway Edge Lights (Glow brightly at night & dusk for clear visibility!)
      const glowAlpha = Math.max(0, (env.night - 0.2) * 0.42);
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
          ctx.arc(lx, GROUND_Y - 4, 13, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = lightColor;
        ctx.beginPath();
        ctx.arc(lx, GROUND_Y - 4, env.night > 0.4 ? 3.8 : 3, 0, Math.PI * 2);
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

  function drawWreckedAircraft() {
    ctx.fillStyle = "rgba(15, 23, 42, 0.65)";
    ctx.beginPath();
    ctx.ellipse(state.x, GROUND_Y + 2, 68, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    for (const d of state.debris) {
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.rot);
      ctx.fillStyle = d.color;
      ctx.fillRect(-d.w * 0.5, -d.h * 0.5, d.w, d.h);
      ctx.restore();
    }

    ctx.save();
    ctx.translate(state.x - 38, state.y + 3);
    ctx.rotate(-0.34);

    ctx.fillStyle = "#991b1b";
    ctx.beginPath();
    ctx.moveTo(6, -2);
    ctx.lineTo(-14, -22);
    ctx.lineTo(-18, -21);
    ctx.lineTo(-11, 4);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#cbd5e1";
    ctx.beginPath();
    ctx.moveTo(12, -5);
    ctx.lineTo(-14, -4);
    ctx.lineTo(-14, 5);
    ctx.lineTo(10, 7);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#1e293b";
    ctx.fillRect(8, -5, 5, 12);
    ctx.restore();

    ctx.save();
    ctx.translate(state.x + 12, state.y + 4);
    ctx.rotate(0.16);

    ctx.fillStyle = "#e2e8f0";
    ctx.beginPath();
    ctx.moveTo(34, 0);
    ctx.quadraticCurveTo(20, -13, -8, -13);
    ctx.lineTo(-22, -7);
    ctx.lineTo(-20, 8);
    ctx.lineTo(-4, 10);
    ctx.quadraticCurveTo(22, 10, 34, 2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#991b1b";
    ctx.fillRect(-20, -1, 52, 3.5);

    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.moveTo(6, -9);
    ctx.quadraticCurveTo(-4, -18, -16, -9);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-4, -14);
    ctx.lineTo(-9, -9);
    ctx.moveTo(0, -12);
    ctx.lineTo(-3, -9);
    ctx.stroke();

    ctx.fillStyle = "#991b1b";
    ctx.beginPath();
    ctx.moveTo(41, 1);
    ctx.lineTo(33, -5);
    ctx.lineTo(33, 7);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(37, 0);
    ctx.lineTo(42, -13);
    ctx.moveTo(37, 2);
    ctx.lineTo(30, 12);
    ctx.stroke();

    ctx.fillStyle = "#0f172a";
    ctx.fillRect(-23, -8, 6, 17);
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

    ctx.save();
    ctx.translate(state.x, state.y);
    ctx.rotate(state.pitch);

    // Forward Landing Headlight Cone at Night / Dusk when Engine or Gear is active
    if (env.night > 0.3 && (state.engine || state.gearDown)) {
      const beamAlpha = Math.min(0.32, (env.night - 0.3) * 0.45);
      const beamGrad = ctx.createLinearGradient(44, 4, 280, 26);
      beamGrad.addColorStop(0, `rgba(254, 249, 195, ${beamAlpha.toFixed(3)})`);
      beamGrad.addColorStop(1, "rgba(254, 249, 195, 0)");
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(44, 2);
      ctx.lineTo(280, -24);
      ctx.lineTo(280, 62);
      ctx.lineTo(44, 8);
      ctx.closePath();
      ctx.fill();
    }

    // Animated retractable landing gear
    const deploy = state.gearDeploy;
    if (deploy > 0.03) {
      const gearDrop = deploy * (14 - state.gearCompression);
      const wheelRadiusMain = 6 * Math.min(1, deploy * 1.25);
      const wheelRadiusTail = 3.8 * Math.min(1, deploy * 1.25);

      const mainAxleX = 6 + 4 * deploy;
      const mainAxleY = 8 + gearDrop;
      const tailAxleX = -34 - 4 * deploy;
      const tailAxleY = 6 + gearDrop * 0.88;

      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(6, 8);
      ctx.lineTo(mainAxleX, mainAxleY);
      ctx.moveTo(-34, 6);
      ctx.lineTo(tailAxleX, tailAxleY);
      ctx.stroke();

      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.arc(mainAxleX, mainAxleY, wheelRadiusMain, 0, Math.PI * 2);
      ctx.arc(tailAxleX, tailAxleY, wheelRadiusTail, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#cbd5e1";
      ctx.beginPath();
      ctx.arc(mainAxleX, mainAxleY, wheelRadiusMain * 0.38, 0, Math.PI * 2);
      ctx.fill();
    }

    // Tail fin
    ctx.fillStyle = "#dc2626";
    ctx.beginPath();
    ctx.moveTo(-26, -2);
    ctx.lineTo(-44, -24);
    ctx.lineTo(-48, -24);
    ctx.lineTo(-42, 4);
    ctx.closePath();
    ctx.fill();

    // Moving elevator
    ctx.save();
    ctx.translate(-38, 1);
    ctx.rotate(-state.elevator * 0.38);
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(-12, -2, 14, 4);
    ctx.restore();

    // Fuselage
    ctx.fillStyle = "#f8fafc";
    ctx.beginPath();
    ctx.moveTo(46, 0);
    ctx.quadraticCurveTo(32, -13, 4, -13);
    ctx.lineTo(-42, -5);
    ctx.lineTo(-42, 5);
    ctx.lineTo(6, 11);
    ctx.quadraticCurveTo(34, 11, 46, 2);
    ctx.closePath();
    ctx.fill();

    // Red stripe
    ctx.fillStyle = "#dc2626";
    ctx.beginPath();
    ctx.moveTo(44, 0);
    ctx.lineTo(-41, 0);
    ctx.lineTo(-41, 3.5);
    ctx.lineTo(42, 3.5);
    ctx.closePath();
    ctx.fill();

    // Canopy (warm cockpit instrument glow at night)
    ctx.fillStyle = env.night > 0.45 ? "#0369a1" : "#0284c7";
    ctx.beginPath();
    ctx.moveTo(16, -9);
    ctx.quadraticCurveTo(4, -20, -14, -9);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#e0f2fe";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Wing
    pathRoundRect(-8, 0, 24, 6, 3);
    ctx.fillStyle = "#e2e8f0";
    ctx.fill();

    // Navigation Strobe Light (bright halo at night)
    const strobeOn = Math.floor(state.strobeTimer * 4) % 2 === 0;
    if (strobeOn && env.night > 0.25) {
      ctx.fillStyle = "rgba(34, 197, 94, 0.38)";
      ctx.beginPath();
      ctx.arc(4, 3, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = strobeOn ? "#22c55e" : "#15803d";
    ctx.beginPath();
    ctx.arc(4, 3, 2.6, 0, Math.PI * 2);
    ctx.fill();

    // Tail Anti-Collision Red Strobe at Night
    if (!strobeOn && env.night > 0.25) {
      ctx.fillStyle = "rgba(239, 68, 68, 0.42)";
      ctx.beginPath();
      ctx.arc(-45, -23, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ef4444";
      ctx.beginPath();
      ctx.arc(-45, -23, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Spinner
    ctx.fillStyle = "#dc2626";
    ctx.beginPath();
    ctx.moveTo(54, 1);
    ctx.lineTo(45, -5);
    ctx.lineTo(45, 7);
    ctx.closePath();
    ctx.fill();

    // Propeller
    const propSpan = 21 * Math.abs(Math.cos(state.propPhase));
    ctx.strokeStyle = state.rpm > 0.35 ? "rgba(226, 232, 240, 0.6)" : "#1e293b";
    ctx.lineWidth = state.rpm > 0.35 ? 3.5 : 2.5;
    ctx.beginPath();
    ctx.moveTo(49, -propSpan);
    ctx.lineTo(49, propSpan);
    ctx.stroke();

    ctx.restore();
  }

  // Bright Translucent Glass Cockpit HUD
  function drawCockpitHud(env) {
    const hud = getHudLayout();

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

    // Live Local Time / Cycle Pill Button (Tap to cycle REAL-TIME / PAGI / SIANG / SORE / MALAM)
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
        : {
            label: "TUJUAN",
            val: `${targetAp.code} • ${targetAp.index * 12} KM`,
            color: "#e0f2fe"
          }
    ];

    setTextShadow(true);
    cols.forEach((c, idx) => {
      const cx = tp.x + (tp.w / 4) * (idx + 0.5);
      ctx.fillStyle = "rgba(255, 255, 255, 0.88)";
      ctx.font = "bold 10px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(c.label, cx, tp.y + 18);

      ctx.fillStyle = c.color;
      ctx.font = isPortrait ? "bold 12px monospace" : "bold 14px monospace";
      ctx.fillText(c.val, cx, tp.y + 41);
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
      const bw = Math.min(440, W - 36);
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
      const bw = Math.min(340, W - 40);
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
          : `➔ ${targetAp.code} • SISA JARAK: ${distText}`;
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

    const brakeActive = state.input.brake || keys.has("Space");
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
        title: "TERBANG ULANG",
        pressed: uiPress.retry,
        radius: 14,
        titleFont: "bold 16px sans-serif"
      });
    }
  }

  function drawMenu(env) {
    drawSkyGradient(200, env);
    drawParallaxMountains(env);

    ctx.fillStyle = env.night > 0.5 ? "#082416" : "#16a34a";
    ctx.fillRect(0, H - 86, W, 86);
    ctx.fillStyle = env.night > 0.5 ? "#0f172a" : "#1e293b";
    ctx.fillRect(0, H - 68, W, 22);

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
    ctx.fillText("2D AVIATION FLIGHT SIMULATOR", W * 0.5, m.cardY + 40);

    ctx.fillStyle = "#ffffff";
    ctx.font = isPortrait ? "bold 38px sans-serif" : "bold 48px sans-serif";
    ctx.fillText("THE FLIGHT 2D", W * 0.5, m.cardY + 86);

    ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
    ctx.font = "14px sans-serif";
    ctx.fillText("Jarak Antar Bandara 12.00 KM • Real-Time Day-Night Cycle", W * 0.5, m.cardY + 126);
    setTextShadow(false);

    // Real-Time / Day-Night Preview Selector Pill
    const timePillLabel =
      env.mode === "auto"
        ? `WAKTU NYATA: ${env.timeText} (${env.phaseLabel}) ⟳`
        : `PREVIEW: ${env.phaseLabel} (${env.timeText}) ⟳`;
    drawGlassButton(m.timeBtn, {
      title: timePillLabel,
      pressed: uiPress.time,
      radius: 12,
      tint:
        env.phaseLabel === "SORE"
          ? "rgba(249, 115, 22, 0.36)"
          : env.phaseLabel === "MALAM"
          ? "rgba(30, 58, 138, 0.44)"
          : "rgba(255, 255, 255, 0.22)",
      titleFont: "bold 12px monospace"
    });

    // Mode 1: Time Flight
    drawGlassButton(m.btnTime, {
      title: "TIME FLIGHT",
      sub: bestTime ? `SOC (12.00 KM) • Rekor: ${bestTime}s` : "Terbang ke SOC (12.00 KM)",
      pressed: uiPress.menuTime,
      radius: 16,
      titleFont: "bold 20px sans-serif",
      subFont: "13px sans-serif"
    });

    // Mode 2: Free Flight
    drawGlassButton(m.btnFree, {
      title: "FREE FLIGHT",
      sub: "Jelajah Bebas • Jarak 12.00 KM",
      pressed: uiPress.menuFree,
      radius: 16,
      titleFont: "bold 20px sans-serif",
      subFont: "13px sans-serif"
    });

    setTextShadow(true);
    ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
    ctx.font = "12px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(
      isPortrait ? "[ENGINE] → [THR+] → [NOSE UP] → [GEAR]" : "KONTROL: [ENGINE] → [THR+] → [NOSE UP] → [GEAR] • [BRAKE/REV] MUNDUR",
      W * 0.5,
      m.cardY + m.cardH - 50
    );
    ctx.fillText("BY GAMER ID 62 • AERO EDITION", W * 0.5, m.cardY + m.cardH - 26);
    setTextShadow(false);
  }

  function drawScore(env) {
    drawSkyGradient(600, env);
    drawParallaxMountains(env);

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
    ctx.fillText("MISSION ACCOMPLISHED • ADI SOEMARMO INTL (12.00 KM)", W * 0.5, s.cardY + 46);

    ctx.fillStyle = "#ffffff";
    ctx.font = isPortrait ? "bold 32px sans-serif" : "bold 38px sans-serif";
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
    drawAircraft(env);

    for (const c of clouds) {
      if (c.layer === 0) drawCloud(c, env);
    }

    ctx.restore();

    drawCockpitHud(env);
  }

  let lastTs = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;

    state.strobeTimer += dt;
    if (scene === "timeflight" || scene === "freeflight") {
      updateFlight(dt);
    }
    render();
    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
})();
