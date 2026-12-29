const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 600;
const BACKGROUND_COLOR = '#241915';
const FLOOR_Y = 470;

canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;

const CENTRIFUGE_MODES = {
  SEPARATE: {
    name: 'Separate',
    spinSpeed: 3.5,
    flowColor: '#5f9e8f',
    glowColor: 'rgba(95, 158, 143, 0.7)'
  },
  BLEND: {
    name: 'Blend',
    spinSpeed: 8.5,
    flowColor: '#e89048',
    glowColor: 'rgba(232, 144, 72, 0.75)'
  }
};

const ORE_TYPES = {
  KAOLIN_QUARTZ: {
    name: 'Kaolin Quartz',
    weight: 'lightweight',
    shape: 'diamond',
    primaryColor: '#d9f0ff',
    accentColor: '#ffffff',
    radius: 13
  },
  PUMICE_ASH: {
    name: 'Pumice Ash',
    weight: 'lightweight',
    shape: 'pebble',
    primaryColor: '#e6d2b5',
    accentColor: '#9c8669',
    radius: 13
  },
  IRONSTONE: {
    name: 'Ironstone',
    weight: 'heavyweight',
    shape: 'octagon',
    primaryColor: '#7a3b2e',
    accentColor: '#c87d55',
    radius: 16
  },
  COBALT_GALENA: {
    name: 'Cobalt Galena',
    weight: 'heavyweight',
    shape: 'cube',
    primaryColor: '#2b4c7e',
    accentColor: '#6fa3ef',
    radius: 16
  }
};

const collectorRings = [
  {
    id: 'collector-light',
    label: 'LIGHT',
    targetWeight: 'lightweight',
    x: 95,
    y: FLOOR_Y + 78,
    radius: 30,
    color: '#5f9e8f'
  },
  {
    id: 'collector-heavy',
    label: 'HEAVY',
    targetWeight: 'heavyweight',
    x: CANVAS_WIDTH - 95,
    y: FLOOR_Y + 78,
    radius: 30,
    color: '#c87d55'
  }
];

let score = 0;
let level = 1;
let collectedLightweight = 0;
let collectedHeavyweight = 0;
let thermalCracksActive = false; // Kept inactive in the introduction kiln chamber
let hazardCooldown = 0;
let introBannerTimer = 4.0;
const REQUIRED_ORES = 4;
let tutorialStep = 'rotate'; // 'rotate' -> 'separate' -> 'collect' -> 'complete'
let hasRotatedDrums = false;
const windGust = {
  active: false,
  direction: 1, // 1 = right, -1 = left
  strength: 95,
  cooldownTimer: 6.0,
  activeTimer: 0
};
let levelComplete = false;
let level2HazardTimer = 45.0;
let gameState = 'playing'; // 'playing' | 'won' | 'gameover'
const restartButtonRect = {
  x: CANVAS_WIDTH / 2 - 95,
  y: CANVAS_HEIGHT / 2 + 32,
  width: 190,
  height: 38
};
const advancedCentrifugeNodes = [
  { id: 'centrifuge-left', x: 245, y: FLOOR_Y + 25, rotation: 0, drumIndices: [0, 1] },
  { id: 'centrifuge-right', x: 555, y: FLOOR_Y + 25, rotation: 0, drumIndices: [2, 3] }
];
const continueButtonRect = {
  x: CANVAS_WIDTH / 2 - 105,
  y: CANVAS_HEIGHT / 2 + 26,
  width: 210,
  height: 38
};

const thermalCracks = [
  { points: [[150, FLOOR_Y + 35], [195, FLOOR_Y + 62], [235, FLOOR_Y + 48]], growth: 0, growthSpeed: 0.22 },
  { points: [[565, FLOOR_Y + 42], [610, FLOOR_Y + 72], [655, FLOOR_Y + 55]], growth: 0, growthSpeed: 0.18 },
  { points: [[330, FLOOR_Y + 85], [395, FLOOR_Y + 102], [460, FLOOR_Y + 88]], growth: 0, growthSpeed: 0.25 }
];

const oreTokens = [
  { id: 'ore-1', type: ORE_TYPES.KAOLIN_QUARTZ, x: 255, y: FLOOR_Y + 42, drumIndex: 0, orbitAngle: 0, orbitRadius: 36, state: 'orbiting', orbitTimer: 0 },
  { id: 'ore-2', type: ORE_TYPES.PUMICE_ASH, x: 315, y: FLOOR_Y + 86, drumIndex: 1, orbitAngle: 1.5, orbitRadius: 38, state: 'orbiting', orbitTimer: 0.4 },
  { id: 'ore-3', type: ORE_TYPES.IRONSTONE, x: 490, y: FLOOR_Y + 82, drumIndex: 2, orbitAngle: 3.1, orbitRadius: 34, state: 'orbiting', orbitTimer: 0.8 },
  { id: 'ore-4', type: ORE_TYPES.COBALT_GALENA, x: 550, y: FLOOR_Y + 42, drumIndex: 3, orbitAngle: 4.7, orbitRadius: 36, state: 'orbiting', orbitTimer: 1.2 }
];
let centrifugeModeKey = 'SEPARATE';
let drumRotationSpeed = 2.0;
let drumRotationDir = 1; // 1 = CW, -1 = CCW
const MIN_DRUM_SPEED = 0;
const MAX_DRUM_SPEED = 10;
let audioCtx = null;
let drumSoundTimer = 0;
const collectionEffects = [];

function getAudioContext() {
  if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

function playTone(freq, duration, type = 'sine', volume = 0.08) {
  const ctxAudio = getAudioContext();
  if (!ctxAudio) return;
  const osc = ctxAudio.createOscillator();
  const gain = ctxAudio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctxAudio.currentTime);
  gain.gain.setValueAtTime(volume, ctxAudio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctxAudio.currentTime + duration);
  osc.connect(gain);
  gain.connect(ctxAudio.destination);
  osc.start();
  osc.stop(ctxAudio.currentTime + duration);
}

function spawnCollectionEffect(x, y, color, text) {
  collectionEffects.push({
    x,
    y,
    radius: 12,
    alpha: 1,
    color,
    text
  });
}
let lastTime = 0;
let elapsedTime = 0;

const keys = {};
const mouse = { x: 0, y: 0 };
let moveTarget = null;
let interactionMessage = '';
let interactionMessageTimer = 0;

