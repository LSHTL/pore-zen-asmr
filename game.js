/**
 * Pore Zen — Main Interactive SPA & Extraction Game Controller
 */
(() => {
  const canvas = document.getElementById('skinCanvas');
  const ctx = canvas.getContext('2d');
  const viewport = document.getElementById('viewport');

  // UI elements
  const welcomeScrim = document.getElementById('welcomeScrim');
  const startBtn = document.getElementById('startBtn');
  const casePills = Array.from(document.querySelectorAll('.case-pill'));
  const stepDots = Array.from(document.querySelectorAll('.step-dot'));
  const ambienceBtn = document.getElementById('ambienceBtn');
  const ambienceLabel = document.getElementById('ambienceLabel');
  const soundDot = document.getElementById('soundDot');
  const resetBtn = document.getElementById('resetBtn');
  const layoutModeBtn = document.getElementById('layoutModeBtn');
  const layoutModeLabel = document.getElementById('layoutModeLabel');

  const whisperPill = document.getElementById('whisperPill');
  const whisperText = document.getElementById('whisperText');
  const zoomControls = document.getElementById('zoomControls');
  const zoomInBtn = document.getElementById('zoomInBtn');
  const zoomOutBtn = document.getElementById('zoomOutBtn');
  const zoomResetBtn = document.getElementById('zoomResetBtn');
  const extractCounter = document.getElementById('extractCounter');
  const counterText = document.getElementById('counterText');

  const phasePanel = document.getElementById('phasePanel');
  const phaseTitle = document.getElementById('phaseTitle');
  const phasePct = document.getElementById('phasePct');
  const phaseBarFill = document.getElementById('phaseBarFill');
  const phaseHint = document.getElementById('phaseHint');
  const nextStepBtn = document.getElementById('nextStepBtn');

  const toolsPanel = document.getElementById('toolsPanel');
  const toolBtns = Array.from(document.querySelectorAll('.tool-btn'));
  const toolTip = document.getElementById('toolTip');
  const finishExtractBtn = document.getElementById('finishExtractBtn');

  const revealOverlay = document.getElementById('revealOverlay');
  const revealLine = document.getElementById('revealLine');
  const revealPanel = document.getElementById('revealPanel');
  const replayCaseBtn = document.getElementById('replayCaseBtn');
  const switchCaseBtn = document.getElementById('switchCaseBtn');

  const audio = new ASMRAudioEngine();
  const renderer = new SkinRenderer();

  // State
  let currentCaseId = 'face';
  let currentStep = 0; // 0: Cleanse, 1: Steam, 2: Extract, 3: Soothe, 4: Reveal
  let activeTool = 'extractor'; // extractor | tweezers | swabs | gauze
  let blemishes = [];
  let debris = [];
  let foamParticles = [];
  let steamParticles = [];
  let sparkleParticles = [];
  let popBurstParticles = [];

  // Coverage grid for Cleanse / Steam / Soothe (10 x 14 in active skin region)
  const GRID_COLS = 10;
  const GRID_ROWS = 14;
  let coverageGrid = new Float32Array(GRID_COLS * GRID_ROWS);
  let phaseProgress = 0;
  let stepCompletedFlags = [false, false, false, false, false];
  let revealSplit = 0.5;
  let draggingReveal = false;

  // Camera state (in world coordinates)
  const cam = {
    x: WORLD_W / 2,
    y: WORLD_H / 2,
    zoom: 1.0,
    targetX: WORLD_W / 2,
    targetY: WORLD_H / 2,
    targetZoom: 1.0
  };

  // Viewport sizing
  let viewW = 400;
  let viewH = 800;
  let dpr = 1;
  let baseScale = 1;

  // Pointer & Multi-touch state
  const activePointers = new Map();
  let pinchStartDist = 0;
  let pinchStartZoom = 1;

  const pointer = {
    visible: false,
    down: false,
    screenX: 0,
    screenY: 0,
    worldX: WORLD_W / 2,
    worldY: WORLD_H / 2,
    lastWorldX: WORLD_W / 2,
    lastWorldY: WORLD_H / 2,
    pointerType: 'mouse',
    panning: false,
    panStartScreenX: 0,
    panStartScreenY: 0,
    panStartCamX: WORLD_W / 2,
    panStartCamY: WORLD_H / 2
  };

  // Active extraction interaction targets
  let activeTarget = null;      // currently pressed whitehead/comedone or clamped blackhead/ingrown
  let clampStartWorldX = 0;
  let clampStartWorldY = 0;
  let clampAmount = 0;          // 0 -> 1 visual animation for tweezers tips
  let squeezeAmount = 0;        // 0 -> 1 visual animation for swabs pinch
  let whisperTimer = null;
  let spacePanHeld = false;

  function resize() {
    const rect = viewport.getBoundingClientRect();
    viewW = Math.max(1, rect.width);
    viewH = Math.max(1, rect.height);
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);
    baseScale = Math.max(viewW / WORLD_W, viewH / WORLD_H);

    // Keep camera bounds cleanly clamped after layout switch
    const c = clampCamera(cam.targetX, cam.targetY, cam.targetZoom);
    cam.targetX = c.x;
    cam.targetY = c.y;
  }

  function clampCamera(tx, ty, tz) {
    const z = Math.max(1.0, Math.min(2.3, tz));
    const effScale = baseScale * z;
    const halfVisW = (viewW / 2) / effScale;
    const halfVisH = (viewH / 2) / effScale;

    const minX = Math.min(WORLD_W / 2, halfVisW);
    const maxX = Math.max(WORLD_W / 2, WORLD_W - halfVisW);
    const minY = Math.min(WORLD_H / 2, halfVisH);
    const maxY = Math.max(WORLD_H / 2, WORLD_H - halfVisH);

    return {
      x: Math.max(minX, Math.min(maxX, tx)),
      y: Math.max(minY, Math.min(maxY, ty)),
      zoom: z
    };
  }

  function screenToWorld(sx, sy, applyTouchOffset = false) {
    const effScale = baseScale * cam.zoom;
    const offsetY = (applyTouchOffset && pointer.pointerType === 'touch' && currentStep === 2) ? -32 : 0;
    const wx = cam.x + (sx - viewW / 2) / effScale;
    const wy = cam.y + (sy + offsetY - viewH / 2) / effScale;
    return { x: wx, y: wy };
  }

  function showWhisper(msg, duration = 3600) {
    whisperText.textContent = msg;
    whisperPill.classList.remove('faded');
    if (whisperTimer) clearTimeout(whisperTimer);
    if (duration > 0) {
      whisperTimer = setTimeout(() => {
        whisperPill.classList.add('faded');
      }, duration);
    }
  }

  function suggestTool(toolKey, reason) {
    const btn = toolBtns.find((b) => b.dataset.tool === toolKey);
    if (btn) {
      btn.classList.remove('suggested');
      void btn.offsetWidth;
      btn.classList.add('suggested');
    }
    showWhisper(reason, 3200);
  }

  function loadCase(caseId) {
    currentCaseId = caseId;
    const caseDef = CASES[caseId];

    blemishes = caseDef.blemishes.map((cfg) => createBlemish(cfg));
    debris = [];
    foamParticles = [];
    steamParticles = [];
    sparkleParticles = [];
    popBurstParticles = [];
    activeTarget = null;
    stepCompletedFlags = [false, false, false, false, false];
    revealSplit = 0.5;
    updateRevealDivider(0.5);

    renderer.prepareCase(caseDef, blemishes);

    casePills.forEach((pill) => {
      const active = pill.dataset.case === caseId;
      pill.classList.toggle('active', active);
      pill.setAttribute('aria-selected', String(active));
    });

    setStep(0, true);
  }

  function setStep(stepIndex, silent = false) {
    currentStep = stepIndex;
    activeTarget = null;
    audio.setSteamActive(false);
    coverageGrid.fill(0);
    phaseProgress = 0;

    if (!silent) {
      audio.playStepChime();
    }

    // Update top step strip
    stepDots.forEach((dot, idx) => {
      dot.classList.toggle('active', idx === stepIndex);
      dot.classList.toggle('done', idx < stepIndex || stepCompletedFlags[idx]);
    });

    // Clear residual foam when leaving cleanse
    if (stepIndex !== 0) {
      foamParticles = [];
    }
    if (stepIndex !== 1) {
      steamParticles = [];
    }

    // If user jumps ahead directly to Extract via top bar, ensure skin is softly prepped
    if (stepIndex >= 2) {
      renderer.oilCtx.clearRect(0, 0, WORLD_W, WORLD_H);
      blemishes.forEach((b) => {
        b.softness = Math.max(b.softness, 0.85);
      });
    }
    if (stepIndex === 4) {
      // Ensure calm glass-skin finish if jumped straight to reveal
      blemishes.forEach((b) => {
        if (b.extracted) b.calmAmount = Math.max(b.calmAmount, 0.9);
      });
    }

    // Smart Macro Camera Transition!
    const caseDef = CASES[currentCaseId];
    if (stepIndex === 2) {
      const c = clampCamera(caseDef.macroFocus.x, caseDef.macroFocus.y, caseDef.macroFocus.zoom);
      cam.targetX = c.x;
      cam.targetY = c.y;
      cam.targetZoom = c.zoom;
    } else {
      cam.targetX = WORLD_W / 2;
      cam.targetY = WORLD_H / 2;
      cam.targetZoom = 1.0;
    }

    // Toggle UI Panels
    const isPhaseStep = stepIndex === 0 || stepIndex === 1 || stepIndex === 3;
    phasePanel.classList.toggle('hidden', !isPhaseStep);
    toolsPanel.classList.toggle('hidden', stepIndex !== 2);
    revealPanel.classList.toggle('hidden', stepIndex !== 4);
    revealOverlay.classList.toggle('hidden', stepIndex !== 4);
    zoomControls.classList.toggle('hidden', stepIndex !== 2);
    extractCounter.classList.toggle('hidden', stepIndex !== 2);
    viewport.classList.toggle('default-cursor', stepIndex === 4);

    nextStepBtn.classList.add('hidden');
    phaseBarFill.style.width = '0%';
    phasePct.textContent = '0%';

    if (stepIndex === 0) {
      phaseTitle.textContent = '步驟一 · 胺基酸潔面泡沫';
      phaseHint.textContent = '按住並於皮膚打圈輕揉，溶解表層油光';
      showWhisper('先以綿密泡沫溫柔潔面，洗去多餘皮脂');
    } else if (stepIndex === 1) {
      phaseTitle.textContent = '步驟二 · 溫熱納米蒸氣';
      phaseHint.textContent = '按住緩慢滑動，用暖霧軟化角質與毛孔';
      showWhisper('溫熱蒸氣正柔和打開毛孔，令稍後清瘡更順滑');
    } else if (stepIndex === 2) {
      // Auto-select most iconic starting tool for each case
      setTool(currentCaseId === 'ear' ? 'tweezers' : 'extractor');
      updateExtractCounter();
      showWhisper(
        currentCaseId === 'ear'
          ? '鏡頭已切換至微距 · 試用「黑頭夾」按住耳背巨型黑頭慢慢拉出'
          : '鏡頭已推進微距 · 暗瘡針清白頭閉口，黑頭夾拉出深層黑頭',
        4600
      );
    } else if (stepIndex === 3) {
      phaseTitle.textContent = '步驟四 · 冰涼積雪草鎮靜精華';
      phaseHint.textContent = '輕柔塗抹全區，退紅收細毛孔並鎖水修護';
      showWhisper('清瘡完成，塗上冰涼鎮靜精華令毛孔重歸細緻');
    } else if (stepIndex === 4) {
      stepCompletedFlags[4] = true;
      showWhisper('左右拖動中線，欣賞療程前後嘅清透變化', 4200);
    }
  }

  function setTool(toolKey) {
    activeTool = toolKey;
    toolBtns.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tool === toolKey);
      btn.classList.remove('suggested');
    });
    toolTip.textContent = TOOL_META[toolKey].tip;
  }

  function updateExtractCounter() {
    const doneCount = blemishes.filter((b) => b.extracted).length;
    const total = blemishes.length;
    counterText.textContent = `已清 ${doneCount} / ${total}`;

    const hasDebris = debris.some((d) => d.alpha > 0.15);
    if (doneCount === total) {
      stepCompletedFlags[2] = true;
      finishExtractBtn.classList.remove('hidden');
      if (hasDebris && activeTool !== 'gauze') {
        suggestTool('gauze', '所有毛孔已排清！可用「無菌紗布」輕拭表面，或直接去鎮靜修護');
      } else if (!hasDebris) {
        showWhisper('全部清理並拭淨完成！點選「去鎮靜修護」為肌膚退紅補水', 4200);
      }
    } else {
      finishExtractBtn.classList.add('hidden');
    }
  }

  function markCoverage(wx, wy, brushRadius, increment) {
    // Active skin interaction region: x in [70..470], y in [220..760]
    const minX = 70, maxX = 470, minY = 220, maxY = 760;
    const cellW = (maxX - minX) / GRID_COLS;
    const cellH = (maxY - minY) / GRID_ROWS;

    let sum = 0;
    for (let r = 0; r < GRID_ROWS; r++) {
      const cy = minY + (r + 0.5) * cellH;
      for (let c = 0; c < GRID_COLS; c++) {
        const cx = minX + (c + 0.5) * cellW;
        const idx = r * GRID_COLS + c;
        const dist = Math.hypot(wx - cx, wy - cy);
        if (dist < brushRadius) {
          const falloff = 1 - dist / brushRadius;
          coverageGrid[idx] = Math.min(1, coverageGrid[idx] + increment * (0.45 + falloff * 0.55));
        }
        sum += coverageGrid[idx];
      }
    }
    const rawPct = sum / (GRID_COLS * GRID_ROWS);
    // Reach 100% smoothly around ~72% grid saturation so player never hunts tiny missed corners
    phaseProgress = Math.min(1, rawPct / 0.72);
    const pctInt = Math.round(phaseProgress * 100);
    phaseBarFill.style.width = `${pctInt}%`;
    phasePct.textContent = `${pctInt}%`;

    if (phaseProgress >= 1 && !stepCompletedFlags[currentStep]) {
      stepCompletedFlags[currentStep] = true;
      nextStepBtn.classList.remove('hidden');
      audio.playStepChime();
      if (currentStep === 0) {
        renderer.oilCtx.clearRect(0, 0, WORLD_W, WORLD_H);
        showWhisper('潔面完成，肌膚乾淨清爽！可進入「溫熱蒸氣」', 3800);
      } else if (currentStep === 1) {
        blemishes.forEach((b) => { b.softness = 1; });
        showWhisper('毛孔已充分溫熱軟化！準備進入微距清瘡', 3800);
      } else if (currentStep === 3) {
        blemishes.forEach((b) => { b.calmAmount = 1; });
        showWhisper('精華已完全吸收，去睇 Before / After 對比吧！', 3800);
      }
    }
  }

  function findNearestBlemish(wx, wy, maxDist = 34) {
    let best = null;
    let bestDist = maxDist;
    for (const b of blemishes) {
      if (b.extracted) continue;
      const d = Math.hypot(wx - b.x, wy - b.y);
      const reach = Math.max(maxDist, b.radius * 2.1);
      if (d < reach && d < bestDist + 14) {
        if (!best || d < bestDist) {
          best = b;
          bestDist = d;
        }
      }
    }
    return best;
  }

  function spawnPopDebris(b) {
    const dirAng = b.angle + (Math.random() - 0.5) * 0.7;
    if (b.type === 'whitehead') {
      // Build a curled organic creamy sebum ribbon
      const segs = 11;
      const pts = [];
      let px = b.x;
      let py = b.y;
      let ang = dirAng;
      const curlDir = Math.random() > 0.5 ? 1 : -1;
      const stepLen = 3.2 + (b.radius / 16) * 1.4;
      for (let i = 0; i < segs; i++) {
        pts.push({ x: px, y: py });
        ang += curlDir * (0.24 + i * 0.035);
        px += Math.cos(ang) * stepLen;
        py += Math.sin(ang) * stepLen;
      }
      debris.push({
        kind: 'ribbon',
        x: pts[Math.floor(segs / 2)].x,
        y: pts[Math.floor(segs / 2)].y,
        points: pts,
        thickness: Math.max(4.5, b.radius * 0.36),
        alpha: 1,
        grow: 0
      });

      // Tiny moist micro-droplet burst
      for (let i = 0; i < 8; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 25 + Math.random() * 55;
        popBurstParticles.push({
          x: b.x,
          y: b.y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          r: 1.5 + Math.random() * 2.4,
          life: 1,
          color: '#fff8df'
        });
      }
    } else if (b.type === 'comedone') {
      debris.push({
        kind: 'seed',
        x: b.x + Math.cos(dirAng) * 16,
        y: b.y + Math.sin(dirAng) * 16,
        size: b.radius * 0.48,
        angle: dirAng,
        alpha: 1
      });
    } else if (b.type === 'blackhead' || b.type === 'giant_blackhead') {
      const isGiant = b.type === 'giant_blackhead';
      const dirX = b.pullVecX || Math.cos(b.angle);
      const dirY = b.pullVecY || Math.sin(b.angle);
      const ang = Math.atan2(dirY, dirX);
      debris.push({
        kind: 'plug',
        x: b.x + dirX * (b.plugLength * 0.58),
        y: b.y + dirY * (b.plugLength * 0.58),
        length: b.plugLength * 0.92,
        width: b.radius * (isGiant ? 0.92 : 0.78),
        angle: ang,
        alpha: 1
      });
    } else if (b.type === 'ingrown') {
      const dirX = b.pullVecX || Math.cos(b.angle);
      const dirY = b.pullVecY || Math.sin(b.angle);
      debris.push({
        kind: 'hair',
        x: b.x + dirX * 36,
        y: b.y + dirY * 36,
        length: b.plugLength * 0.88,
        angle: Math.atan2(dirY, dirX),
        alpha: 1
      });
    }
  }

  function completeBlemishExtraction(b) {
    b.extracted = true;
    b.poreOpenness = b.type === 'giant_blackhead' ? 1.35 : 1.0;
    b.pressure = 0;
    b.pullProgress = 0;
    b.indentX = 0;
    b.indentY = 0;
    spawnPopDebris(b);
    audio.playPop(b.type === 'giant_blackhead' ? 1.42 : b.radius / 14);
    activeTarget = null;
    updateExtractCounter();

    if (b.type === 'giant_blackhead') {
      showWhisper('巨型黑頭已完整連根拔出！留下超乾淨毛孔', 3600);
    }
  }

  function wipeDebrisAt(wx, wy, radius) {
    let wipedAny = false;
    for (const d of debris) {
      if (d.alpha <= 0.05) continue;
      const dist = Math.hypot(wx - d.x, wy - d.y);
      if (dist < radius) {
        d.alpha = Math.max(0, d.alpha - 0.24);
        wipedAny = true;
      }
    }
    if (wipedAny) {
      audio.playWipeTick();
      debris = debris.filter((d) => d.alpha > 0.05);
      updateExtractCounter();
    }
  }

  function handlePointerDown(e) {
    audio.init();
    if (currentStep === 4) return; // Handled by reveal overlay

    const rect = viewport.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    activePointers.set(e.pointerId, { x: sx, y: sy });

    // Pinch-to-zoom if 2 touches active
    if (activePointers.size === 2) {
      const pts = Array.from(activePointers.values());
      pinchStartDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchStartZoom = cam.targetZoom;
      activeTarget = null;
      pointer.down = false;
      return;
    }

    pointer.visible = true;
    pointer.down = true;
    pointer.pointerType = e.pointerType || 'mouse';
    pointer.screenX = sx;
    pointer.screenY = sy;

    const w = screenToWorld(sx, sy, true);
    pointer.worldX = w.x;
    pointer.worldY = w.y;
    pointer.lastWorldX = w.x;
    pointer.lastWorldY = w.y;
    pointer.panning = false;

    // Desktop right-click or Spacebar+drag pans camera effortlessly anytime
    if (e.button === 2 || spacePanHeld) {
      pointer.panning = true;
      pointer.panStartScreenX = sx;
      pointer.panStartScreenY = sy;
      pointer.panStartCamX = cam.targetX;
      pointer.panStartCamY = cam.targetY;
      return;
    }

    if (currentStep === 1) {
      audio.setSteamActive(true);
    }

    if (currentStep === 2) {
      const target = findNearestBlemish(w.x, w.y, 34);

      if (activeTool === 'gauze') {
        wipeDebrisAt(w.x, w.y, 44);
        audio.playWipeTick();
        return;
      }

      if (target) {
        // Check gentle tool compatibility (Pure Zen: never punish, softly guide!)
        if (activeTool === 'extractor') {
          if (target.type === 'whitehead') {
            activeTarget = target;
          } else if (target.type === 'comedone') {
            if (target.stage === 'closed') {
              target.stage = 'opened';
              audio.playMicroOpen();
              showWhisper('微孔已輕輕挑開，再按住推出珍珠狀油脂粒', 2600);
              activeTarget = target;
            } else {
              activeTarget = target;
            }
          } else if (target.type === 'blackhead' || target.type === 'giant_blackhead') {
            target.hintPulse = 1;
            suggestTool('tweezers', '深層黑頭適合用「黑頭夾」夾住頂部慢慢往外拉出');
          } else if (target.type === 'ingrown') {
            target.hintPulse = 1;
            suggestTool('tweezers', '倒生毛髮需要用「黑頭夾」先輕撥挑出再拔除');
          }
        } else if (activeTool === 'tweezers') {
          if (target.type === 'blackhead' || target.type === 'giant_blackhead') {
            activeTarget = target;
            clampStartWorldX = w.x;
            clampStartWorldY = w.y;
            audio.playTweezerClamp();
          } else if (target.type === 'ingrown') {
            activeTarget = target;
            clampStartWorldX = w.x;
            clampStartWorldY = w.y;
            audio.playTweezerClamp();
          } else {
            target.hintPulse = 1;
            suggestTool('extractor', '飽滿白頭或閉口適合用「暗瘡針」或「棉花棒」按壓擠出');
          }
        } else if (activeTool === 'swabs') {
          if (target.type === 'whitehead' || (target.type === 'comedone' && target.stage === 'opened')) {
            activeTarget = target;
          } else if (target.type === 'comedone' && target.stage === 'closed') {
            target.hintPulse = 1;
            suggestTool('extractor', '閉口暗粒需先用「暗瘡針」輕點挑開表皮');
          } else {
            target.hintPulse = 1;
            suggestTool('tweezers', '黑頭同倒生毛髮用「黑頭夾」拔出最順滑乾淨');
          }
        }
      } else if (cam.zoom > 1.04) {
        // Dragging on empty skin while zoomed in smoothly pans camera!
        pointer.panning = true;
        pointer.panStartScreenX = sx;
        pointer.panStartScreenY = sy;
        pointer.panStartCamX = cam.targetX;
        pointer.panStartCamY = cam.targetY;
      }
    }
  }

  function handlePointerMove(e) {
    if (currentStep === 4) return;
    const rect = viewport.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    if (activePointers.has(e.pointerId)) {
      activePointers.set(e.pointerId, { x: sx, y: sy });
    }

    // Pinch zoom
    if (activePointers.size === 2 && pinchStartDist > 10) {
      const pts = Array.from(activePointers.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const newZoom = pinchStartZoom * (dist / pinchStartDist);
      const clamped = clampCamera(cam.targetX, cam.targetY, newZoom);
      cam.targetX = clamped.x;
      cam.targetY = clamped.y;
      cam.targetZoom = clamped.zoom;
      updateZoomReadout();
      return;
    }

    pointer.visible = true;
    pointer.pointerType = e.pointerType || 'mouse';
    pointer.screenX = sx;
    pointer.screenY = sy;

    const w = screenToWorld(sx, sy, true);
    const dx = w.x - pointer.worldX;
    const dy = w.y - pointer.worldY;
    const moveDist = Math.hypot(dx, dy);

    pointer.lastWorldX = pointer.worldX;
    pointer.lastWorldY = pointer.worldY;
    pointer.worldX = w.x;
    pointer.worldY = w.y;

    if (!pointer.down) return;

    // Camera panning on empty space during macro extract
    if (pointer.panning) {
      const effScale = baseScale * cam.zoom;
      const panDx = (sx - pointer.panStartScreenX) / effScale;
      const panDy = (sy - pointer.panStartScreenY) / effScale;
      const c = clampCamera(pointer.panStartCamX - panDx, pointer.panStartCamY - panDy, cam.targetZoom);
      cam.targetX = c.x;
      cam.targetY = c.y;
      return;
    }

    if (currentStep === 0 && moveDist > 1.5) {
      // Foam Cleanse
      renderer.eraseOilAt(w.x, w.y, 46);
      markCoverage(w.x, w.y, 68, Math.min(0.45, moveDist * 0.018));
      audio.playFoamTick(Math.min(2.5, moveDist * 0.1));

      const count = Math.min(4, Math.ceil(moveDist / 6));
      for (let i = 0; i < count; i++) {
        foamParticles.push({
          x: w.x + (Math.random() - 0.5) * 38,
          y: w.y + (Math.random() - 0.5) * 38,
          r: 4 + Math.random() * 11,
          life: 1.0,
          decay: 0.008 + Math.random() * 0.009
        });
      }
      if (foamParticles.length > 260) {
        foamParticles.splice(0, foamParticles.length - 260);
      }
    } else if (currentStep === 1) {
      // Warm Steam handled continuously in update loop too, boost coverage on movement
      markCoverage(w.x, w.y, 82, 0.03 + moveDist * 0.004);
      blemishes.forEach((b) => {
        if (Math.hypot(w.x - b.x, w.y - b.y) < 110) {
          b.softness = Math.min(1, b.softness + 0.025);
        }
      });
    } else if (currentStep === 2) {
      if (activeTool === 'gauze') {
        wipeDebrisAt(w.x, w.y, 46);
        if (moveDist > 5) audio.playWipeTick();
      } else if (activeTool === 'swabs' && !activeTarget) {
        wipeDebrisAt(w.x, w.y, 26);
      } else if (activeTarget && activeTool === 'tweezers') {
        const b = activeTarget;
        const pullDx = w.x - b.x;
        const pullDy = w.y - b.y;
        const pullDist = Math.hypot(pullDx, pullDy);

        if (b.type === 'ingrown' && b.stage === 'trapped') {
          const flickDist = Math.hypot(w.x - clampStartWorldX, w.y - clampStartWorldY);
          if (flickDist > 16) {
            b.stage = 'freed';
            b.pullVecX = pullDist > 1 ? pullDx / pullDist : Math.cos(b.angle);
            b.pullVecY = pullDist > 1 ? pullDy / pullDist : Math.sin(b.angle);
            clampStartWorldX = w.x;
            clampStartWorldY = w.y;
            audio.playHairFree();
            showWhisper('捲曲毛環已挑出！繼續順勢慢慢往外拉直拔除', 2600);
          }
        } else if (
          b.type === 'blackhead' ||
          b.type === 'giant_blackhead' ||
          (b.type === 'ingrown' && b.stage === 'freed')
        ) {
          if (pullDist > 2) {
            b.pullVecX = pullDx / pullDist;
            b.pullVecY = pullDy / pullDist;
          }
          const requiredPull = b.plugLength * 1.15;
          const nextProg = Math.min(1.05, pullDist / requiredPull);
          if (nextProg > b.pullProgress + 0.015) {
            audio.playPullTick(nextProg, b.type === 'giant_blackhead');
          }
          b.pullProgress = Math.max(b.pullProgress, Math.min(1, nextProg));

          if (b.pullProgress >= 0.98) {
            completeBlemishExtraction(b);
          }
        }
      }
    } else if (currentStep === 3 && moveDist > 1.5) {
      // Soothing Hydrogel & Serum
      renderer.paintSerumAt(w.x, w.y, 52);
      markCoverage(w.x, w.y, 76, Math.min(0.45, moveDist * 0.016));
      audio.playSerumTick();

      blemishes.forEach((b) => {
        if (Math.hypot(w.x - b.x, w.y - b.y) < 95) {
          b.calmAmount = Math.min(1, b.calmAmount + 0.065);
        }
      });

      if (Math.random() < 0.65) {
        sparkleParticles.push({
          x: w.x + (Math.random() - 0.5) * 34,
          y: w.y + (Math.random() - 0.5) * 34,
          r: 1.5 + Math.random() * 2.5,
          life: 1.0
        });
      }
    }
  }

  function handlePointerUp(e) {
    activePointers.delete(e.pointerId);
    if (activePointers.size < 2) {
      pinchStartDist = 0;
    }
    if (activePointers.size === 0) {
      pointer.down = false;
      pointer.panning = false;
      activeTarget = null;
      audio.setSteamActive(false);
    }
  }

  function updateZoomReadout() {
    zoomResetBtn.textContent = `${cam.targetZoom.toFixed(1)}×`;
  }

  function adjustZoom(delta) {
    const c = clampCamera(cam.targetX, cam.targetY, cam.targetZoom + delta);
    cam.targetX = c.x;
    cam.targetY = c.y;
    cam.targetZoom = c.zoom;
    updateZoomReadout();
  }

  function updateRevealDivider(ratio) {
    revealSplit = Math.max(0.06, Math.min(0.94, ratio));
    revealLine.style.left = `${revealSplit * 100}%`;
  }

  // Main animation & physics tick
  let lastTs = performance.now();
  function tick(ts) {
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    // 1. Smooth spring camera interpolation
    const lerp = 1 - Math.exp(-8.5 * dt);
    cam.x += (cam.targetX - cam.x) * lerp;
    cam.y += (cam.targetY - cam.y) * lerp;
    cam.zoom += (cam.targetZoom - cam.zoom) * lerp;

    // 2. Continuous hold interactions (Warm Steam & Whitehead Squeeze!)
    if (pointer.down && currentStep === 1) {
      markCoverage(pointer.worldX, pointer.worldY, 85, dt * 0.52);
      blemishes.forEach((b) => {
        if (Math.hypot(pointer.worldX - b.x, pointer.worldY - b.y) < 120) {
          b.softness = Math.min(1, b.softness + dt * 0.6);
        }
      });

      if (Math.random() < 0.72) {
        steamParticles.push({
          x: pointer.worldX + (Math.random() - 0.5) * 52,
          y: pointer.worldY + (Math.random() - 0.5) * 32,
          vx: (Math.random() - 0.5) * 14,
          vy: -24 - Math.random() * 34,
          r: 18 + Math.random() * 26,
          life: 1.0
        });
      }
    }

    if (pointer.down && currentStep === 2 && activeTarget) {
      const b = activeTarget;
      if (
        (activeTool === 'extractor' || activeTool === 'swabs') &&
        (b.type === 'whitehead' || (b.type === 'comedone' && b.stage === 'opened'))
      ) {
        const dist = Math.hypot(pointer.worldX - b.x, pointer.worldY - b.y);
        if (dist < b.radius * 2.8 + 18) {
          const softBonus = 0.85 + b.softness * 0.45;
          b.pressure = Math.min(1.02, b.pressure + dt * 1.15 * softBonus);
          b.indentX = (b.x - pointer.worldX) * 0.4;
          b.indentY = (b.y - pointer.worldY) * 0.4;
          audio.playTensionTick(b.pressure);

          if (b.pressure >= 1.0) {
            completeBlemishExtraction(b);
          }
        }
      }
    }

    // 3. Relax non-active blemishes smoothly
    for (const b of blemishes) {
      if (b !== activeTarget) {
        if (b.pressure > 0) b.pressure = Math.max(0, b.pressure - dt * 2.4);
        if (b.pullProgress > 0 && !b.extracted) b.pullProgress = Math.max(0, b.pullProgress - dt * 1.5);
        b.indentX *= 0.84;
        b.indentY *= 0.84;
      }
      if (b.hintPulse > 0) b.hintPulse = Math.max(0, b.hintPulse - dt * 1.4);
      if (b.extracted && b.poreOpenness > 0.4) {
        b.poreOpenness = Math.max(0.4, b.poreOpenness - dt * 0.08);
      }
    }

    // 4. Animate tool clamp / pinch states
    const targetClamp = (pointer.down && activeTool === 'tweezers' && activeTarget) ? 1 : (pointer.down && activeTool === 'tweezers' ? 0.55 : 0);
    clampAmount += (targetClamp - clampAmount) * (1 - Math.exp(-18 * dt));

    const targetSqueeze = (pointer.down && activeTool === 'swabs') ? (activeTarget ? Math.min(1, 0.35 + activeTarget.pressure * 0.65) : 0.65) : 0;
    squeezeAmount += (targetSqueeze - squeezeAmount) * (1 - Math.exp(-15 * dt));

    // 5. Update particles
    for (let i = foamParticles.length - 1; i >= 0; i--) {
      const p = foamParticles[i];
      p.life -= p.decay;
      if (p.life <= 0) foamParticles.splice(i, 1);
    }
    for (let i = steamParticles.length - 1; i >= 0; i--) {
      const p = steamParticles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += 16 * dt;
      p.life -= dt * 0.72;
      if (p.life <= 0) steamParticles.splice(i, 1);
    }
    for (let i = sparkleParticles.length - 1; i >= 0; i--) {
      const p = sparkleParticles[i];
      p.life -= dt * 0.9;
      if (p.life <= 0) sparkleParticles.splice(i, 1);
    }
    for (let i = popBurstParticles.length - 1; i >= 0; i--) {
      const p = popBurstParticles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.92;
      p.vy *= 0.92;
      p.life -= dt * 2.2;
      if (p.life <= 0) popBurstParticles.splice(i, 1);
    }

    // 6. Render frame!
    renderFrame(ts * 0.001);
    requestAnimationFrame(tick);
  }

  function applyWorldTransform(targetCtx) {
    const effScale = baseScale * cam.zoom;
    targetCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    targetCtx.translate(viewW / 2, viewH / 2);
    targetCtx.scale(effScale, effScale);
    targetCtx.translate(-cam.x, -cam.y);
  }

  function renderFrame(timeSec) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, viewW, viewH);

    // Draw Current ("After") Skin World
    ctx.save();
    applyWorldTransform(ctx);

    ctx.drawImage(renderer.baseCanvas, 0, 0);
    ctx.drawImage(renderer.oilCanvas, 0, 0);

    // Draw all blemishes
    for (const b of blemishes) {
      renderer.drawBlemish(ctx, b, timeSec);
    }

    // Draw extracted debris resting on skin
    for (const d of debris) {
      renderer.drawDebris(ctx, d);
    }

    // Draw soothing serum sheen overlay
    ctx.drawImage(renderer.serumCanvas, 0, 0);

    // Draw pop micro-droplets
    for (const p of popBurstParticles) {
      ctx.fillStyle = `rgba(255, 248, 224, ${p.life})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw foamy bubbles (Step 0)
    for (const p of foamParticles) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.82, p.life * 0.95);
      const g = ctx.createRadialGradient(p.x - p.r * 0.3, p.y - p.r * 0.3, p.r * 0.1, p.x, p.y, p.r);
      g.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      g.addColorStop(0.7, 'rgba(246, 248, 252, 0.58)');
      g.addColorStop(1, 'rgba(220, 232, 242, 0.18)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 0.7;
      ctx.stroke();
      ctx.restore();
    }

    // Draw rising warm volumetric steam wisps (Step 1)
    for (const p of steamParticles) {
      const g = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.r);
      g.addColorStop(0, `rgba(255, 246, 238, ${p.life * 0.24})`);
      g.addColorStop(1, 'rgba(255, 246, 238, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw cooling serum glints (Step 3)
    for (const p of sparkleParticles) {
      ctx.fillStyle = `rgba(232, 255, 252, ${p.life * 0.78})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw active SPA / extraction instrument right in world coordinates!
    if (currentStep !== 4 && pointer.visible) {
      renderer.drawTool(ctx, {
        x: pointer.worldX,
        y: pointer.worldY,
        step: currentStep,
        tool: activeTool,
        down: pointer.down,
        clampAmount,
        squeezeAmount
      });
    }

    ctx.restore();

    // Step 4: Clip left half to render exact "Before" Snapshot for Before/After comparison!
    if (currentStep === 4) {
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.beginPath();
      ctx.rect(0, 0, viewW * revealSplit, viewH);
      ctx.clip();
      applyWorldTransform(ctx);
      ctx.drawImage(renderer.beforeCanvas, 0, 0);
      ctx.restore();
    }
  }

  // Wire up DOM Event Listeners
  window.addEventListener('resize', resize);

  startBtn.addEventListener('click', () => {
    audio.init();
    audio.playStepChime();
    welcomeScrim.classList.add('hidden-fade');
    setTimeout(() => welcomeScrim.classList.add('hidden'), 460);
  });

  casePills.forEach((pill) => {
    pill.addEventListener('click', () => {
      audio.init();
      loadCase(pill.dataset.case);
    });
  });

  stepDots.forEach((dot) => {
    dot.addEventListener('click', () => {
      audio.init();
      setStep(Number(dot.dataset.step));
    });
  });

  toolBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.init();
      setTool(btn.dataset.tool);
    });
  });

  ambienceBtn.addEventListener('click', () => {
    audio.init();
    const mode = audio.cycleAmbience();
    ambienceLabel.textContent = mode === 'rain' ? '雨聲' : mode === 'spa' ? '水療' : '靜音';
    soundDot.classList.toggle('muted', mode === 'off');
  });

  resetBtn.addEventListener('click', () => {
    audio.init();
    loadCase(currentCaseId);
  });

  if (layoutModeBtn) {
    layoutModeBtn.addEventListener('click', () => {
      const isWide = document.body.classList.toggle('desktop-wide');
      layoutModeLabel.textContent = isWide ? '手機直屏' : '電腦大畫面';
      resize();
      showWhisper(isWide ? '已切換至電腦寬屏試玩模式（右鍵或按住 Space 可移動視角）' : '已切換回手機直屏預覽模式', 2600);
    });
  }

  // Desktop Keyboard Shortcuts (1-4 tools, +/-/0 zoom, Space pan, Tab switch case)
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && !e.repeat) {
      e.preventDefault();
      spacePanHeld = true;
      viewport.classList.add('pan-cursor');
      return;
    }
    if (e.key === '1' && currentStep === 2) setTool('extractor');
    else if (e.key === '2' && currentStep === 2) setTool('tweezers');
    else if (e.key === '3' && currentStep === 2) setTool('swabs');
    else if (e.key === '4' && currentStep === 2) setTool('gauze');
    else if ((e.key === '=' || e.key === '+') && currentStep === 2) adjustZoom(0.25);
    else if (e.key === '-' && currentStep === 2) adjustZoom(-0.25);
    else if (e.key === '0' && currentStep === 2) zoomResetBtn.click();
    else if (e.key === 'Tab') {
      e.preventDefault();
      audio.init();
      loadCase(currentCaseId === 'face' ? 'ear' : 'face');
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space') {
      spacePanHeld = false;
      viewport.classList.remove('pan-cursor');
    }
  });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  nextStepBtn.addEventListener('click', () => {
    audio.init();
    if (currentStep < 4) setStep(currentStep + 1);
  });

  finishExtractBtn.addEventListener('click', () => {
    audio.init();
    setStep(3);
  });

  replayCaseBtn.addEventListener('click', () => {
    audio.init();
    loadCase(currentCaseId);
  });

  switchCaseBtn.addEventListener('click', () => {
    audio.init();
    loadCase(currentCaseId === 'face' ? 'ear' : 'face');
  });

  zoomInBtn.addEventListener('click', () => adjustZoom(0.28));
  zoomOutBtn.addEventListener('click', () => adjustZoom(-0.28));
  zoomResetBtn.addEventListener('click', () => {
    const caseDef = CASES[currentCaseId];
    if (cam.targetZoom > 1.25) {
      cam.targetX = WORLD_W / 2;
      cam.targetY = WORLD_H / 2;
      cam.targetZoom = 1.0;
    } else {
      const c = clampCamera(caseDef.macroFocus.x, caseDef.macroFocus.y, caseDef.macroFocus.zoom);
      cam.targetX = c.x;
      cam.targetY = c.y;
      cam.targetZoom = c.zoom;
    }
    updateZoomReadout();
  });

  // Mouse wheel zoom in Extract step
  viewport.addEventListener('wheel', (e) => {
    if (currentStep !== 2) return;
    e.preventDefault();
    adjustZoom(e.deltaY < 0 ? 0.16 : -0.16);
  }, { passive: false });

  // Canvas pointer events
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    handlePointerDown(e);
  });
  canvas.addEventListener('pointermove', handlePointerMove);
  canvas.addEventListener('pointerup', handlePointerUp);
  canvas.addEventListener('pointercancel', handlePointerUp);
  canvas.addEventListener('pointerleave', () => {
    if (!pointer.down) pointer.visible = false;
  });

  // Before / After interactive slider pointer handling
  revealOverlay.addEventListener('pointerdown', (e) => {
    draggingReveal = true;
    revealOverlay.setPointerCapture(e.pointerId);
    const rect = viewport.getBoundingClientRect();
    updateRevealDivider((e.clientX - rect.left) / rect.width);
  });
  revealOverlay.addEventListener('pointermove', (e) => {
    if (!draggingReveal) return;
    const rect = viewport.getBoundingClientRect();
    updateRevealDivider((e.clientX - rect.left) / rect.width);
  });
  revealOverlay.addEventListener('pointerup', () => {
    draggingReveal = false;
  });

  // Initialize!
  resize();
  loadCase('face');
  updateZoomReadout();
  requestAnimationFrame(tick);
})();
