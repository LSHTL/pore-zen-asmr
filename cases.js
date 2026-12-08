/**
 * Pore Zen — Case Definitions (Logical World Space: 540 x 960)
 */
const WORLD_W = 540;
const WORLD_H = 960;

const TOOL_META = {
  extractor: {
    name: '暗瘡針',
    tip: '暗瘡針：對準白頭長按加壓擠出；閉口先輕點開口再按壓推出'
  },
  tweezers: {
    name: '黑頭夾',
    tip: '彎頭黑頭夾：按住黑頭頂部往外慢拉；倒生毛先輕撥挑出毛環再拔除'
  },
  swabs: {
    name: '棉花棒',
    tip: '雙頭棉花棒：對準熟透白頭按住，以雙側柔和夾擠排清膿頭'
  },
  gauze: {
    name: '無菌紗布',
    tip: '無菌紗布：輕掃皮膚表面，柔和抹走擠出嘅油脂條同黑頭'
  }
};

function createBlemish(cfg) {
  return {
    id: cfg.id,
    type: cfg.type, // 'whitehead' | 'blackhead' | 'giant_blackhead' | 'comedone' | 'ingrown'
    x: cfg.x,
    y: cfg.y,
    radius: cfg.radius,
    plugLength: cfg.plugLength || (cfg.type === 'giant_blackhead' ? 92 : cfg.type === 'blackhead' ? 46 : 30),
    angle: cfg.angle !== undefined ? cfg.angle : -Math.PI / 2,
    // Runtime state
    softness: 0,           // 0 -> 1 during Warm Steam
    stage: cfg.type === 'comedone' ? 'closed' : cfg.type === 'ingrown' ? 'trapped' : 'ready',
    pressure: 0,           // 0 -> 1 squeeze buildup for whitehead/comedone
    pullProgress: 0,       // 0 -> 1 extraction progress for blackhead/ingrown
    pullVecX: 0,
    pullVecY: 0,
    indentX: 0,
    indentY: 0,
    extracted: false,
    poreOpenness: 0,       // 1 right after extraction, shrinks smoothly to 0.15 during soothing
    redness: cfg.redness !== undefined ? cfg.redness : (cfg.type === 'whitehead' ? 0.85 : cfg.type === 'ingrown' ? 0.72 : 0.35),
    calmAmount: 0,         // 0 -> 1 during Soothe step
    popAnim: 0,            // 0 -> 1 animation progress after pop
    hintPulse: 0           // subtle gentle pulse if hovered or nudged
  };
}

const CASES = {
  face: {
    id: 'face',
    name: 'T字位與面頰',
    subtitle: '鼻翼深層黑頭 · 成熟白頭 · 細緻閉口',
    macroFocus: { x: 278, y: 475, zoom: 1.55 },
    skinPalette: {
      baseLight: '#e9c4a8',
      baseMid: '#dcaf8e',
      baseWarm: '#d39e7e',
      shadow: '#b47c5d',
      crease: '#996449',
      blush: 'rgba(208, 128, 114, 0.20)'
    },
    blemishes: [
      // Nose bridge & alar wing deep blackheads
      { id: 'f-bh-1', type: 'blackhead', x: 215, y: 405, radius: 9.5, plugLength: 52, angle: -1.1 },
      { id: 'f-bh-2', type: 'blackhead', x: 238, y: 468, radius: 11.5, plugLength: 60, angle: -0.9 },
      { id: 'f-bh-3', type: 'blackhead', x: 204, y: 514, radius: 9.0, plugLength: 48, angle: -1.3 },
      { id: 'f-bh-4', type: 'blackhead', x: 258, y: 540, radius: 10.2, plugLength: 54, angle: -0.7 },
      // Ripe creamy whiteheads along inner cheek & wing
      { id: 'f-wh-1', type: 'whitehead', x: 318, y: 424, radius: 15.5, angle: -0.6 },
      { id: 'f-wh-2', type: 'whitehead', x: 342, y: 530, radius: 17.5, angle: -0.8 },
      { id: 'f-wh-3', type: 'whitehead', x: 274, y: 615, radius: 14.5, angle: -1.0 },
      // Closed comedones on upper cheek
      { id: 'f-cm-1', type: 'comedone', x: 374, y: 462, radius: 12.5, angle: -0.75 },
      { id: 'f-cm-2', type: 'comedone', x: 325, y: 356, radius: 11.8, angle: -1.05 }
    ]
  },

  ear: {
    id: 'ear',
    name: '耳背巨型特寫',
    subtitle: '耳背千年巨型黑頭 · 蜷曲倒生毛髮 · 頸側白頭',
    macroFocus: { x: 295, y: 482, zoom: 1.62 },
    skinPalette: {
      baseLight: '#e6c0a4',
      baseMid: '#d6a787',
      baseWarm: '#c99474',
      shadow: '#a56e51',
      crease: '#845037',
      blush: 'rgba(196, 118, 102, 0.18)'
    },
    blemishes: [
      // Star attraction: Giant Dilated Pore Blackhead nestled right in the ear crease
      { id: 'e-gbh-1', type: 'giant_blackhead', x: 256, y: 472, radius: 18.5, plugLength: 108, angle: -0.55, redness: 0.48 },
      // Secondary deep blackheads along behind-the-ear fold
      { id: 'e-bh-1', type: 'blackhead', x: 244, y: 382, radius: 11.2, plugLength: 58, angle: -0.6 },
      { id: 'e-bh-2', type: 'blackhead', x: 268, y: 568, radius: 10.5, plugLength: 52, angle: -0.45 },
      // Curled Ingrown Hairs behind ear / upper neck
      { id: 'e-ih-1', type: 'ingrown', x: 344, y: 432, radius: 14.5, plugLength: 74, angle: -0.85 },
      { id: 'e-ih-2', type: 'ingrown', x: 332, y: 576, radius: 13.8, plugLength: 68, angle: -1.1 },
      // Ripe whiteheads on mastoid / neck area
      { id: 'e-wh-1', type: 'whitehead', x: 358, y: 504, radius: 16.2, angle: -0.7 },
      { id: 'e-wh-2', type: 'whitehead', x: 312, y: 348, radius: 14.0, angle: -0.9 }
    ]
  }
};

window.WORLD_W = WORLD_W;
window.WORLD_H = WORLD_H;
window.TOOL_META = TOOL_META;
window.CASES = CASES;
window.createBlemish = createBlemish;