const interactiveObjects = [
  {
    id: 'left-kiln',
    label: 'Stoke Left Kiln',
    x: 160,
    y: FLOOR_Y,
    hitRadius: 70,
    interactRange: 105,
    active: true,
    onInteract(obj) {
      obj.active = !obj.active;
      showMessage(obj.active ? 'Left Kiln stoked!' : 'Left Kiln damped.');
    }
  },
  {
    id: 'right-kiln',
    label: 'Stoke Right Kiln',
    x: 640,
    y: FLOOR_Y,
    hitRadius: 70,
    interactRange: 105,
    active: true,
    onInteract(obj) {
      obj.active = !obj.active;
      showMessage(obj.active ? 'Right Kiln stoked!' : 'Right Kiln damped.');
    }
  },
  {
    id: 'centrifuge',
    label: 'Spin Centrifuge',
    x: CANVAS_WIDTH / 2,
    y: FLOOR_Y + 25,
    hitRadius: 36,
    interactRange: 80,
    active: false,
    rotation: 0,
    onInteract(obj) {
      obj.active = !obj.active;
      showMessage(obj.active ? 'Centrifuge spinning!' : 'Centrifuge stopped.');
    }
  }
];

function showMessage(text) {
  interactionMessage = text;
  interactionMessageTimer = 2.2;
}

function getCanvasCoords(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * CANVAS_WIDTH,
    y: ((e.clientY - rect.top) / rect.height) * CANVAS_HEIGHT
  };
}

function getNearestInteractable() {
  let nearest = null;
  let minDist = Infinity;
  for (const obj of interactiveObjects) {
    const dist = Math.hypot(player.x - obj.x, player.y - obj.y);
    if (dist <= obj.interactRange && dist < minDist) {
      minDist = dist;
      nearest = obj;
    }
  }
  return nearest;
}

function getHoveredInteractable() {
  for (const obj of interactiveObjects) {
    const dist = Math.hypot(mouse.x - obj.x, mouse.y - obj.y);
    if (dist <= obj.hitRadius) {
      return obj;
    }
  }
  return null;
}

window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if (!keys[key] && (key === 'e' || key === ' ')) {
    const target = getNearestInteractable();
    if (target) {
      target.onInteract(target);
    }
  }
  if (!keys[key] && key === 'm') {
    centrifugeModeKey = centrifugeModeKey === 'SEPARATE' ? 'BLEND' : 'SEPARATE';
    showMessage(`Centrifuge Mode: ${CENTRIFUGE_MODES[centrifugeModeKey].name}`);
  }
  if (!keys[key] && (key === '=' || key === '+' || key === ']')) {
    drumRotationSpeed = Math.min(MAX_DRUM_SPEED, +(drumRotationSpeed + 0.5).toFixed(1));
    hasRotatedDrums = true;
    showMessage(`Drum Speed: ${drumRotationSpeed.toFixed(1)} rad/s`);
  }
  if (!keys[key] && (key === '-' || key === '[')) {
    drumRotationSpeed = Math.max(MIN_DRUM_SPEED, +(drumRotationSpeed - 0.5).toFixed(1));
    hasRotatedDrums = true;
    showMessage(`Drum Speed: ${drumRotationSpeed.toFixed(1)} rad/s`);
  }
  if (!keys[key] && key === 'q') {
    drumRotationDir *= -1;
    hasRotatedDrums = true;
    showMessage(`Drum Direction: ${drumRotationDir === 1 ? 'Clockwise' : 'Counter-CW'}`);
  }
  if (!keys[key] && key === 'r') {
    resetGame();
    showMessage('Game Restarted!');
  }
  keys[key] = true;
});

window.addEventListener('keyup', (e) => {
  keys[e.key.toLowerCase()] = false;
});

canvas.addEventListener('mousemove', (e) => {
  const pos = getCanvasCoords(e);
  mouse.x = pos.x;
  mouse.y = pos.y;
});

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const delta = e.deltaY < 0 ? 0.5 : -0.5;
  drumRotationSpeed = Math.max(
    MIN_DRUM_SPEED,
    Math.min(MAX_DRUM_SPEED, +(drumRotationSpeed + delta).toFixed(1))
  );
  hasRotatedDrums = true;
  showMessage(`Drum Speed: ${drumRotationSpeed.toFixed(1)} rad/s`);
}, { passive: false });

function resetGame() {
  score = 0;
  level = 1;
  collectedLightweight = 0;
  collectedHeavyweight = 0;
  thermalCracksActive = false;
  for (const crack of thermalCracks) crack.growth = 0;
  windGust.active = false;
  windGust.strength = 95;
  levelComplete = false;
  level2HazardTimer = 45.0;
  tutorialStep = 'rotate';
  hasRotatedDrums = false;
  introBannerTimer = 4.0;
  gameState = 'playing';
}

canvas.addEventListener('click', (e) => {
  const pos = getCanvasCoords(e);
  mouse.x = pos.x;
  mouse.y = pos.y;

  if (gameState === 'won' || gameState === 'gameover') {
    const b = restartButtonRect;
    if (pos.x >= b.x && pos.x <= b.x + b.width && pos.y >= b.y && pos.y <= b.y + b.height) {
      resetGame();
    }
    return;
  }

  if (levelComplete) {
    const b = continueButtonRect;
    if (pos.x >= b.x && pos.x <= b.x + b.width && pos.y >= b.y && pos.y <= b.y + b.height) {
      level = 2;
      levelComplete = false;
      collectedLightweight = 0;
      collectedHeavyweight = 0;
      thermalCracksActive = true;
      windGust.strength = 135;
      introBannerTimer = 4.0;
      showMessage('Level 2: Advanced Centrifuge & Thermal Cracks!');
    }
    return;
  }

  // Clicking directly on a density drum reverses drum rotation direction
  const clickedDrum = densityDrums.find(
    (d) => Math.hypot(pos.x - d.x, pos.y - d.y) <= d.radius
  );
  if (clickedDrum) {
    drumRotationDir *= -1;
    hasRotatedDrums = true;
    showMessage(`Drum Direction: ${drumRotationDir === 1 ? 'Clockwise' : 'Counter-CW'}`);
    return;
  }

  const clickedObj = getHoveredInteractable();
  if (clickedObj) {
    const distToPlayer = Math.hypot(player.x - clickedObj.x, player.y - clickedObj.y);
    if (distToPlayer <= clickedObj.interactRange) {
      clickedObj.onInteract(clickedObj);
      moveTarget = null;
      return;
    }
  }

  // Move player toward clicked floor position
  moveTarget = {
    x: Math.max(player.bounds.minX, Math.min(player.bounds.maxX, pos.x)),
    y: Math.max(player.bounds.minY, Math.min(player.bounds.maxY, pos.y))
  };
});

const player = {
  x: CANVAS_WIDTH / 2,
  y: FLOOR_Y + 55,
  width: 36,
  height: 54,
  speed: 220,
  facing: 1,
  isMoving: false,
  bounds: {
    minX: 28,
    maxX: CANVAS_WIDTH - 28,
    minY: FLOOR_Y + 24,
    maxY: CANVAS_HEIGHT - 16
  }
};

