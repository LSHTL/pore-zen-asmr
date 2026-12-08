/**
 * Pore Zen — Semi-Realistic Procedural Skin, Blemish & SPA Tool Renderer
 */
class SkinRenderer {
  constructor() {
    this.baseCanvas = document.createElement('canvas');
    this.baseCanvas.width = WORLD_W;
    this.baseCanvas.height = WORLD_H;
    this.baseCtx = this.baseCanvas.getContext('2d');

    // Oil & surface dullness overlay (erased during Step 0 Cleanse)
    this.oilCanvas = document.createElement('canvas');
    this.oilCanvas.width = WORLD_W;
    this.oilCanvas.height = WORLD_H;
    this.oilCtx = this.oilCanvas.getContext('2d');

    // Soothing hydrogel / serum sheen overlay (painted during Step 3 Soothe)
    this.serumCanvas = document.createElement('canvas');
    this.serumCanvas.width = WORLD_W;
    this.serumCanvas.height = WORLD_H;
    this.serumCtx = this.serumCanvas.getContext('2d');

    // Snapshot for Step 4 Before / After comparison
    this.beforeCanvas = document.createElement('canvas');
    this.beforeCanvas.width = WORLD_W;
    this.beforeCanvas.height = WORLD_H;
    this.beforeCtx = this.beforeCanvas.getContext('2d');
  }

