(() => {
  const canvas = document.getElementById("oak");
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext("2d");

  const W = 400;
  const H = 400;
  const SEED = 2; // set to null for a random tree each visit
  const DURATION = 4.2; // seconds for full surge
  const FLASH_TAIL = 0.45; // seconds for active tip glow to settle to darkgreen
  const MAX_SEGMENTS = 1200;
  const MAX_GEN = 6;
  const MIN_WIDTH = 0.26;

  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  let rng = Math.random;
  const rand = (min, max) => min + rng() * (max - min);
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

  function buildTree() {
    const segs = [];
    const queue = [];
    const stalkCount = 3 + Math.floor(rng() * 2); // 3..4 main stalks

    for (let i = 0; i < stalkCount; i++) {
      const spread = stalkCount === 1 ? 0 : (i / (stalkCount - 1) - 0.5) * 2;
      const isCenter = Math.abs(spread) < 0.4;
      queue.push({
        x: W / 2 + spread * 9 + rand(-3, 3),
        y: H,
        angle: -Math.PI / 2 + spread * 0.28 + rand(-0.07, 0.07),
        width: isCenter ? rand(3.6, 4.4) : rand(2.6, 3.3),
        gen: 0,
        energy: isCenter ? rand(390, 450) : rand(310, 385),
        t: i === 0 ? 0 : rand(0.05, 0.34),
        sinceFork: 0,
        lastSide: spread < 0 ? -1 : 1,
      });
    }

    while (queue.length > 0 && segs.length < MAX_SEGMENTS) {
      // Pop earliest-time tip so segment budget spreads evenly across the whole tree
      let bestIdx = 0;
      for (let i = 1; i < queue.length; i++) {
        if (queue[i].t < queue[bestIdx].t) bestIdx = i;
      }
      const tip = queue.splice(bestIdx, 1)[0];

      if (tip.energy <= 0 || tip.width < MIN_WIDTH || tip.gen > MAX_GEN) continue;

      const step = rand(6.2, 10.5) * Math.pow(0.92, tip.gen);
      // Bio-electric angular kink: crisp organic bends with occasional lightning jogs
      const jitter = (0.22 + tip.gen * 0.06) * (rng() < 0.2 ? 1.8 : 1.0);
      let angle = tip.angle + rand(-jitter, jitter);

      // Primary stalks shoot upward strongly; higher generations fan freely outward
      if (tip.gen === 0) {
        angle += (-Math.PI / 2 - angle) * 0.1;
      } else if (tip.gen === 1) {
        angle += (-Math.PI / 2 - angle) * 0.04;
      }

      // Keep branches reaching upward/outward instead of curling back down into a tangle
      angle = clamp(angle, -Math.PI + 0.22, -0.22);

      // Soft steering away from canvas edges so the crown frames itself naturally
      const margin = 36;
      if (tip.x < margin) angle += (margin - tip.x) * 0.008;
      if (tip.x > W - margin) angle -= (tip.x - (W - margin)) * 0.008;
      if (tip.y < margin) {
        angle += tip.x < W / 2 ? -0.1 : 0.1;
      }
      angle = clamp(angle, -Math.PI + 0.22, -0.22);

      const nx = tip.x + Math.cos(angle) * step;
      const ny = tip.y + Math.sin(angle) * step;

      if (nx < 16 || nx > W - 16 || ny < 16 || ny > H + 2) continue;

      const speed = rand(150, 230) * Math.pow(0.95, tip.gen);
      const dt = step / speed;
      const nextWidth = tip.width * rand(0.976, 0.99);

      segs.push({
        x1: tip.x,
        y1: tip.y,
        x2: nx,
        y2: ny,
        w: (tip.width + nextWidth) * 0.5,
        gen: tip.gen,
        t0: tip.t,
        t1: tip.t + dt,
      });

      const nextEnergy = tip.energy - step;
      const sinceFork = tip.sinceFork + 1;
      const minGap = tip.gen === 0 ? 5 : tip.gen === 1 ? 4 : 3;
      const heightFactor = tip.y > H - 70 ? 0.35 : tip.y > 50 ? 1.15 : 0.65;
      const forkProb = (0.14 + tip.gen * 0.022) * heightFactor;

      if (
        sinceFork >= minGap &&
        tip.gen < MAX_GEN &&
        nextEnergy > 24 &&
        nextWidth > MIN_WIDTH * 1.25 &&
        rng() < forkProb
      ) {
        // Balance left/right while encouraging outward canopy spread
        const outward = tip.x < W * 0.45 ? -1 : tip.x > W * 0.55 ? 1 : -tip.lastSide;
        const side = rng() < 0.55 ? -tip.lastSide : outward;
        const symmetric = tip.gen >= 1 && rng() < 0.35;

        if (symmetric) {
          const splitA = rand(0.28, 0.52);
          const splitB = rand(0.28, 0.52);
          queue.push({
            x: nx,
            y: ny,
            angle: clamp(angle - splitA, -Math.PI + 0.22, -0.22),
            width: nextWidth * rand(0.68, 0.78),
            gen: tip.gen + 1,
            energy: nextEnergy * rand(0.72, 0.88),
            t: tip.t + dt,
            sinceFork: 0,
            lastSide: -1,
          });
          queue.push({
            x: nx,
            y: ny,
            angle: clamp(angle + splitB, -Math.PI + 0.22, -0.22),
            width: nextWidth * rand(0.66, 0.76),
            gen: tip.gen + 1,
            energy: nextEnergy * rand(0.68, 0.86),
            t: tip.t + dt,
            sinceFork: 0,
            lastSide: 1,
          });
        } else {
          // Main leader deflects slightly; side bolt/branch shoots sharply outward
          queue.push({
            x: nx,
            y: ny,
            angle: clamp(angle - side * rand(0.06, 0.18), -Math.PI + 0.22, -0.22),
            width: nextWidth * rand(0.82, 0.9),
            gen: tip.gen,
            energy: nextEnergy * rand(0.88, 0.97),
            t: tip.t + dt,
            sinceFork: 0,
            lastSide: side,
          });
          queue.push({
            x: nx,
            y: ny,
            angle: clamp(angle + side * rand(0.36, 0.72), -Math.PI + 0.22, -0.22),
            width: nextWidth * rand(0.56, 0.7),
            gen: tip.gen + 1,
            energy: nextEnergy * rand(0.58, 0.84),
            t: tip.t + dt,
            sinceFork: 0,
            lastSide: side,
          });
        }
      } else {
        queue.push({
          x: nx,
          y: ny,
          angle,
          width: nextWidth,
          gen: tip.gen,
          energy: nextEnergy,
          t: tip.t + dt,
          sinceFork,
          lastSide: tip.lastSide,
        });
      }
    }

    // Normalize timeline to a snappy, consistent surge duration
    let maxT = 0;
    for (let i = 0; i < segs.length; i++) {
      if (segs[i].t1 > maxT) maxT = segs[i].t1;
    }
    if (maxT > 0) {
      const scale = DURATION / maxT;
      for (let i = 0; i < segs.length; i++) {
        segs[i].t0 *= scale;
        segs[i].t1 *= scale;
      }
    }

    return segs;
  }

  function generateBalancedTree() {
    // Reject rare duds that stay too short, too narrow, or too sparse
    for (let attempt = 0; attempt < 8; attempt++) {
      const segs = buildTree();
      let minX = W;
      let maxX = 0;
      let minY = H;
      for (let i = 0; i < segs.length; i++) {
        if (segs[i].x2 < minX) minX = segs[i].x2;
        if (segs[i].x2 > maxX) maxX = segs[i].x2;
        if (segs[i].y2 < minY) minY = segs[i].y2;
      }
      if (segs.length >= 420 && minY <= 78 && maxX - minX >= 200) return segs;
    }
    return buildTree();
  }

  function setupCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
  }

  function renderFrame(segs, nowSec) {
    ctx.clearRect(0, 0, W, H);

    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      if (nowSec < s.t0) continue;

      const u = s.t1 > s.t0 ? clamp((nowSec - s.t0) / (s.t1 - s.t0), 0, 1) : 1;
      const ex = s.x1 + (s.x2 - s.x1) * u;
      const ey = s.y1 + (s.y2 - s.y1) * u;

      // Subtle living spark while shooting, settling into crisp darkgreen (#006400)
      const age = nowSec - s.t1;
      const heat = age < 0 ? 1 : clamp(1 - age / FLASH_TAIL, 0, 1);
      const r = Math.round(52 * heat);
      const g = Math.round(100 + 58 * heat);
      const b = Math.round(44 * heat);
      const baseAlpha = clamp(0.96 - s.gen * 0.055, 0.54, 0.96);
      const alpha = Math.min(1, baseAlpha + heat * 0.14);

      ctx.strokeStyle = `rgba(${r},${g},${b},${alpha.toFixed(2)})`;
      ctx.lineWidth = s.w;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      // Tiny crisp growing tip highlight while actively extending
      if (u < 1) {
        ctx.fillStyle = "rgba(72,168,76,0.9)";
        ctx.beginPath();
        ctx.arc(ex, ey, Math.max(0.9, s.w * 0.55), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  setupCanvas();
  rng = SEED != null ? mulberry32(SEED) : Math.random;
  const segs = generateBalancedTree();

  if (reducedMotion.matches) {
    renderFrame(segs, DURATION + FLASH_TAIL + 1);
    return;
  }

  const tStart = performance.now();
  const total = DURATION + FLASH_TAIL + 0.05;

  function tick(now) {
    const elapsed = (now - tStart) / 1000;
    renderFrame(segs, elapsed);
    if (elapsed < total) {
      requestAnimationFrame(tick);
    }
  }

  requestAnimationFrame(tick);
})();