// Subtle floating embers near the kiln chambers
const embers = Array.from({ length: 18 }, (_, i) => ({
  x: 160 + (i % 2 === 0 ? 0 : 480) + (Math.random() - 0.5) * 70,
  y: 260 + Math.random() * 170,
  radius: 1.5 + Math.random() * 2,
  speedY: 14 + Math.random() * 20,
  drift: (Math.random() - 0.5) * 12,
  alpha: 0.4 + Math.random() * 0.5
}));

const densityDrums = [
  {
    id: 'drum-left-1',
    chamber: 'left',
    x: 136,
    y: FLOOR_Y - 54,
    radius: 22,
    density: 'High',
    rimColor: '#8c6b58',
    coreColor: '#5f9e8f',
    rotation: 0
  },
  {
    id: 'drum-left-2',
    chamber: 'left',
    x: 184,
    y: FLOOR_Y - 54,
    radius: 22,
    density: 'Low',
    rimColor: '#8c6b58',
    coreColor: '#d9cbb8',
    rotation: 0.6
  },
  {
    id: 'drum-right-1',
    chamber: 'right',
    x: 616,
    y: FLOOR_Y - 54,
    radius: 22,
    density: 'Medium',
    rimColor: '#8c6b58',
    coreColor: '#3d6b99',
    rotation: 0.3
  },
  {
    id: 'drum-right-2',
    chamber: 'right',
    x: 664,
    y: FLOOR_Y - 54,
    radius: 22,
    density: 'High',
    rimColor: '#8c6b58',
    coreColor: '#c87d55',
    rotation: 1.1
  }
];

function updateEmbers(deltaTime) {
  for (const ember of embers) {
    ember.y -= ember.speedY * deltaTime;
    ember.x += Math.sin(elapsedTime * 2 + ember.y * 0.05) * ember.drift * deltaTime;
    if (ember.y < 210) {
      ember.y = 430;
    }
  }
}

function drawWalls() {
  // Base ceramic wall
  const wallGrad = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
  wallGrad.addColorStop(0, '#2e201b');
  wallGrad.addColorStop(0.6, '#3d2a22');
  wallGrad.addColorStop(1, '#2b1d17');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, CANVAS_WIDTH, FLOOR_Y);

  // Ceramic brick / tile courses
  const brickW = 64;
  const brickH = 32;
  ctx.strokeStyle = 'rgba(20, 12, 9, 0.45)';
  ctx.lineWidth = 2;

  for (let row = 0; row * brickH < FLOOR_Y; row++) {
    const y = row * brickH;
    const offset = (row % 2) * (brickW / 2);
    for (let x = -brickW + offset; x < CANVAS_WIDTH; x += brickW) {
      ctx.strokeRect(x, y, brickW, brickH);
    }
  }

  // Decorative ceramic border frieze along upper wall
  ctx.fillStyle = '#4e3529';
  ctx.fillRect(0, 44, CANVAS_WIDTH, 18);
  ctx.fillStyle = '#c87d55';
  for (let x = 16; x < CANVAS_WIDTH; x += 36) {
    ctx.beginPath();
    ctx.arc(x, 53, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawKilnChamber(cx, baseY, width, height, glowPulse) {
  const left = cx - width / 2;
  const top = baseY - height;
  const archRadius = width / 2;

  // Outer stone/ceramic arch frame
  ctx.fillStyle = '#5c3c2e';
  ctx.beginPath();
  ctx.moveTo(left - 14, baseY);
  ctx.lineTo(left - 14, top + archRadius);
  ctx.arc(cx, top + archRadius, archRadius + 14, Math.PI, 0, false);
  ctx.lineTo(left + width + 14, baseY);
  ctx.closePath();
  ctx.fill();

  // Inner kiln chamber (glowing firebrick interior)
  const fireGrad = ctx.createRadialGradient(
    cx,
    baseY - height * 0.25,
    10,
    cx,
    baseY - height * 0.3,
    width * 0.85
  );
  fireGrad.addColorStop(0, `rgba(255, 196, 92, ${0.85 + glowPulse * 0.12})`);
  fireGrad.addColorStop(0.45, `rgba(224, 96, 36, ${0.8 + glowPulse * 0.1})`);
  fireGrad.addColorStop(1, '#2a120b');

  ctx.fillStyle = fireGrad;
  ctx.beginPath();
  ctx.moveTo(left, baseY);
  ctx.lineTo(left, top + archRadius);
  ctx.arc(cx, top + archRadius, archRadius, Math.PI, 0, false);
  ctx.lineTo(left + width, baseY);
  ctx.closePath();
  ctx.fill();

  // Kiln grate / vent bars at the bottom
  ctx.fillStyle = '#1b110e';
  ctx.fillRect(left + 10, baseY - 22, width - 20, 22);
  ctx.fillStyle = '#3c251d';
  for (let x = left + 18; x < left + width - 16; x += 14) {
    ctx.fillRect(x, baseY - 20, 5, 18);
  }
}

function drawFloor() {
  // Ceramic tiled floor
  const floorGrad = ctx.createLinearGradient(0, FLOOR_Y, 0, CANVAS_HEIGHT);
  floorGrad.addColorStop(0, '#4a3328');
  floorGrad.addColorStop(1, '#231712');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, FLOOR_Y, CANVAS_WIDTH, CANVAS_HEIGHT - FLOOR_Y);

  // Floor trim
  ctx.fillStyle = '#6b4938';
  ctx.fillRect(0, FLOOR_Y, CANVAS_WIDTH, 6);

  // Perspective tile lines
  ctx.strokeStyle = 'rgba(20, 12, 9, 0.55)';
  ctx.lineWidth = 2;
  const centerX = CANVAS_WIDTH / 2;

  for (let i = -6; i <= 6; i++) {
    ctx.beginPath();
    ctx.moveTo(centerX + i * 65, FLOOR_Y + 6);
    ctx.lineTo(centerX + i * 115, CANVAS_HEIGHT);
    ctx.stroke();
  }

  for (const y of [496, 530, 570]) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(CANVAS_WIDTH, y);
    ctx.stroke();
  }
}