  _seededRand(seed) {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  prepareCase(caseDef, blemishes) {
    this._renderBaseSkin(caseDef);
    this._renderOilLayer(caseDef);
    this.serumCtx.clearRect(0, 0, WORLD_W, WORLD_H);

    // Capture exact "Before" state (base skin + oil sheen + all unextracted blemishes)
    const bctx = this.beforeCtx;
    bctx.clearRect(0, 0, WORLD_W, WORLD_H);
    bctx.drawImage(this.baseCanvas, 0, 0);
    bctx.drawImage(this.oilCanvas, 0, 0);
    for (const b of blemishes) {
      this.drawBlemish(bctx, b, 0);
    }
  }

  _renderBaseSkin(caseDef) {
    const ctx = this.baseCtx;
    const p = caseDef.skinPalette;
    const rand = this._seededRand(caseDef.id === 'face' ? 104729 : 339817);

    // 1. Warm base skin gradient
    const bg = ctx.createLinearGradient(0, 0, WORLD_W, WORLD_H);
    bg.addColorStop(0, p.baseLight);
    bg.addColorStop(0.48, p.baseMid);
    bg.addColorStop(1, p.baseWarm);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // 2. Organic subsurface skin mottling (subtle melanin + rosy hemoglobin variations)
    for (let i = 0; i < 65; i++) {
      const x = rand() * WORLD_W;
      const y = rand() * WORLD_H;
      const r = 45 + rand() * 115;
      const warm = rand() > 0.45;
      const g = ctx.createRadialGradient(x, y, 2, x, y, r);
      if (warm) {
        g.addColorStop(0, `rgba(196, 126, 104, ${0.03 + rand() * 0.045})`);
      } else {
        g.addColorStop(0, `rgba(248, 218, 192, ${0.03 + rand() * 0.045})`);
      }
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Anatomical Contour Shading
    if (caseDef.id === 'face') {
      this._drawFaceAnatomy(ctx, p);
    } else {
      this._drawEarAnatomy(ctx, p);
    }

    // 4. Micro-skin cellular crease lattice (皮紋網格) for believable macro zoom
    ctx.save();
    ctx.strokeStyle = 'rgba(138, 86, 62, 0.062)';
    ctx.lineWidth = 0.7;
    const spacing = 19;
    for (let y = -WORLD_W; y < WORLD_H + WORLD_W; y += spacing) {
      ctx.beginPath();
      for (let x = 0; x <= WORLD_W; x += 28) {
        const wob = Math.sin(x * 0.045 + y * 0.03) * 3.5;
        if (x === 0) ctx.moveTo(x, y + x * 0.36 + wob);
        else ctx.lineTo(x, y + x * 0.36 + wob);
      }
      ctx.stroke();

      ctx.beginPath();
      for (let x = 0; x <= WORLD_W; x += 28) {
        const wob = Math.cos(x * 0.04 - y * 0.035) * 3.5;
        if (x === 0) ctx.moveTo(x, y - x * 0.32 + wob);
        else ctx.lineTo(x, y - x * 0.32 + wob);
      }
      ctx.stroke();
    }
    ctx.restore();

    // 5. Hundreds of natural ambient micro-pores (concentrated organically on nose/crease)
    for (let i = 0; i < 460; i++) {
      const px = rand() * WORLD_W;
      const py = rand() * WORLD_H;

      // Concentrate slightly around T-zone / ear crease
      const distCenter = Math.hypot((px - 260) * 1.1, (py - 480) * 0.65);
      const densityBoost = distCenter < 190 ? 1.25 : 0.7;
      const pr = (0.75 + rand() * 1.35) * densityBoost;

      ctx.fillStyle = `rgba(116, 68, 46, ${0.11 + rand() * 0.14})`;
      ctx.beginPath();
      ctx.ellipse(px, py, pr, pr * (0.75 + rand() * 0.35), rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();

      // Tiny specular lip on lower-right edge of pore
      ctx.fillStyle = `rgba(255, 232, 212, ${0.08 + rand() * 0.09})`;
      ctx.beginPath();
      ctx.arc(px + pr * 0.45, py + pr * 0.45, pr * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }

    // 6. Delicate barely-visible vellus hairs (細毛) for macro realism
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < 95; i++) {
      const hx = rand() * WORLD_W;
      const hy = rand() * WORLD_H;
      const len = 5 + rand() * 8;
      const ang = 0.7 + rand() * 0.65;
      ctx.strokeStyle = `rgba(128, 92, 72, ${0.08 + rand() * 0.09})`;
      ctx.lineWidth = 0.55;
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.quadraticCurveTo(
        hx + Math.cos(ang - 0.25) * len * 0.55,
        hy + Math.sin(ang - 0.25) * len * 0.55,
        hx + Math.cos(ang) * len,
        hy + Math.sin(ang) * len
      );
      ctx.stroke();
    }
    ctx.restore();

    // 7. Gentle vignette framing (warm bedtime studio lighting)
    const vig = ctx.createRadialGradient(WORLD_W * 0.52, WORLD_H * 0.48, 170, WORLD_W * 0.5, WORLD_H * 0.5, 580);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(34, 20, 15, 0.34)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  }

  _drawFaceAnatomy(ctx, p) {
    // Nose bridge soft luminous ridge on left
    ctx.save();
    const bridge = ctx.createRadialGradient(132, 420, 15, 165, 440, 210);
    bridge.addColorStop(0, 'rgba(255, 232, 212, 0.36)');
    bridge.addColorStop(0.55, 'rgba(246, 208, 182, 0.12)');
    bridge.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = bridge;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Sculpted Nose Wing (鼻翼) soft rounded dome
    const ala = ctx.createRadialGradient(182, 540, 12, 188, 548, 122);
    ala.addColorStop(0, 'rgba(255, 224, 202, 0.26)');
    ala.addColorStop(0.7, 'rgba(210, 148, 118, 0.12)');
    ala.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = ala;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Curved Alar Crease (鼻翼溝) — iconic soft anatomical contour
    ctx.beginPath();
    ctx.moveTo(228, 338);
    ctx.bezierCurveTo(256, 430, 294, 512, 250, 598);
    ctx.bezierCurveTo(222, 646, 174, 666, 134, 658);
    ctx.strokeStyle = 'rgba(130, 74, 50, 0.20)';
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.filter = 'blur(8px)';
    ctx.stroke();

    ctx.strokeStyle = 'rgba(116, 62, 40, 0.18)';
    ctx.lineWidth = 4.5;
    ctx.filter = 'blur(2px)';
    ctx.stroke();
    ctx.filter = 'none';

    // Subtle soft nostril shadow peeking bottom-left
    const nostril = ctx.createRadialGradient(116, 642, 6, 116, 642, 62);
    nostril.addColorStop(0, 'rgba(66, 34, 24, 0.58)');
    nostril.addColorStop(0.55, 'rgba(108, 58, 38, 0.26)');
    nostril.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = nostril;
    ctx.beginPath();
    ctx.ellipse(116, 642, 56, 36, -0.25, 0, Math.PI * 2);
    ctx.fill();

    // Plump rosy cheekbone highlight on right
    const cheek = ctx.createRadialGradient(392, 470, 20, 392, 470, 230);
    cheek.addColorStop(0, 'rgba(255, 224, 206, 0.26)');
    cheek.addColorStop(0.55, p.blush);
    cheek.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = cheek;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Delicate nasolabial soft fold going downward-right
    ctx.beginPath();
    ctx.moveTo(258, 594);
    ctx.quadraticCurveTo(324, 690, 368, 845);
    ctx.strokeStyle = 'rgba(132, 78, 54, 0.13)';
    ctx.lineWidth = 14;
    ctx.filter = 'blur(7px)';
    ctx.stroke();
    ctx.filter = 'none';
    ctx.restore();
  }

  _drawEarAnatomy(ctx, p) {
    ctx.save();

    // Soft neck / hairline atmospheric shadow on far right
    const rightShade = ctx.createLinearGradient(395, 0, WORLD_W, 0);
    rightShade.addColorStop(0, 'rgba(0,0,0,0)');
    rightShade.addColorStop(0.7, 'rgba(62, 38, 28, 0.22)');
    rightShade.addColorStop(1, 'rgba(38, 24, 20, 0.56)');
    ctx.fillStyle = rightShade;
    ctx.fillRect(390, 0, WORLD_W - 390, WORLD_H);

    // Subtle soft wisps of back hairline far right
    ctx.strokeStyle = 'rgba(42, 28, 22, 0.22)';
    ctx.lineCap = 'round';
    for (let i = 0; i < 38; i++) {
      const y = 120 + i * 20;
      ctx.lineWidth = 1.2 + (i % 3) * 0.45;
      ctx.beginPath();
      ctx.moveTo(WORLD_W + 10, y);
      ctx.quadraticCurveTo(475 - (i % 5) * 6, y + 18, 448 - (i % 4) * 5, y + 48);
      ctx.stroke();
    }

    // Retroauricular Crease (耳背溝) — deep warm natural shadow crease curving down middle-left
    ctx.beginPath();
    ctx.moveTo(212, 168);
    ctx.bezierCurveTo(232, 305, 230, 520, 244, 650);
    ctx.bezierCurveTo(248, 705, 222, 748, 178, 780);
    ctx.strokeStyle = 'rgba(98, 50, 32, 0.34)';
    ctx.lineWidth = 34;
    ctx.lineCap = 'round';
    ctx.filter = 'blur(13px)';
    ctx.stroke();

    ctx.strokeStyle = 'rgba(78, 38, 24, 0.30)';
    ctx.lineWidth = 8;
    ctx.filter = 'blur(3px)';
    ctx.stroke();
    ctx.filter = 'none';

    // Folded Outer Ear Helix & Lobe silhouette curving along left edge
    ctx.beginPath();
    ctx.moveTo(-20, 145);
    ctx.bezierCurveTo(132, 150, 208, 245, 214, 395);
    ctx.bezierCurveTo(218, 525, 216, 610, 208, 678);
    ctx.bezierCurveTo(198, 748, 132, 788, -20, 775);
    ctx.closePath();

    // Warm translucent subsurface ear gradient
    const earGrad = ctx.createLinearGradient(0, 220, 225, 650);
    earGrad.addColorStop(0, '#cf9978');
    earGrad.addColorStop(0.62, '#e4b798');
    earGrad.addColorStop(0.92, '#eec5a8');
    earGrad.addColorStop(1, '#c48665');
    ctx.fillStyle = earGrad;
    ctx.shadowColor = 'rgba(64, 30, 18, 0.36)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetX = 10;
    ctx.shadowOffsetY = 4;
    ctx.fill();

    // Reset shadow and add soft rim highlight on folded ear edge
    ctx.shadowColor = 'transparent';
    ctx.beginPath();
    ctx.moveTo(148, 220);
    ctx.bezierCurveTo(202, 295, 208, 430, 204, 590);
    ctx.bezierCurveTo(200, 665, 172, 725, 118, 748);
    ctx.strokeStyle = 'rgba(255, 228, 204, 0.34)';
    ctx.lineWidth = 7;
    ctx.filter = 'blur(4px)';
    ctx.stroke();
    ctx.filter = 'none';

    // Warm studio light across behind-the-ear mastoid skin
    const mastoid = ctx.createRadialGradient(340, 480, 18, 340, 480, 200);
    mastoid.addColorStop(0, 'rgba(255, 230, 208, 0.24)');
    mastoid.addColorStop(0.65, p.blush);
    mastoid.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = mastoid;
    ctx.fillRect(210, 180, 300, 620);

    ctx.restore();
  }

  _renderOilLayer(caseDef) {
    const ctx = this.oilCtx;
    ctx.clearRect(0, 0, WORLD_W, WORLD_H);
    const rand = this._seededRand(caseDef.id === 'face' ? 88123 : 44519);

    // Subtle greasy T-zone / crease sheen + faint surface dullness
    for (let i = 0; i < 18; i++) {
      const x = 135 + rand() * 290;
      const y = 260 + rand() * 440;
      const r = 42 + rand() * 88;
      const g = ctx.createRadialGradient(x, y, 4, x, y, r);
      if (i % 2 === 0) {
        g.addColorStop(0, 'rgba(255, 242, 212, 0.16)');
        g.addColorStop(0.55, 'rgba(235, 210, 168, 0.08)');
      } else {
        g.addColorStop(0, 'rgba(138, 102, 78, 0.11)');
        g.addColorStop(0.6, 'rgba(138, 102, 78, 0.05)');
      }
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Tiny surface oil specular glints
    for (let i = 0; i < 55; i++) {
      const x = 140 + rand() * 270;
      const y = 290 + rand() * 390;
      const r = 1.5 + rand() * 3.5;
      ctx.fillStyle = `rgba(255, 246, 224, ${0.14 + rand() * 0.16})`;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.4, r * 0.8, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  eraseOilAt(x, y, radius) {
    const ctx = this.oilCtx;
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    const g = ctx.createRadialGradient(x, y, radius * 0.25, x, y, radius);
    g.addColorStop(0, 'rgba(0,0,0,0.95)');
    g.addColorStop(0.7, 'rgba(0,0,0,0.45)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  paintSerumAt(x, y, radius) {
    const ctx = this.serumCtx;
    ctx.save();
    const g = ctx.createRadialGradient(x, y, 2, x, y, radius);
    g.addColorStop(0, 'rgba(216, 246, 242, 0.14)');
    g.addColorStop(0.55, 'rgba(232, 250, 246, 0.07)');
    g.addColorStop(1, 'rgba(232, 250, 246, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawBlemish(ctx, b, time) {
    ctx.save();
    const softScale = 1 + b.softness * 0.08;
    const redAlpha = Math.max(0, b.redness * (1 - b.calmAmount * 0.92));

    // Gentle hint glow if player nudged with another tool
    if (b.hintPulse > 0.01 && !b.extracted) {
      ctx.strokeStyle = `rgba(244, 224, 198, ${b.hintPulse * 0.45})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius * (1.5 + (1 - b.hintPulse) * 0.4), 0, Math.PI * 2);
      ctx.stroke();
    }

    // 1. If already extracted: draw clean relaxed empty pore crater!
    if (b.extracted) {
      const openR = b.radius * (0.16 + b.poreOpenness * 0.32) * (1 - b.calmAmount * 0.55);

      // Soft lingering calm blush fading smoothly away
      if (redAlpha > 0.02) {
        const halo = ctx.createRadialGradient(b.x, b.y, openR, b.x, b.y, b.radius * 1.45);
        halo.addColorStop(0, `rgba(196, 114, 102, ${redAlpha * 0.28})`);
        halo.addColorStop(1, 'rgba(196, 114, 102, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius * 1.45, 0, Math.PI * 2);
        ctx.fill();
      }

      // Clean hollow pore depression
      if (openR > 0.8) {
        const hole = ctx.createRadialGradient(b.x - openR * 0.2, b.y - openR * 0.2, openR * 0.1, b.x, b.y, openR);
        hole.addColorStop(0, `rgba(68, 38, 26, ${0.58 * (1 - b.calmAmount * 0.65)})`);
        hole.addColorStop(0.7, `rgba(116, 70, 50, ${0.38 * (1 - b.calmAmount * 0.6)})`);
        hole.addColorStop(1, 'rgba(140, 86, 64, 0)');
        ctx.fillStyle = hole;
        ctx.beginPath();
        ctx.arc(b.x, b.y, openR, 0, Math.PI * 2);
        ctx.fill();

        // Subtle moist lit rim
        ctx.strokeStyle = `rgba(255, 232, 214, ${0.22 * (1 - b.calmAmount * 0.4)})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(b.x + 0.6, b.y + 0.6, openR * 0.95, 0.2, Math.PI * 1.1);
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    // 2. Unextracted Blemishes by type
    if (b.type === 'whitehead' || b.type === 'comedone') {
      const p = b.pressure;
      const r = b.radius * softScale;
      const squeezeOffsetX = b.indentX * 0.25;
      const squeezeOffsetY = b.indentY * 0.25;

      // Elastic indentation ring under pressure
      if (p > 0.02) {
        const indGrad = ctx.createRadialGradient(b.x, b.y, r * 0.6, b.x, b.y, r * 1.9);
        indGrad.addColorStop(0, `rgba(130, 74, 54, ${p * 0.25})`);
        indGrad.addColorStop(0.65, `rgba(255, 226, 204, ${p * 0.22})`);
        indGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = indGrad;
        ctx.beginPath();
        ctx.arc(b.x, b.y, r * 1.9, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft warm inflammation blush (non-gory, calm rosy)
      const halo = ctx.createRadialGradient(b.x, b.y, r * 0.3, b.x, b.y, r * (1.8 + p * 0.25));
      const baseRed = b.type === 'whitehead' ? 0.42 : 0.2;
      halo.addColorStop(0, `rgba(198, 96, 86, ${baseRed + p * 0.18})`);
      halo.addColorStop(0.55, `rgba(206, 118, 102, ${(baseRed + p * 0.12) * 0.45})`);
      halo.addColorStop(1, 'rgba(206, 118, 102, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(b.x, b.y, r * (1.8 + p * 0.25), 0, Math.PI * 2);
      ctx.fill();

      // Raised 3D skin dome with subtle drop shadow
      const domeR = r * (1.02 + p * 0.12);
      const dome = ctx.createRadialGradient(
        b.x - domeR * 0.28 + squeezeOffsetX,
        b.y - domeR * 0.28 + squeezeOffsetY,
        domeR * 0.12,
        b.x,
        b.y,
        domeR
      );
      if (b.type === 'whitehead') {
        dome.addColorStop(0, '#f3d0ba');
        dome.addColorStop(0.55, '#d99882');
        dome.addColorStop(1, 'rgba(176, 104, 84, 0)');
      } else {
        dome.addColorStop(0, '#f0ccb2');
        dome.addColorStop(0.65, '#d7a586');
        dome.addColorStop(1, 'rgba(176, 118, 88, 0)');
      }
      ctx.fillStyle = dome;
      ctx.beginPath();
      ctx.arc(b.x, b.y, domeR, 0, Math.PI * 2);
      ctx.fill();

      // Creamy pearlescent central pustule cap (swells tautly as pressure climbs!)
      const isOpenedComedone = b.type === 'comedone' && b.stage === 'opened';
      const headScale = b.type === 'whitehead'
        ? (0.44 + p * 0.26 + b.softness * 0.06)
        : (isOpenedComedone ? (0.32 + p * 0.24) : 0.18);
      const headR = r * headScale;

      const cap = ctx.createRadialGradient(
        b.x - headR * 0.3 + squeezeOffsetX,
        b.y - headR * 0.3 + squeezeOffsetY,
        headR * 0.1,
        b.x + squeezeOffsetX * 0.5,
        b.y + squeezeOffsetY * 0.5,
        headR
      );
      if (b.type === 'whitehead' || isOpenedComedone) {
        cap.addColorStop(0, '#fffdf5');
        cap.addColorStop(0.58, '#f6eccd');
        cap.addColorStop(0.88, '#e3cfa5');
        cap.addColorStop(1, 'rgba(218, 178, 138, 0.2)');
      } else {
        // Subtle closed bump pearlescent sheen
        cap.addColorStop(0, 'rgba(255, 245, 232, 0.72)');
        cap.addColorStop(0.7, 'rgba(235, 200, 172, 0.35)');
        cap.addColorStop(1, 'rgba(235, 200, 172, 0)');
      }

      ctx.fillStyle = cap;
      ctx.beginPath();
      ctx.arc(b.x + squeezeOffsetX * 0.5, b.y + squeezeOffsetY * 0.5, headR, 0, Math.PI * 2);
      ctx.fill();

      // Crisp glossy highlight glint on top of head
      ctx.fillStyle = `rgba(255, 255, 255, ${0.52 + p * 0.32})`;
      ctx.beginPath();
      ctx.ellipse(
        b.x - headR * 0.26 + squeezeOffsetX * 0.4,
        b.y - headR * 0.28 + squeezeOffsetY * 0.4,
        headR * 0.28,
        headR * 0.16,
        -0.6,
        0,
        Math.PI * 2
      );
      ctx.fill();

      // Tiny emerging cream bead if pressure > 0.65
      if (p > 0.65 && (b.type === 'whitehead' || isOpenedComedone)) {
        const bead = (p - 0.65) / 0.35;
        ctx.fillStyle = '#fff9e6';
        ctx.beginPath();
        ctx.arc(b.x, b.y - bead * 3, headR * (0.35 + bead * 0.35), 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (b.type === 'blackhead' || b.type === 'giant_blackhead') {
      const isGiant = b.type === 'giant_blackhead';
      const r = b.radius * softScale;
      const pull = b.pullProgress;
      const stretchX = b.pullVecX * Math.min(10, pull * 12);
      const stretchY = b.pullVecY * Math.min(10, pull * 12);

      // Subtle pore collar rim
      const rim = ctx.createRadialGradient(b.x, b.y, r * 0.4, b.x, b.y, r * 1.55);
      rim.addColorStop(0, 'rgba(130, 78, 56, 0.28)');
      rim.addColorStop(0.65, isGiant ? 'rgba(176, 108, 86, 0.24)' : 'rgba(182, 120, 96, 0.12)');
      rim.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rim;
      ctx.beginPath();
      ctx.arc(b.x + stretchX * 0.2, b.y + stretchY * 0.2, r * 1.55, 0, Math.PI * 2);
      ctx.fill();

      // Dark dilated pore cavity underneath
      const cavR = r * (0.68 + pull * 0.12 + b.softness * 0.08);
      ctx.fillStyle = 'rgba(54, 30, 20, 0.72)';
      ctx.beginPath();
      ctx.ellipse(
        b.x + stretchX * 0.18,
        b.y + stretchY * 0.18,
        cavR,
        cavR * 0.92,
        Math.atan2(b.pullVecY, b.pullVecX),
        0,
        Math.PI * 2
      );
      ctx.fill();

      // If being pulled out, render the iconic emerging tapered waxy keratin plug!
      if (pull > 0.02) {
        const pullLen = b.plugLength * pull;
        const dirX = (b.pullVecX || Math.cos(b.angle));
        const dirY = (b.pullVecY || Math.sin(b.angle));
        const tipX = b.x + dirX * pullLen;
        const tipY = b.y + dirY * pullLen;

        // Soft cast shadow on skin
        ctx.save();
        ctx.strokeStyle = 'rgba(52, 28, 18, 0.24)';
        ctx.lineWidth = r * (isGiant ? 1.05 : 0.95);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(b.x + 2, b.y + 3);
        ctx.lineTo(tipX + 4, tipY + 5);
        ctx.stroke();

        // Tapered creamy-amber plug body (dark tip -> golden amber -> creamy root!)
        const perpX = -dirY;
        const perpY = dirX;
        const baseW = r * (isGiant ? 0.52 : 0.44) * (1 - pull * 0.22);
        const midW = r * (isGiant ? 0.62 : 0.5);
        const headW = r * (isGiant ? 0.56 : 0.46);

        const midX = b.x + dirX * pullLen * 0.55;
        const midY = b.y + dirY * pullLen * 0.55;

        const plugGrad = ctx.createLinearGradient(b.x, b.y, tipX, tipY);
        plugGrad.addColorStop(0, '#f5e8c2');     // soft creamy deep root
        plugGrad.addColorStop(0.42, '#e2c184');  // golden waxy sebum
        plugGrad.addColorStop(0.76, '#875c38');  // oxidized amber neck
        plugGrad.addColorStop(1, '#3b261b');     // dark oxidized cap

        ctx.fillStyle = plugGrad;
        ctx.beginPath();
        ctx.moveTo(b.x + perpX * baseW, b.y + perpY * baseW);
        ctx.quadraticCurveTo(midX + perpX * midW, midY + perpY * midW, tipX + perpX * headW, tipY + perpY * headW);
        ctx.arc(tipX, tipY, headW, Math.atan2(perpY, perpX), Math.atan2(-perpY, -perpX), false);
        ctx.quadraticCurveTo(midX - perpX * midW, midY - perpY * midW, b.x - perpX * baseW, b.y - perpY * baseW);
        ctx.closePath();
        ctx.fill();

        // Specular moist sheen along side of plug
        ctx.strokeStyle = 'rgba(255, 248, 228, 0.34)';
        ctx.lineWidth = Math.max(1.2, r * 0.14);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(b.x + perpX * baseW * 0.3, b.y + perpY * baseW * 0.3);
        ctx.lineTo(tipX - dirX * headW * 0.6 + perpX * headW * 0.25, tipY - dirY * headW * 0.6 + perpY * headW * 0.25);
        ctx.stroke();

        // Slight skin tenting ring hugging the emerging plug base
        ctx.strokeStyle = 'rgba(232, 186, 154, 0.55)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(b.x + dirX * 2, b.y + dirY * 2, cavR * 1.05, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else {
        // Seated oxidized dark glossy blackhead cap
        const capR = r * (isGiant ? 0.66 : 0.56);
        const capGrad = ctx.createRadialGradient(
          b.x - capR * 0.25, b.y - capR * 0.25, capR * 0.1,
          b.x, b.y, capR
        );
        capGrad.addColorStop(0, '#5a4030');
        capGrad.addColorStop(0.55, '#342219');
        capGrad.addColorStop(1, '#1d120c');
        ctx.fillStyle = capGrad;
        ctx.beginPath();
        ctx.ellipse(b.x, b.y, capR, capR * 0.9, b.angle, 0, Math.PI * 2);
        ctx.fill();

        // Subtle waxy specular pinpoint
        ctx.fillStyle = 'rgba(255, 232, 206, 0.38)';
        ctx.beginPath();
        ctx.arc(b.x - capR * 0.26, b.y - capR * 0.24, capR * 0.22, 0, Math.PI * 2);
        ctx.fill();

        // Subtle warm golden ring if Giant Ear Blackhead (extra visual signature!)
        if (isGiant) {
          ctx.strokeStyle = 'rgba(196, 152, 108, 0.32)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(b.x, b.y, capR * 1.12, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    } else if (b.type === 'ingrown') {
      const r = b.radius * softScale;
      const pull = b.pullProgress;

      // Soft translucent pinkish-beige raised follicle dome
      const halo = ctx.createRadialGradient(b.x, b.y, r * 0.25, b.x, b.y, r * 1.6);
      halo.addColorStop(0, 'rgba(198, 114, 100, 0.36)');
      halo.addColorStop(0.6, 'rgba(206, 128, 112, 0.16)');
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(b.x, b.y, r * 1.6, 0, Math.PI * 2);
      ctx.fill();

      const bump = ctx.createRadialGradient(b.x - r * 0.25, b.y - r * 0.25, r * 0.1, b.x, b.y, r);
      bump.addColorStop(0, 'rgba(246, 206, 184, 0.85)');
      bump.addColorStop(0.7, 'rgba(216, 154, 130, 0.55)');
      bump.addColorStop(1, 'rgba(196, 128, 106, 0)');
      ctx.fillStyle = bump;
      ctx.beginPath();
      ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
      ctx.fill();

      if (b.stage === 'trapped') {
        // Dark curled hair loop visibly trapped under thin translucent epidermis!
        ctx.save();
        ctx.strokeStyle = 'rgba(32, 22, 18, 0.68)';
        ctx.lineWidth = 2.0;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(b.x + 1, b.y + 1, r * 0.42, 0.4, Math.PI * 1.85);
        ctx.stroke();

        // Thin translucent epidermis sheen sitting over the curled hair
        const film = ctx.createRadialGradient(b.x - 2, b.y - 2, 1, b.x, b.y, r * 0.72);
        film.addColorStop(0, 'rgba(255, 232, 214, 0.45)');
        film.addColorStop(1, 'rgba(235, 188, 162, 0.1)');
        ctx.fillStyle = film;
        ctx.beginPath();
        ctx.arc(b.x, b.y, r * 0.72, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        // Hair loop freed! Sleek dark hair strand protruding and lengthening as pulled!
        const dirX = pull > 0.02 ? b.pullVecX : Math.cos(b.angle);
        const dirY = pull > 0.02 ? b.pullVecY : Math.sin(b.angle);
        const strandLen = 18 + pull * b.plugLength;
        const tipX = b.x + dirX * strandLen;
        const tipY = b.y + dirY * strandLen;

        // Tiny dark follicle opening
        ctx.fillStyle = 'rgba(66, 36, 26, 0.65)';
        ctx.beginPath();
        ctx.arc(b.x, b.y, 2.8, 0, Math.PI * 2);
        ctx.fill();

        // Subtle curved hair shadow
        ctx.strokeStyle = 'rgba(40, 22, 16, 0.22)';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(b.x + 1, b.y + 2);
        ctx.quadraticCurveTo(
          (b.x + tipX) * 0.5 - dirY * (8 * (1 - pull)),
          (b.y + tipY) * 0.5 + dirX * (8 * (1 - pull)) + 2,
          tipX + 2,
          tipY + 3
        );
        ctx.stroke();

        // Crisp dark hair strand
        ctx.strokeStyle = '#241814';
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.quadraticCurveTo(
          (b.x + tipX) * 0.5 - dirY * (8 * (1 - pull)),
          (b.y + tipY) * 0.5 + dirX * (8 * (1 - pull)),
          tipX,
          tipY
        );
        ctx.stroke();

        // Tiny pale follicle sheath appearing right before full exit
        if (pull > 0.72) {
          ctx.fillStyle = 'rgba(246, 232, 206, 0.85)';
          ctx.beginPath();
          ctx.arc(b.x + dirX * 4, b.y + dirY * 4, 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Subtle dewy micro-glint once softened by Warm Steam
    if (b.softness > 0.35) {
      ctx.fillStyle = `rgba(255, 250, 244, ${b.softness * 0.25})`;
      ctx.beginPath();
      ctx.arc(b.x - b.radius * 0.5, b.y - b.radius * 0.45, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  drawDebris(ctx, d) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, d.alpha));

    if (d.kind === 'ribbon') {
      // Juicy creamy coiled sebum ribbon resting on skin!
      const pts = d.points;
      if (pts.length > 1) {
        // Cast shadow
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(66, 36, 22, 0.22)';
        ctx.lineWidth = d.thickness + 1.8;
        ctx.beginPath();
        ctx.moveTo(pts[0].x + 2, pts[0].y + 3);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x + 2, pts[i].y + 3);
        ctx.stroke();

        // Warm creamy body
        ctx.strokeStyle = '#f6ecc8';
        ctx.lineWidth = d.thickness;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.stroke();

        // Glossy specular ridge
        ctx.strokeStyle = 'rgba(255, 255, 250, 0.72)';
        ctx.lineWidth = Math.max(1.2, d.thickness * 0.34);
        ctx.beginPath();
        ctx.moveTo(pts[0].x - 1, pts[0].y - 1);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x - 1, pts[i].y - 1);
        ctx.stroke();
      }
    } else if (d.kind === 'seed') {
      // Firm pearlescent closed-comedone bead
      ctx.fillStyle = 'rgba(66, 36, 22, 0.2)';
      ctx.beginPath();
      ctx.ellipse(d.x + 2, d.y + 3, d.size * 1.1, d.size * 0.85, d.angle, 0, Math.PI * 2);
      ctx.fill();

      const g = ctx.createRadialGradient(d.x - d.size * 0.3, d.y - d.size * 0.3, 1, d.x, d.y, d.size);
      g.addColorStop(0, '#fffef7');
      g.addColorStop(0.65, '#f2e1b8');
      g.addColorStop(1, '#d6ba84');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(d.x, d.y, d.size * 1.15, d.size * 0.85, d.angle, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.kind === 'plug') {
      // Extracted complete blackhead plug (dark oxidized tip + amber waxy shaft + cream root!)
      ctx.translate(d.x, d.y);
      ctx.rotate(d.angle);
      const len = d.length;
      const w = d.width;

      // Shadow
      ctx.fillStyle = 'rgba(54, 28, 18, 0.22)';
      ctx.beginPath();
      ctx.ellipse(2, 3, len * 0.5, w * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();

      const grad = ctx.createLinearGradient(-len * 0.5, 0, len * 0.5, 0);
      grad.addColorStop(0, '#f5e8c2');
      grad.addColorStop(0.45, '#e2bf7f');
      grad.addColorStop(0.78, '#7e5534');
      grad.addColorStop(1, '#321f15');
      ctx.fillStyle = grad;

      ctx.beginPath();
      ctx.moveTo(-len * 0.5, 0);
      ctx.quadraticCurveTo(-len * 0.1, -w * 0.72, len * 0.42, -w * 0.45);
      ctx.arc(len * 0.42, 0, w * 0.45, -Math.PI / 2, Math.PI / 2);
      ctx.quadraticCurveTo(-len * 0.1, w * 0.72, -len * 0.5, 0);
      ctx.closePath();
      ctx.fill();

      // Glossy highlight
      ctx.strokeStyle = 'rgba(255, 250, 232, 0.45)';
      ctx.lineWidth = Math.max(1, w * 0.18);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-len * 0.35, -w * 0.18);
      ctx.lineTo(len * 0.25, -w * 0.18);
      ctx.stroke();
    } else if (d.kind === 'hair') {
      ctx.translate(d.x, d.y);
      ctx.rotate(d.angle);
      ctx.strokeStyle = '#241814';
      ctx.lineWidth = 1.9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-d.length * 0.5, 0);
      ctx.bezierCurveTo(-d.length * 0.15, -10, d.length * 0.2, 9, d.length * 0.5, -2);
      ctx.stroke();

      // Pale root bulb
      ctx.fillStyle = '#f2e3c4';
      ctx.beginPath();
      ctx.arc(-d.length * 0.5, 0, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  drawTool(ctx, state) {
    if (!state.visible) return;
    const { x, y, step, tool, down, clampAmount, squeezeAmount } = state;

    ctx.save();
    ctx.translate(x, y);

    if (step === 0) {
      // Step 0: Soft SPA cleansing brush / silky silicone pad
      const r = down ? 26 : 24;
      ctx.shadowColor = 'rgba(0,0,0,0.28)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 6;
      const g = ctx.createRadialGradient(-6, -6, 3, 0, 0, r);
      g.addColorStop(0, 'rgba(255, 252, 248, 0.94)');
      g.addColorStop(0.75, 'rgba(235, 224, 214, 0.85)');
      g.addColorStop(1, 'rgba(196, 178, 164, 0.78)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else if (step === 1) {
      // Step 1: Warm Spa Steamer Halo Ring
      const pulse = down ? 1.12 : 1.0;
      const g = ctx.createRadialGradient(0, 0, 6, 0, 0, 42 * pulse);
      g.addColorStop(0, 'rgba(255, 245, 232, 0.32)');
      g.addColorStop(0.6, 'rgba(255, 238, 220, 0.12)');
      g.addColorStop(1, 'rgba(255, 238, 220, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 42 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 240, 224, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, 20 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (step === 2) {
      if (tool === 'extractor') {
        // Brushed stainless steel Comedone Extractor Loop (tip right at 0,0!)
        ctx.rotate(down ? -0.08 : 0);
        ctx.shadowColor = 'rgba(20, 10, 8, 0.35)';
        ctx.shadowBlur = 8;
        ctx.shadowOffsetX = 4;
        ctx.shadowOffsetY = 6;

        // Metal handle going down-right so it never blocks the pore view
        const metal = ctx.createLinearGradient(0, 0, 85, 85);
        metal.addColorStop(0, '#f3f1ee');
        metal.addColorStop(0.35, '#bfc2c6');
        metal.addColorStop(0.7, '#eef0f2');
        metal.addColorStop(1, '#8c9096');

        ctx.strokeStyle = metal;
        ctx.lineCap = 'round';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(9, 9);
        ctx.lineTo(78, 78);
        ctx.stroke();

        // Knurled grip accent
        ctx.strokeStyle = 'rgba(70, 74, 80, 0.45)';
        ctx.lineWidth = 6.2;
        ctx.beginPath();
        ctx.moveTo(40, 40);
        ctx.lineTo(68, 68);
        ctx.stroke();

        // Precision extraction loop centered right on (0,0)
        ctx.strokeStyle = '#e9ecef';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(0, 0, 11.5, 8.2, -Math.PI / 4, 0, Math.PI * 2);
        ctx.stroke();

        // Inner highlight on loop
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(-0.5, -0.5, 10.5, 7.2, -Math.PI / 4, Math.PI * 0.9, Math.PI * 1.9);
        ctx.stroke();
      } else if (tool === 'tweezers') {
        // Curved Surgical Precision Tweezers (tips meet right at 0,0!)
        const gap = (1 - clampAmount) * 7.5;
        ctx.shadowColor = 'rgba(20, 10, 8, 0.35)';
        ctx.shadowBlur = 8;
        ctx.shadowOffsetX = 4;
        ctx.shadowOffsetY = 6;

        const steel = ctx.createLinearGradient(0, 0, 88, 78);
        steel.addColorStop(0, '#f6f7f8');
        steel.addColorStop(0.4, '#b8bcc2');
        steel.addColorStop(0.75, '#eceef0');
        steel.addColorStop(1, '#7d8288');

        ctx.strokeStyle = steel;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Upper prong
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(86, 62);
        ctx.quadraticCurveTo(36, 22, 12, 2 - gap * 0.55);
        ctx.quadraticCurveTo(4, -2 - gap * 0.55, 0, -gap * 0.45);
        ctx.stroke();

        // Lower prong
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(86, 62);
        ctx.quadraticCurveTo(32, 34, 12, 11 + gap * 0.55);
        ctx.quadraticCurveTo(4, 6 + gap * 0.55, 0, gap * 0.45);
        ctx.stroke();
      } else if (tool === 'swabs') {
        // Twin Cotton Swabs approaching from left & right — pinch inward when squeezing!
        const spread = 24 - squeezeAmount * 13;
        ctx.shadowColor = 'rgba(24, 14, 10, 0.28)';
        ctx.shadowBlur = 8;
        ctx.shadowOffsetY = 5;

        [-1, 1].forEach((side) => {
          ctx.save();
          ctx.translate(side * spread, 0);
          ctx.rotate(side * (-0.42 + squeezeAmount * 0.12));

          // Paper stick
          ctx.strokeStyle = '#efe7dc';
          ctx.lineWidth = 3.2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(0, 10);
          ctx.lineTo(0, 76);
          ctx.stroke();

          // Fluffy cotton tip
          const tipG = ctx.createRadialGradient(-2, -3, 1, 0, 0, 11);
          tipG.addColorStop(0, '#ffffff');
          tipG.addColorStop(0.75, '#f4ede4');
          tipG.addColorStop(1, '#ded2c4');
          ctx.fillStyle = tipG;
          ctx.beginPath();
          ctx.ellipse(0, 0, 7.2, 11.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });
      } else if (tool === 'gauze') {
        // Folded Sterile Cotton Gauze Pad
        ctx.rotate(down ? -0.14 : -0.06);
        ctx.shadowColor = 'rgba(20, 12, 8, 0.26)';
        ctx.shadowBlur = 12;
        ctx.shadowOffsetY = 6;

        const w = 54, h = 42;
        ctx.fillStyle = 'rgba(250, 246, 240, 0.88)';
        ctx.beginPath();
        ctx.roundRect(-w / 2, -h / 2, w, h, 8);
        ctx.fill();

        // Woven mesh texture lines
        ctx.shadowColor = 'transparent';
        ctx.strokeStyle = 'rgba(196, 184, 172, 0.35)';
        ctx.lineWidth = 0.85;
        for (let gx = -w / 2 + 7; gx < w / 2; gx += 7) {
          ctx.beginPath();
          ctx.moveTo(gx, -h / 2 + 3);
          ctx.lineTo(gx, h / 2 - 3);
          ctx.stroke();
        }
        for (let gy = -h / 2 + 7; gy < h / 2; gy += 7) {
          ctx.beginPath();
          ctx.moveTo(-w / 2 + 3, gy);
          ctx.lineTo(w / 2 - 3, gy);
          ctx.stroke();
        }
      }
    } else if (step === 3) {
      // Step 3: Cool Translucent Glass Serum Dropper / Gel Wand
      ctx.shadowColor = 'rgba(18, 28, 28, 0.25)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 5;

      const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 26);
      aura.addColorStop(0, 'rgba(206, 246, 242, 0.55)');
      aura.addColorStop(0.65, 'rgba(174, 226, 222, 0.22)');
      aura.addColorStop(1, 'rgba(174, 226, 222, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();

      // Glass wand stem
      ctx.strokeStyle = 'rgba(232, 248, 248, 0.78)';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(6, 6);
      ctx.lineTo(64, 64);
      ctx.stroke();

      // Cool teardrop serum bead at tip
      ctx.fillStyle = 'rgba(225, 252, 250, 0.88)';
      ctx.beginPath();
      ctx.arc(0, 0, down ? 9 : 7.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

window.SkinRenderer = SkinRenderer;