function drawPot(x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y - h * 0.45, w * 0.5, h * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();

  // Neck and rim
  ctx.fillRect(x - w * 0.24, y - h, w * 0.48, h * 0.25);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.beginPath();
  ctx.ellipse(x - w * 0.14, y - h * 0.55, w * 0.1, h * 0.22, -0.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawKilnDecorations() {
  // Center wooden/ceramic shelf
  const shelfX = 300;
  const shelfY = 230;
  const shelfW = 200;

  ctx.fillStyle = '#5c3c2e';
  ctx.fillRect(shelfX, shelfY, shelfW, 10);
  ctx.fillStyle = '#3c251d';
  ctx.fillRect(shelfX + 16, shelfY + 10, 12, 16);
  ctx.fillRect(shelfX + shelfW - 28, shelfY + 10, 12, 16);

  // Decorative glazed pots on shelf
  drawPot(338, shelfY, 28, 36, '#5f9e8f'); // Celadon green
  drawPot(385, shelfY, 34, 46, '#3d6b99'); // Cobalt blue
  drawPot(432, shelfY, 26, 32, '#c87d55'); // Terracotta
  drawPot(468, shelfY, 22, 28, '#d9cbb8'); // Cream glaze

  // Decorative ceramic wall plates
  for (const [px, py, r, col] of [
    [160, 130, 22, '#5f9e8f'],
    [640, 130, 22, '#3d6b99']
  ]) {
    ctx.fillStyle = '#d9cbb8';
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(px, py, r * 0.65, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawDensityDrums() {
  for (const drum of densityDrums) {
    ctx.save();
    ctx.translate(drum.x, drum.y);
    ctx.rotate(drum.rotation);

    // Outer ceramic drum body
    ctx.fillStyle = drum.rimColor;
    ctx.beginPath();
    ctx.arc(0, 0, drum.radius, 0, Math.PI * 2);
    ctx.fill();

    // Inner density core
    ctx.fillStyle = drum.coreColor;
    ctx.beginPath();
    ctx.arc(0, 0, drum.radius * 0.68, 0, Math.PI * 2);
    ctx.fill();

    // Drum rim & cross-spokes
    ctx.strokeStyle = '#241915';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, drum.radius, 0, Math.PI * 2);
    ctx.moveTo(-drum.radius * 0.68, 0);
    ctx.lineTo(drum.radius * 0.68, 0);
    ctx.moveTo(0, -drum.radius * 0.68);
    ctx.lineTo(0, drum.radius * 0.68);
    ctx.stroke();

    // Center hub
    ctx.fillStyle = '#e4e4ec';
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

function pointToSegmentDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function updateThermalCracks(deltaTime) {
  if (!thermalCracksActive) return;

  if (hazardCooldown > 0) {
    hazardCooldown = Math.max(0, hazardCooldown - deltaTime);
  }

  for (const crack of thermalCracks) {
    if (crack.growth < 1) {
      crack.growth = Math.min(1, crack.growth + crack.growthSpeed * deltaTime);
    }

    // Check if player steps on a grown thermal crack segment
    if (hazardCooldown <= 0 && crack.growth > 0.2) {
      for (let i = 0; i < crack.points.length - 1; i++) {
        const [x1, y1] = crack.points[i];
        const [x2, y2] = crack.points[i + 1];
        const dist = pointToSegmentDist(player.x, player.y, x1, y1, x2, y2);
        if (dist < 18) {
          score = Math.max(0, score - 5);
          hazardCooldown = 1.0;
          showMessage('Burned by thermal crack! (-5 pts)');
          break;
        }
      }
    }
  }
}

function drawThermalCracks() {
  if (!thermalCracksActive) return;

  const pulse = 0.65 + Math.sin(elapsedTime * 6) * 0.35;
  ctx.save();
  for (const crack of thermalCracks) {
    const pts = crack.points;
    const totalSegs = pts.length - 1;
    const exactProgress = crack.growth * totalSegs;

    // Outer heat glow
    ctx.strokeStyle = `rgba(255, 110, 40, ${0.45 * pulse})`;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 0; i < totalSegs; i++) {
      if (exactProgress <= i) break;
      const segT = Math.min(1, exactProgress - i);
      const nx = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * segT;
      const ny = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * segT;
      ctx.lineTo(nx, ny);
    }
    ctx.stroke();

    // Inner bright magma core
    ctx.strokeStyle = `rgba(255, 208, 130, ${0.9 * pulse})`;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
  ctx.restore();
}

function drawCollectorRings() {
  for (const ring of collectorRings) {
    ctx.save();
    ctx.translate(ring.x, ring.y);

    // Outer collector ring
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, ring.radius, 0, Math.PI * 2);
    ctx.stroke();

    // Inner collection basin
    ctx.fillStyle = 'rgba(20, 12, 9, 0.55)';
    ctx.beginPath();
    ctx.arc(0, 0, ring.radius - 4, 0, Math.PI * 2);
    ctx.fill();

    // Label
    ctx.fillStyle = ring.color;
    ctx.font = 'bold 11px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ring.label, 0, 0);

    ctx.restore();
  }
}

function drawOreTokens() {
  for (const token of oreTokens) {
    const { type, x } = token;
    const isLight = type.weight === 'lightweight';
    const floatOffset = isLight ? Math.sin(elapsedTime * 3 + x * 0.05) * 3 : 0;
    const y = token.y + floatOffset;
    const r = type.radius;

    ctx.save();

    // Ground shadow (heavier ores cast a wider, darker shadow)
    ctx.fillStyle = isLight ? 'rgba(0, 0, 0, 0.22)' : 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(x, token.y + r * 0.75, r * (isLight ? 0.7 : 0.95), 4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(x, y);

    if (type.shape === 'diamond') {
      ctx.fillStyle = type.primaryColor;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.8, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r * 0.8, 0);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = type.accentColor;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else if (type.shape === 'pebble') {
      ctx.fillStyle = type.primaryColor;
      ctx.beginPath();
      ctx.ellipse(0, 0, r, r * 0.75, -0.2, 0, Math.PI * 2);
      ctx.fill();

      // Porous speckles
      ctx.fillStyle = type.accentColor;
      for (const [sx, sy] of [[-4, -2], [3, -3], [1, 3], [-5, 3]]) {
        ctx.beginPath();
        ctx.arc(sx, sy, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (type.shape === 'octagon') {
      ctx.fillStyle = type.primaryColor;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const angle = (i * Math.PI) / 4;
        const px = Math.cos(angle) * r;
        const py = Math.sin(angle) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = type.accentColor;
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (type.shape === 'cube') {
      ctx.fillStyle = type.primaryColor;
      ctx.fillRect(-r * 0.75, -r * 0.75, r * 1.5, r * 1.5);

      // Facet highlight
      ctx.fillStyle = type.accentColor;
      ctx.beginPath();
      ctx.moveTo(-r * 0.75, -r * 0.75);
      ctx.lineTo(r * 0.75, -r * 0.75);
      ctx.lineTo(r * 0.35, -r * 0.25);
      ctx.lineTo(-r * 0.35, -r * 0.25);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }
}

function drawEmbers() {
  for (const ember of embers) {
    ctx.fillStyle = `rgba(255, 180, 80, ${ember.alpha})`;
    ctx.beginPath();
    ctx.arc(ember.x, ember.y, ember.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

function updatePlayer(deltaTime) {
  let moveX = 0;
  let moveY = 0;

  if (keys['arrowleft'] || keys['a']) moveX -= 1;
  if (keys['arrowright'] || keys['d']) moveX += 1;
  if (keys['arrowup'] || keys['w']) moveY -= 1;
  if (keys['arrowdown'] || keys['s']) moveY += 1;

  if (moveX !== 0 || moveY !== 0) {
    // Keyboard input cancels click-to-move target
    moveTarget = null;
    if (moveX !== 0 && moveY !== 0) {
      const invSqrt2 = 1 / Math.SQRT2;
      moveX *= invSqrt2;
      moveY *= invSqrt2;
    }
  } else if (moveTarget) {
    const dx = moveTarget.x - player.x;
    const dy = moveTarget.y - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 4) {
      moveX = dx / dist;
      moveY = dy / dist;
    } else {
      moveTarget = null;
    }
  }

  player.isMoving = moveX !== 0 || moveY !== 0;

  if (moveX !== 0) {
    player.facing = moveX > 0 ? 1 : -1;
  }

  player.x += moveX * player.speed * deltaTime;
  player.y += moveY * player.speed * deltaTime;

  // Clamp player position within movement boundaries
  player.x = Math.max(player.bounds.minX, Math.min(player.bounds.maxX, player.x));
  player.y = Math.max(player.bounds.minY, Math.min(player.bounds.maxY, player.y));
}

function drawPlayer() {
  const bob = player.isMoving ? Math.abs(Math.sin(elapsedTime * 12)) * 4 : 0;
  const px = player.x;
  const py = player.y - bob;

  ctx.save();

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + 2, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Boots
  ctx.fillStyle = '#2b1d17';
  ctx.fillRect(px - 10, py - 10, 7, 10);
  ctx.fillRect(px + 3, py - 10, 7, 10);

  // Tunic / Body
  ctx.fillStyle = '#3d6b99';
  ctx.fillRect(px - 12, py - 34, 24, 25);

  // Potter's clay-stained apron
  ctx.fillStyle = '#d9cbb8';
  ctx.fillRect(px - 9, py - 30, 18, 22);
  ctx.fillStyle = 'rgba(180, 110, 75, 0.45)';
  ctx.beginPath();
  ctx.arc(px + 2, py - 16, 4, 0, Math.PI * 2);
  ctx.fill();

  // Head
  ctx.fillStyle = '#f0c4a0';
  ctx.beginPath();
  ctx.arc(px, py - 42, 11, 0, Math.PI * 2);
  ctx.fill();

  // Potter's cap
  ctx.fillStyle = '#c87d55';
  ctx.beginPath();
  ctx.arc(px, py - 45, 11.5, Math.PI, 0, false);
  ctx.fill();
  ctx.fillRect(px - 12, py - 46, 24, 3);

  // Eyes (shifted slightly toward facing direction)
  ctx.fillStyle = '#1e1e26';
  const eyeOffset = player.facing * 3;
  ctx.beginPath();
  ctx.arc(px - 3 + eyeOffset, py - 42, 1.5, 0, Math.PI * 2);
  ctx.arc(px + 3 + eyeOffset, py - 42, 1.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawCentrifugeConnections(centrifuge) {
  const mode = CENTRIFUGE_MODES[centrifugeModeKey];
  const isRunning = centrifuge && centrifuge.active;

  for (const drum of densityDrums) {
    ctx.save();

    // Base ceramic conduit pipe connecting centrifuge to each drum node
    ctx.strokeStyle = '#4e3529';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(centrifuge.x, centrifuge.y);
    ctx.quadraticCurveTo(
      (centrifuge.x + drum.x) / 2,
      FLOOR_Y + 42,
      drum.x,
      drum.y
    );
    ctx.stroke();

    // Inner glaze/energy flow line
    ctx.strokeStyle = isRunning ? mode.flowColor : 'rgba(217, 203, 184, 0.22)';
    ctx.lineWidth = 2.5;
    if (isRunning) {
      ctx.setLineDash([10, 10]);
      ctx.lineDashOffset = -elapsedTime * (centrifugeModeKey === 'BLEND' ? 75 : 40);
    }
    ctx.beginPath();
    ctx.moveTo(centrifuge.x, centrifuge.y);
    ctx.quadraticCurveTo(
      (centrifuge.x + drum.x) / 2,
      FLOOR_Y + 42,
      drum.x,
      drum.y
    );
    ctx.stroke();
    ctx.setLineDash([]);

    // Node connector ring on the drum
    ctx.fillStyle = isRunning ? mode.flowColor : '#8c6b58';
    ctx.beginPath();
    ctx.arc(drum.x, drum.y, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // Level 2+: Connect advanced centrifuge nodes to their assigned density drums
  if (level >= 2) {
    for (const node of advancedCentrifugeNodes) {
      for (const idx of node.drumIndices) {
        const drum = densityDrums[idx];
        if (!drum) continue;
        ctx.save();
        ctx.strokeStyle = isRunning ? mode.flowColor : 'rgba(217, 203, 184, 0.22)';
        ctx.lineWidth = 2;
        if (isRunning) {
          ctx.setLineDash([8, 8]);
          ctx.lineDashOffset = -elapsedTime * (centrifugeModeKey === 'BLEND' ? 85 : 50);
        }
        ctx.beginPath();
        ctx.moveTo(node.x, node.y);
        ctx.lineTo(drum.x, drum.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    }
  }
}

function drawCentrifuge(obj) {
  const mode = CENTRIFUGE_MODES[centrifugeModeKey];
  ctx.save();
  ctx.translate(obj.x, obj.y);

  // Pedestal base
  ctx.fillStyle = '#5c3c2e';
  ctx.fillRect(-22, 4, 44, 16);

  // Active mode glow ring
  if (obj.active) {
    ctx.strokeStyle = mode.glowColor;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Spinning ceramic wheel
  ctx.rotate(obj.rotation);
  ctx.fillStyle = obj.active ? mode.flowColor : '#8c6b58';
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#d9cbb8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-18, 0);
  ctx.lineTo(18, 0);
  ctx.moveTo(0, -18);
  ctx.lineTo(0, 18);
  ctx.stroke();

  ctx.restore();
}

function drawInteractionUI() {
  // Click-to-move target indicator
  if (moveTarget) {
    ctx.strokeStyle = 'rgba(217, 203, 184, 0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(moveTarget.x, moveTarget.y, 8, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Highlight hovered or nearby interactable
  const activeObj = getNearestInteractable() || getHoveredInteractable();
  if (activeObj) {
    ctx.fillStyle = 'rgba(20, 12, 9, 0.8)';
    ctx.fillRect(activeObj.x - 78, activeObj.y - 52, 156, 24);
    ctx.strokeStyle = '#c87d55';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(activeObj.x - 78, activeObj.y - 52, 156, 24);

    ctx.fillStyle = '#e4e4ec';
    ctx.font = '12px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`[E] / Click: ${activeObj.label}`, activeObj.x, activeObj.y - 40);
  }

  // Interaction feedback toast
  if (interactionMessageTimer > 0) {
    ctx.fillStyle = 'rgba(20, 12, 9, 0.85)';
    ctx.fillRect(CANVAS_WIDTH / 2 - 120, 16, 240, 28);
    ctx.fillStyle = '#ffd082';
    ctx.font = '14px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(interactionMessage, CANVAS_WIDTH / 2, 30);
  }

  // Top-left HUD: Level, Centrifuge mode, centrifuge rotation speed & drum speed
  const mode = CENTRIFUGE_MODES[centrifugeModeKey];
  const centrifuge = interactiveObjects.find((o) => o.id === 'centrifuge');
  const centrifugeSpeed = centrifuge && centrifuge.active ? mode.spinSpeed : 0;

  ctx.fillStyle = 'rgba(20, 12, 9, 0.82)';
  ctx.fillRect(14, 14, 265, 68);
  ctx.strokeStyle = mode.flowColor;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(14, 14, 265, 68);

  ctx.fillStyle = '#ffd082';
  ctx.font = 'bold 12px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`Level ${level}  |  Mode: ${mode.name} [M]`, 24, 28);

  ctx.fillStyle = '#e4e4ec';
  ctx.font = '12px system-ui, -apple-system, sans-serif';
  ctx.fillText(`Centrifuge Speed: ${centrifugeSpeed.toFixed(1)} rad/s`, 24, 48);

  const dirLabel = drumRotationDir === 1 ? 'CW' : 'CCW';
  ctx.fillText(`Drum Speed: ${drumRotationSpeed.toFixed(1)} rad/s (${dirLabel}) [-/+] [Q]`, 24, 68);

  // Top-right HUD: Player Score & Collected Ore Count
  const totalCollected = collectedLightweight + collectedHeavyweight;
  ctx.fillStyle = 'rgba(20, 12, 9, 0.82)';
  ctx.fillRect(CANVAS_WIDTH - 204, 14, 190, 68);
  ctx.strokeStyle = '#d9cbb8';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(CANVAS_WIDTH - 204, 14, 190, 68);

  ctx.fillStyle = '#ffd082';
  ctx.font = 'bold 13px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`Score: ${score}`, CANVAS_WIDTH - 109, 28);

  ctx.fillStyle = '#e4e4ec';
  ctx.font = '12px system-ui, -apple-system, sans-serif';
  ctx.fillText(`Collected Ores: ${totalCollected}`, CANVAS_WIDTH - 109, 48);
  ctx.font = '11px system-ui, -apple-system, sans-serif';
  // Introduction Kiln Chamber banner
  if (introBannerTimer > 0) {
    ctx.fillStyle = 'rgba(20, 12, 9, 0.85)';
    ctx.fillRect(CANVAS_WIDTH / 2 - 170, 96, 340, 36);
    ctx.strokeStyle = '#c87d55';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(CANVAS_WIDTH / 2 - 170, 96, 340, 36);
    ctx.fillStyle = '#ffd082';
    ctx.font = 'bold 14px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const chamberTitle = level >= 2 ? 'Advanced Pottery Kiln Chamber' : 'Introduction Kiln Chamber';
    ctx.fillText(chamberTitle, CANVAS_WIDTH / 2, 114);
  }

  // Bottom-center guided tutorial prompt
  const totalCollectedNow = collectedLightweight + collectedHeavyweight;
  let tutorialText = '';
  if (tutorialStep === 'rotate') {
    tutorialText = 'Step 1: Rotate density drums — press [-/+], Scroll, or [Q] / Click drum';
  } else if (tutorialStep === 'separate') {
    tutorialText = 'Step 2: Start Centrifuge ([E] / Click) in Separate mode [M]';
  } else if (tutorialStep === 'collect') {
    tutorialText = `Step 3: Collect required ores (${Math.min(totalCollectedNow, REQUIRED_ORES)}/${REQUIRED_ORES}) in LIGHT & HEAVY rings`;
  } else if (level >= 2 && !levelComplete) {
    tutorialText = `Level 2: Reposition & separate ores (${Math.min(totalCollectedNow, REQUIRED_ORES)}/${REQUIRED_ORES}) | Hazard Limit: ${Math.ceil(level2HazardTimer)}s`;
  } else {
    tutorialText = 'Chamber Complete! All required ores collected.';
  }

  ctx.fillStyle = 'rgba(20, 12, 9, 0.84)';
  ctx.fillRect(CANVAS_WIDTH / 2 - 260, CANVAS_HEIGHT - 38, 520, 26);
  ctx.strokeStyle = tutorialStep === 'complete' ? '#5f9e8f' : '#c87d55';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(CANVAS_WIDTH / 2 - 260, CANVAS_HEIGHT - 38, 520, 26);
  ctx.fillStyle = tutorialStep === 'complete' ? '#9be0ce' : '#e4e4ec';
  ctx.font = '12px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(tutorialText, CANVAS_WIDTH / 2, CANVAS_HEIGHT - 25);

  // Level completion modal with "Continue to Level 2" button
  if (levelComplete) {
    ctx.fillStyle = 'rgba(12, 8, 6, 0.72)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    const boxW = 380;
    const boxH = 160;
    const boxX = CANVAS_WIDTH / 2 - boxW / 2;
    const boxY = CANVAS_HEIGHT / 2 - boxH / 2;

    ctx.fillStyle = '#241915';
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.strokeStyle = '#5f9e8f';
    ctx.lineWidth = 2;
    ctx.strokeRect(boxX, boxY, boxW, boxH);

    ctx.fillStyle = '#ffd082';
    ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
    ctx.fillText(`Level ${level} Complete!`, CANVAS_WIDTH / 2, boxY + 36);

    ctx.fillStyle = '#e4e4ec';
    ctx.font = '13px system-ui, -apple-system, sans-serif';
    ctx.fillText('All required ores separated and collected!', CANVAS_WIDTH / 2, boxY + 68);

    const b = continueButtonRect;
    const isHovered =
      mouse.x >= b.x && mouse.x <= b.x + b.width &&
      mouse.y >= b.y && mouse.y <= b.y + b.height;

    ctx.fillStyle = isHovered ? '#72b5a4' : '#5f9e8f';
    ctx.fillRect(b.x, b.y, b.width, b.height);
    ctx.strokeStyle = '#d9cbb8';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(b.x, b.y, b.width, b.height);

    ctx.fillStyle = '#121216';
    ctx.font = 'bold 14px system-ui, -apple-system, sans-serif';
    ctx.fillText('Continue to Level 2', CANVAS_WIDTH / 2, b.y + b.height / 2);
  }

  // Win & Game Over screens
  if (gameState === 'won' || gameState === 'gameover') {
    ctx.fillStyle = 'rgba(12, 8, 6, 0.8)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    const boxW = 400;
    const boxH = 180;
    const boxX = CANVAS_WIDTH / 2 - boxW / 2;
    const boxY = CANVAS_HEIGHT / 2 - boxH / 2;
    const isWin = gameState === 'won';

    ctx.fillStyle = '#241915';
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.strokeStyle = isWin ? '#5f9e8f' : '#e06024';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(boxX, boxY, boxW, boxH);

    ctx.fillStyle = isWin ? '#9be0ce' : '#ff8a50';
    ctx.font = 'bold 22px system-ui, -apple-system, sans-serif';
    ctx.fillText(isWin ? 'You Win!' : 'Game Over', CANVAS_WIDTH / 2, boxY + 38);

    ctx.fillStyle = '#e4e4ec';
    ctx.font = '13px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      isWin ? 'Both kiln chambers mastered!' : 'Hazards overwhelmed the chamber!',
      CANVAS_WIDTH / 2,
      boxY + 70
    );
    ctx.fillStyle = '#ffd082';
    ctx.fillText(`Final Score: ${score}`, CANVAS_WIDTH / 2, boxY + 95);

    const b = restartButtonRect;
    const isHovered =
      mouse.x >= b.x && mouse.x <= b.x + b.width &&
      mouse.y >= b.y && mouse.y <= b.y + b.height;

    ctx.fillStyle = isHovered ? '#d9cbb8' : '#c87d55';
    ctx.fillRect(b.x, b.y, b.width, b.height);
    ctx.fillStyle = '#121216';
    ctx.font = 'bold 14px system-ui, -apple-system, sans-serif';
    ctx.fillText(isWin ? 'Play Again' : 'Retry', CANVAS_WIDTH / 2, b.y + b.height / 2);
  }
}

function updateWindGust(deltaTime) {
  if (windGust.active) {
    windGust.activeTimer -= deltaTime;
    if (windGust.activeTimer <= 0) {
      windGust.active = false;
      windGust.cooldownTimer = 7.5;
    }
  } else {
    windGust.cooldownTimer -= deltaTime;
    if (windGust.cooldownTimer <= 0) {
      windGust.active = true;
      windGust.activeTimer = 3.0;
      windGust.direction = Math.random() < 0.5 ? -1 : 1;
      showMessage(`Wind Gust! (${windGust.direction === 1 ? '→ Right' : '← Left'})`);
      playTone(180, 0.28, 'triangle', 0.06);
    }
  }
}

function drawWindIndicators() {
  if (!windGust.active) return;

  ctx.save();
  // Animated wind streaks across the chamber
  ctx.strokeStyle = 'rgba(217, 240, 255, 0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const baseY = 260 + i * 48;
    const offset = ((elapsedTime * 260 * windGust.direction) % CANVAS_WIDTH + CANVAS_WIDTH) % CANVAS_WIDTH;
    ctx.beginPath();
    ctx.moveTo(offset, baseY);
    ctx.lineTo(offset + 45 * windGust.direction, baseY);
    ctx.stroke();
  }

  // Wind direction badge at top-center
  const arrow = windGust.direction === 1 ? '→→→' : '←←←';
  ctx.fillStyle = 'rgba(20, 12, 9, 0.85)';
  ctx.fillRect(CANVAS_WIDTH / 2 - 90, 52, 180, 26);
  ctx.strokeStyle = '#d9f0ff';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(CANVAS_WIDTH / 2 - 90, 52, 180, 26);
  ctx.fillStyle = '#d9f0ff';
  ctx.font = 'bold 12px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`WIND GUST ${arrow}`, CANVAS_WIDTH / 2, 65);
  ctx.restore();
}

function updateOres(deltaTime) {
  const centrifuge = interactiveObjects.find((o) => o.id === 'centrifuge');
  if (!centrifuge || !centrifuge.active) return;

  for (const token of oreTokens) {
    const drum = densityDrums[token.drumIndex];
    if (!drum) continue;

    if (token.state === 'orbiting') {
      const speedMultiplier = level >= 2 ? 1.35 : 1.0;
      const weightFactor = (token.type.weight === 'lightweight' ? 1.25 : 0.75) * speedMultiplier;
      token.orbitAngle += drumRotationSpeed * drumRotationDir * weightFactor * deltaTime;
      token.x = drum.x + Math.cos(token.orbitAngle) * token.orbitRadius;
      token.y = drum.y + Math.sin(token.orbitAngle) * token.orbitRadius;

      if (centrifugeModeKey === 'SEPARATE' && drumRotationSpeed > 0) {
        token.orbitTimer += deltaTime;
        if (token.orbitTimer >= 2.0) {
          token.state = 'separating';
        }
      }
    } else if (token.state === 'separating') {
      const targetRing = collectorRings.find(
        (r) => r.targetWeight === token.type.weight
      );
      if (targetRing) {
        const dx = targetRing.x - token.x;
        const dy = targetRing.y - token.y;
        const dist = Math.hypot(dx, dy);
        const speed = token.type.weight === 'lightweight' ? 160 : 120;

        const hitRing = collectorRings.find(
          (r) => Math.hypot(r.x - token.x, r.y - token.y) <= r.radius * 0.6
        );
        if (hitRing) {
          if (token.type.weight === hitRing.targetWeight) {
            score += 10;
            if (token.type.weight === 'lightweight') {
              collectedLightweight += 1;
            } else {
              collectedHeavyweight += 1;
            }
            const newLevel = Math.floor((collectedLightweight + collectedHeavyweight) / 5) + 1;
            if (newLevel > level) {
              level = newLevel;
              showMessage(`Level Up! Reached Level ${level}`);
              playTone(660, 0.22, 'sine', 0.1);
            } else {
              showMessage(`Collected ${token.type.name}! (+10 pts)`);
              playTone(520, 0.15, 'sine', 0.08);
            }
            spawnCollectionEffect(hitRing.x, hitRing.y, hitRing.color, '+10');
          } else {
            score = Math.max(0, score - 5);
            showMessage(`Wrong ring for ${token.type.name}! (-5 pts)`);
            playTone(150, 0.2, 'sawtooth', 0.06);
          }
          // Reset ore token back to drum orbit
          token.state = 'orbiting';
          token.orbitTimer = 0;
          token.x = drum.x + Math.cos(token.orbitAngle) * token.orbitRadius;
          token.y = drum.y + Math.sin(token.orbitAngle) * token.orbitRadius;
        } else {
          token.x += (dx / dist) * speed * deltaTime;
          token.y += (dy / dist) * speed * deltaTime;
        }
      }
    }

    // Push lightweight ore tokens toward ledges during an active wind gust
    if (windGust.active && token.type.weight === 'lightweight') {
      token.x += windGust.direction * windGust.strength * deltaTime;
      token.x = Math.max(24, Math.min(CANVAS_WIDTH - 24, token.x));
    }
  }

  checkOreCollisions();
}

function checkOreCollisions() {
  // Ore-to-ore collision detection & separation
  for (let i = 0; i < oreTokens.length; i++) {
    for (let j = i + 1; j < oreTokens.length; j++) {
      const a = oreTokens[i];
      const b = oreTokens[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = a.type.radius + b.type.radius;

      if (dist > 0 && dist < minDist) {
        const overlap = (minDist - dist) / 2;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * overlap;
        a.y -= ny * overlap;
        b.x += nx * overlap;
        b.y += ny * overlap;
      }
    }
  }

  // Ore-to-player basic collision detection
  const playerCenterY = player.y - player.height * 0.45;
  const playerRadius = 20;
  for (const token of oreTokens) {
    const dx = token.x - player.x;
    const dy = token.y - playerCenterY;
    const dist = Math.hypot(dx, dy);
    const minDist = playerRadius + token.type.radius;

    if (dist > 0 && dist < minDist) {
      const overlap = minDist - dist;
      token.x += (dx / dist) * overlap;
      token.y += (dy / dist) * overlap;
    }
  }
}

function update(deltaTime) {
  elapsedTime += deltaTime;
  updateEmbers(deltaTime);

  if (gameState !== 'playing' || levelComplete) {
    if (interactionMessageTimer > 0) {
      interactionMessageTimer = Math.max(0, interactionMessageTimer - deltaTime);
    }
    return;
  }

  updatePlayer(deltaTime);
  updateWindGust(deltaTime);
  updateThermalCracks(deltaTime);
  updateOres(deltaTime);

  const centrifuge = interactiveObjects.find((o) => o.id === 'centrifuge');
  const mode = CENTRIFUGE_MODES[centrifugeModeKey];
  if (centrifuge && centrifuge.active) {
    centrifuge.rotation += mode.spinSpeed * deltaTime;
    if (level >= 2) {
      for (const node of advancedCentrifugeNodes) {
        node.rotation += mode.spinSpeed * 1.15 * deltaTime;
      }
    }
  }
  for (const drum of densityDrums) {
    drum.rotation += drumRotationSpeed * drumRotationDir * deltaTime;
  }

  // Drum rotation sound pulse when drums are spinning
  if (drumRotationSpeed > 0 && gameState === 'playing') {
    drumSoundTimer -= deltaTime;
    if (drumSoundTimer <= 0) {
      playTone(90 + drumRotationSpeed * 12, 0.06, 'triangle', 0.025);
      drumSoundTimer = Math.max(0.18, 0.65 - drumRotationSpeed * 0.045);
    }
  }

  // Update visual collection effects
  for (let i = collectionEffects.length - 1; i >= 0; i--) {
    const fx = collectionEffects[i];
    fx.radius += 45 * deltaTime;
    fx.y -= 18 * deltaTime;
    fx.alpha -= 1.6 * deltaTime;
    if (fx.alpha <= 0) {
      collectionEffects.splice(i, 1);
    }
  }
  if (interactionMessageTimer > 0) {
    interactionMessageTimer = Math.max(0, interactionMessageTimer - deltaTime);
  }
  if (introBannerTimer > 0) {
    introBannerTimer = Math.max(0, introBannerTimer - deltaTime);
  }

  // Advance guided tutorial steps
  const totalCollectedNow = collectedLightweight + collectedHeavyweight;
  if (tutorialStep === 'rotate' && hasRotatedDrums) {
    tutorialStep = 'separate';
  } else if (tutorialStep === 'separate' && centrifuge && centrifuge.active && centrifugeModeKey === 'SEPARATE') {
    tutorialStep = 'collect';
  } else if (tutorialStep === 'collect' && totalCollectedNow >= REQUIRED_ORES) {
    tutorialStep = 'complete';
    levelComplete = true;
    showMessage('All required ores collected!');
  } else if (level >= 2 && !levelComplete && gameState === 'playing') {
    level2HazardTimer = Math.max(0, level2HazardTimer - deltaTime);
    if (totalCollectedNow >= REQUIRED_ORES) {
      gameState = 'won';
      showMessage('You Win! Both levels completed!');
    } else if (level2HazardTimer <= 0) {
      gameState = 'gameover';
      showMessage('Game Over! Hazards overwhelmed the stage.');
    }
  }
}

function render() {
  ctx.fillStyle = BACKGROUND_COLOR;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  const glowPulse = Math.sin(elapsedTime * 3.2) * 0.5 + 0.5;
  const leftKiln = interactiveObjects.find((o) => o.id === 'left-kiln');
  const rightKiln = interactiveObjects.find((o) => o.id === 'right-kiln');
  const centrifuge = interactiveObjects.find((o) => o.id === 'centrifuge');

  drawWalls();
  drawKilnChamber(160, FLOOR_Y, 130, 210, leftKiln && leftKiln.active ? glowPulse : -0.6);
  drawKilnChamber(640, FLOOR_Y, 130, 210, rightKiln && rightKiln.active ? glowPulse : -0.6);
  drawDensityDrums();
  drawKilnDecorations();
  drawFloor();
  drawThermalCracks();
  drawCollectorRings();
  if (centrifuge) {
    drawCentrifugeConnections(centrifuge);
    drawCentrifuge(centrifuge);
    if (level >= 2) {
      for (const node of advancedCentrifugeNodes) {
        drawCentrifuge({ ...node, active: centrifuge.active });
      }
    }
  }
  drawOreTokens();
  drawPlayer();
  drawEmbers();
  drawWindIndicators();
  for (const fx of collectionEffects) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, fx.alpha);
    ctx.strokeStyle = fx.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(fx.x, fx.y, fx.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd082';
    ctx.font = 'bold 14px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(fx.text, fx.x, fx.y - fx.radius * 0.6);
    ctx.restore();
  }
  drawInteractionUI();
}

function gameLoop(timestamp) {
  const deltaTime = Math.min(0.05, (timestamp - lastTime) / 1000);
  lastTime = timestamp;

  update(deltaTime);
  render();

  requestAnimationFrame(gameLoop);
}

function init() {
  requestAnimationFrame((timestamp) => {
    lastTime = timestamp;
    gameLoop(timestamp);
  });
}

init();
