import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// ---------------------------------------------------------------------------
// DOM References
// ---------------------------------------------------------------------------
const canvas = document.getElementById('game-canvas');
const loadingScreen = document.getElementById('loading-screen');
const loadBar = document.getElementById('load-bar');
const loadStatus = document.getElementById('load-status');
const titleScreen = document.getElementById('title-screen');
const btnPlay = document.getElementById('btn-play');
const hud = document.getElementById('hud');
const zoneLabel = document.getElementById('zone-label');
const modeChip = document.getElementById('mode-chip');
const discoveryPill = document.getElementById('discovery-pill');
const btnMode = document.getElementById('btn-mode');
const btnTime = document.getElementById('btn-time');
const btnPlaces = document.getElementById('btn-places');
const btnTouch = document.getElementById('btn-touch');
const crosshair = document.getElementById('crosshair');
const toastBanner = document.getElementById('toast-banner');
const toastTitle = document.getElementById('toast-title');
const toastSub = document.getElementById('toast-sub');
const minimapWrap = document.getElementById('minimap-wrap');
const minimapCanvas = document.getElementById('minimap');
const minimapCtx = minimapCanvas.getContext('2d');
const minimapTag = document.getElementById('minimap-tag');
const placesDrawer = document.getElementById('places-drawer');
const placesList = document.getElementById('places-list');
const btnClosePlaces = document.getElementById('btn-close-places');
const touchUi = document.getElementById('touch-ui');
const joyZone = document.getElementById('joy-zone');
const joyKnob = document.getElementById('joy-knob');
const btnUp = document.getElementById('t-up');
const btnDown = document.getElementById('t-down');

// ---------------------------------------------------------------------------
// Lighting / Time-of-Day Presets
// ---------------------------------------------------------------------------
const TIME_PRESETS = [
  {
    id: 'morning',
    label: '☀ MORNING',
    sky: 0x7fb4e6,
    fog: 0xaacae8,
    fogDensity: 0.00145,
    sunColor: 0xfff3de,
    sunIntensity: 2.85,
    sunPos: [190, 175, -130],
    hemiSky: 0x99ccff,
    hemiGround: 0x565249,
    hemiIntensity: 1.05,
    exposure: 1.08,
    emissiveBoost: 0.7,
    waterColor: 0x0b2c38,
  },
  {
    id: 'golden',
    label: '🌇 GOLDEN',
    sky: 0xe39b66,
    fog: 0xdca178,
    fogDensity: 0.00175,
    sunColor: 0xffb36c,
    sunIntensity: 3.1,
    sunPos: [-240, 82, 130],
    hemiSky: 0xffc69c,
    hemiGround: 0x45352d,
    hemiIntensity: 0.88,
    exposure: 1.05,
    emissiveBoost: 1.15,
    waterColor: 0x162b33,
  },
  {
    id: 'overcast',
    label: '☁ OVERCAST',
    sky: 0xb0bcc6,
    fog: 0xb7c2cb,
    fogDensity: 0.00215,
    sunColor: 0xe6edf5,
    sunIntensity: 1.15,
    sunPos: [110, 210, 90],
    hemiSky: 0xd6dfe8,
    hemiGround: 0x626669,
    hemiIntensity: 1.55,
    exposure: 1.0,
    emissiveBoost: 0.9,
    waterColor: 0x1d2d34,
  },
  {
    id: 'night',
    label: '🌙 NIGHT',
    sky: 0x0b1526,
    fog: 0x0f1c31,
    fogDensity: 0.0021,
    sunColor: 0x7ba8e8,
    sunIntensity: 0.65,
    sunPos: [-120, 160, 110],
    hemiSky: 0x3b5880,
    hemiGround: 0x201d1c,
    hemiIntensity: 0.62,
    exposure: 1.18,
    emissiveBoost: 3.6,
    waterColor: 0x050e17,
  },
];

// ---------------------------------------------------------------------------
// Three.js Setup
// ---------------------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = TIME_PRESETS[0].exposure;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(TIME_PRESETS[0].sky);
scene.fog = new THREE.FogExp2(TIME_PRESETS[0].fog, TIME_PRESETS[0].fogDensity);

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.2, 1800);
camera.rotation.order = 'YXZ';

const hemiLight = new THREE.HemisphereLight(0x99ccff, 0x565249, 1.05);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff3de, 2.85);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 10;
sunLight.shadow.camera.far = 520;
const shadowHalf = 135;
sunLight.shadow.camera.left = -shadowHalf;
sunLight.shadow.camera.right = shadowHalf;
sunLight.shadow.camera.top = shadowHalf;
sunLight.shadow.camera.bottom = -shadowHalf;
sunLight.shadow.bias = -0.0005;
sunLight.shadow.normalBias = 0.05;
scene.add(sunLight);
scene.add(sunLight.target);

// Subtle atmospheric sky dome gradient
const skyGeo = new THREE.SphereGeometry(1200, 24, 16);
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: {
    topColor: { value: new THREE.Color(0x2f6cb0) },
    horizonColor: { value: new THREE.Color(0xbad4ed) },
    bottomColor: { value: new THREE.Color(0x708496) },
  },
  vertexShader: `
    varying vec3 vWorldPosition;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPosition = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    uniform vec3 topColor;
    uniform vec3 horizonColor;
    uniform vec3 bottomColor;
    varying vec3 vWorldPosition;
    void main() {
      float h = normalize(vWorldPosition).y;
      vec3 col = h >= 0.0
        ? mix(horizonColor, topColor, pow(h, 0.55))
        : mix(horizonColor, bottomColor, pow(-h, 0.6));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const skyDome = new THREE.Mesh(skyGeo, skyMat);
scene.add(skyDome);

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------
let walkData = null;
let loadedEmissives = [];
let waterMaterials = [];
let state = 'loading'; // 'loading' | 'title' | 'playing'
let timeIdx = 0;
let mode = 'walk'; // 'walk' | 'fly'
let playerPos = new THREE.Vector3(-25.5, 6.44, 88.0);
let yaw = -0.10;
let pitch = 0.14;
let velY = 0;
let onGround = true;
let walkBobPhase = 0;
let orbitAngle = 0.65;
let visited = new Set();
let discoverableCount = 7;
let minimapMode = 'sat';
let minimapImgSat = null;
let minimapImgOsm = null;
let toastTimer = null;

// Input state
const keys = {};
let isDragging = false;
let lastPointerX = 0;
let lastPointerY = 0;
let joyActive = false;
let joyId = null;
let joyVec = { x: 0, y: 0 };
let touchUp = false;
let touchDown = false;
let touchLookId = null;
let touchLookLastX = 0;
let touchLookLastY = 0;

// ---------------------------------------------------------------------------
// Time-of-Day Switching
// ---------------------------------------------------------------------------
function applyTimePreset(idx) {
  timeIdx = (idx + TIME_PRESETS.length) % TIME_PRESETS.length;
  const p = TIME_PRESETS[timeIdx];
  btnTime.textContent = p.label;
  scene.background.setHex(p.sky);
  scene.fog.color.setHex(p.fog);
  scene.fog.density = p.fogDensity;

  sunLight.color.setHex(p.sunColor);
  sunLight.intensity = p.sunIntensity;
  hemiLight.color.setHex(p.hemiSky);
  hemiLight.groundColor.setHex(p.hemiGround);
  hemiLight.intensity = p.hemiIntensity;
  renderer.toneMappingExposure = p.exposure;

  const horizon = new THREE.Color(p.fog);
  const top = new THREE.Color(p.sky).multiplyScalar(p.id === 'night' ? 0.55 : 0.72);
  skyMat.uniforms.horizonColor.value.copy(horizon);
  skyMat.uniforms.topColor.value.copy(top);
  skyMat.uniforms.bottomColor.value.copy(horizon).multiplyScalar(0.5);

  for (const m of loadedEmissives) {
    m.emissiveIntensity = p.emissiveBoost;
  }
  for (const wm of waterMaterials) {
    wm.color.setHex(p.waterColor);
    wm.roughness = p.id === 'night' ? 0.04 : 0.08;
  }
}

// ---------------------------------------------------------------------------
// Geometry Collision (2D Circle vs OSM Polygon Walls + Canal Quays)
// ---------------------------------------------------------------------------
function pointInPoly(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], zi = poly[i][1];
    const xj = poly[j][0], zj = poly[j][1];
    if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / ((zj - zi) + 1e-12) + xi)) {
      inside = !inside;
    }
  }
  return inside;
}

function isBlockedWalk(x, z, radius = 0.65) {
  if (!walkData) return false;
  const b = walkData.bounds;
  if (x < b.x_min + 2 || x > b.x_max - 2 || z < b.z_min + 2 || z > b.z_max - 2) {
    return true;
  }
  const offsets = [
    [0, 0], [radius, 0], [-radius, 0], [0, radius], [0, -radius],
  ];
  for (const c of walkData.colliders) {
    const a = c.aabb;
    if (x + radius < a[0] || x - radius > a[1] || z + radius < a[2] || z - radius > a[3]) continue;
    for (const [ox, oz] of offsets) {
      if (pointInPoly(x + ox, z + oz, c.poly)) return true;
    }
  }
  for (const w of walkData.water_zones) {
    const a = w.aabb;
    if (x + radius < a[0] || x - radius > a[1] || z + radius < a[2] || z - radius > a[3]) continue;
    for (const [ox, oz] of offsets) {
      if (pointInPoly(x + ox, z + oz, w.poly)) return true;
    }
  }
  return false;
}

// ---------------------------------------------------------------------------
// Landmarks, Discovery & Fast Travel
// ---------------------------------------------------------------------------
function showToast(title, sub) {
  toastTitle.textContent = title;
  toastSub.textContent = sub;
  toastBanner.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastBanner.classList.add('hidden'), 3600);
}

function markVisited(lm, silent = false) {
  if (!lm || !lm.discoverable) return;
  if (visited.has(lm.id)) return;
  visited.add(lm.id);
  discoveryPill.textContent = `DISCOVERED ${visited.size} / ${discoverableCount}`;
  if (!silent) {
    showToast(`DISCOVERED: ${lm.title.toUpperCase()}`, lm.subtitle);
  }
  renderPlacesList();
}

function setMode(nextMode) {
  mode = nextMode;
  if (mode === 'walk') {
    btnMode.textContent = '✈ FLY';
    btnMode.classList.remove('active');
    const minEye = walkData ? walkData.ground_y + walkData.eye_height : 6.44;
    if (playerPos.y < minEye || playerPos.y > minEye + 25) {
      playerPos.y = minEye;
    }
    velY = 0;
    // Gently push out if currently inside a wall/water when switching from fly->walk
    if (isBlockedWalk(playerPos.x, playerPos.z, 0.5)) {
      const lm = walkData.landmarks[0];
      playerPos.set(lm.pos[0], lm.pos[1], lm.pos[2]);
    }
  } else {
    btnMode.textContent = '🚶 WALK';
    btnMode.classList.add('active');
    if (playerPos.y < 14) playerPos.y = Math.max(playerPos.y + 8, 16);
  }
}

function teleportTo(lm) {
  playerPos.set(lm.pos[0], lm.pos[1], lm.pos[2]);
  yaw = lm.yaw;
  pitch = lm.pitch;
  velY = 0;
  onGround = true;
  setMode(lm.mode || 'walk');
  zoneLabel.textContent = lm.title.toUpperCase();
  markVisited(lm, false);
  placesDrawer.classList.add('hidden');
}

function renderPlacesList() {
  if (!walkData) return;
  placesList.innerHTML = '';
  for (const lm of walkData.landmarks) {
    const btn = document.createElement('button');
    btn.className = 'place-item';
    const isVis = visited.has(lm.id);
    const badgeTxt = lm.mode === 'fly' ? 'DRONE' : (isVis ? '✓ VISITED' : 'JUMP');
    btn.innerHTML = `
      <div>
        <div class="place-name">${lm.title}</div>
        <div class="place-sub">${lm.subtitle}</div>
      </div>
      <span class="place-badge ${isVis ? 'visited' : ''}">${badgeTxt}</span>
    `;
    btn.addEventListener('click', () => teleportTo(lm));
    placesList.appendChild(btn);
  }
}

// ---------------------------------------------------------------------------
// Minimap Renderer
// ---------------------------------------------------------------------------
function drawMinimap() {
  if (!walkData) return;
  const ctx = minimapCtx;
  const w = minimapCanvas.width;
  const h = minimapCanvas.height;
  ctx.clearRect(0, 0, w, h);

  const img = minimapMode === 'sat' ? minimapImgSat : minimapImgOsm;
  if (img && img.complete && img.naturalWidth > 0) {
    ctx.drawImage(img, 0, 0, w, h);
  } else {
    ctx.fillStyle = '#182430';
    ctx.fillRect(0, 0, w, h);
  }

  const b = walkData.bounds;
  const toPx = (x, z) => [
    ((x - b.x_min) / (b.x_max - b.x_min)) * w,
    ((z - b.z_min) / (b.z_max - b.z_min)) * h,
  ];

  // Landmarks pins
  for (const lm of walkData.landmarks) {
    if (!lm.discoverable) continue;
    const [px, py] = toPx(lm.pos[0], lm.pos[2]);
    ctx.beginPath();
    ctx.arc(px, py, 3.6, 0, Math.PI * 2);
    ctx.fillStyle = visited.has(lm.id) ? '#f2b134' : '#4cd4f7';
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = '#09121a';
    ctx.stroke();
  }

  // Player cone + dot (forward vector = -sin(yaw), -cos(yaw))
  const [px, py] = toPx(playerPos.x, playerPos.z);
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  const ang = Math.atan2(fz, fx);

  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.arc(px, py, 22, ang - 0.52, ang + 0.52);
  ctx.closePath();
  ctx.fillStyle = 'rgba(44, 177, 120, 0.34)';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(px, py, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#2cb178';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
}

// ---------------------------------------------------------------------------
// Input Handlers
// ---------------------------------------------------------------------------
window.addEventListener('keydown', (e) => {
  const code = e.code;
  keys[code] = true;

  if (state === 'title' && (code === 'Space' || code === 'Enter')) {
    e.preventDefault();
    enterDublin();
    return;
  }
  if (state !== 'playing') return;

  if (code === 'KeyV') setMode(mode === 'walk' ? 'fly' : 'walk');
  else if (code === 'KeyT') applyTimePreset(timeIdx + 1);
  else if (code === 'KeyF') placesDrawer.classList.toggle('hidden');
  else if (code === 'KeyM') touchUi.classList.toggle('hidden');
  else if (code === 'Escape') placesDrawer.classList.add('hidden');
});

window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

canvas.addEventListener('mousedown', (e) => {
  if (state !== 'playing') return;
  if (e.button === 0) {
    isDragging = true;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
  }
});

canvas.addEventListener('dblclick', () => {
  if (state === 'playing' && canvas.requestPointerLock) {
    canvas.requestPointerLock();
  }
});

window.addEventListener('mouseup', () => { isDragging = false; });

window.addEventListener('mousemove', (e) => {
  if (state !== 'playing') return;
  if (document.pointerLockElement === canvas) {
    yaw -= e.movementX * 0.0024;
    pitch = THREE.MathUtils.clamp(pitch - e.movementY * 0.0022, -1.42, 1.42);
  } else if (isDragging) {
    const dx = e.clientX - lastPointerX;
    const dy = e.clientY - lastPointerY;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
    yaw -= dx * 0.0042;
    pitch = THREE.MathUtils.clamp(pitch - dy * 0.0038, -1.42, 1.42);
  }
});

document.addEventListener('pointerlockchange', () => {
  crosshair.classList.toggle('hidden', document.pointerLockElement !== canvas);
});

// Touch look on right half of canvas
canvas.addEventListener('touchstart', (e) => {
  if (state !== 'playing') return;
  for (const t of e.changedTouches) {
    if (touchLookId === null) {
      touchLookId = t.identifier;
      touchLookLastX = t.clientX;
      touchLookLastY = t.clientY;
    }
  }
}, { passive: true });

canvas.addEventListener('touchmove', (e) => {
  if (state !== 'playing') return;
  for (const t of e.changedTouches) {
    if (t.identifier === touchLookId) {
      const dx = t.clientX - touchLookLastX;
      const dy = t.clientY - touchLookLastY;
      touchLookLastX = t.clientX;
      touchLookLastY = t.clientY;
      yaw -= dx * 0.0052;
      pitch = THREE.MathUtils.clamp(pitch - dy * 0.0045, -1.38, 1.38);
    }
  }
}, { passive: true });

const endTouchLook = (e) => {
  for (const t of e.changedTouches) {
    if (t.identifier === touchLookId) touchLookId = null;
  }
};
canvas.addEventListener('touchend', endTouchLook, { passive: true });
canvas.addEventListener('touchcancel', endTouchLook, { passive: true });

// Virtual joystick
function updateJoy(clientX, clientY) {
  const rect = joyZone.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const maxR = 42;
  let dx = clientX - cx;
  let dy = clientY - cy;
  const d = Math.hypot(dx, dy);
  if (d > maxR) {
    dx = (dx / d) * maxR;
    dy = (dy / d) * maxR;
  }
  joyKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  joyVec.x = dx / maxR;
  joyVec.y = dy / maxR;
}

joyZone.addEventListener('touchstart', (e) => {
  e.stopPropagation();
  const t = e.changedTouches[0];
  joyActive = true;
  joyId = t.identifier;
  updateJoy(t.clientX, t.clientY);
}, { passive: false });

joyZone.addEventListener('touchmove', (e) => {
  e.preventDefault();
  e.stopPropagation();
  for (const t of e.changedTouches) {
    if (t.identifier === joyId) updateJoy(t.clientX, t.clientY);
  }
}, { passive: false });

const resetJoy = () => {
  joyActive = false;
  joyId = null;
  joyVec.x = 0;
  joyVec.y = 0;
  joyKnob.style.transform = 'translate(-50%, -50%)';
};
joyZone.addEventListener('touchend', resetJoy);
joyZone.addEventListener('touchcancel', resetJoy);

btnUp.addEventListener('touchstart', (e) => { e.preventDefault(); touchUp = true; });
btnUp.addEventListener('touchend', () => { touchUp = false; });
btnDown.addEventListener('touchstart', (e) => { e.preventDefault(); touchDown = true; });
btnDown.addEventListener('touchend', () => { touchDown = false; });

// UI buttons
btnPlay.addEventListener('click', enterDublin);
btnMode.addEventListener('click', () => setMode(mode === 'walk' ? 'fly' : 'walk'));
btnTime.addEventListener('click', () => applyTimePreset(timeIdx + 1));
btnPlaces.addEventListener('click', () => placesDrawer.classList.toggle('hidden'));
btnClosePlaces.addEventListener('click', () => placesDrawer.classList.add('hidden'));
btnTouch.addEventListener('click', () => touchUi.classList.toggle('hidden'));
minimapWrap.addEventListener('click', () => {
  minimapMode = minimapMode === 'sat' ? 'osm' : 'sat';
  minimapTag.textContent = minimapMode === 'sat' ? 'SAT' : 'MAP';
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function enterDublin() {
  state = 'playing';
  titleScreen.classList.add('hidden');
  hud.classList.remove('hidden');
  if (window.matchMedia('(pointer: coarse)').matches) {
    touchUi.classList.remove('hidden');
  }
  const spawn = walkData.landmarks[0];
  playerPos.set(spawn.pos[0], spawn.pos[1], spawn.pos[2]);
  yaw = spawn.yaw;
  pitch = spawn.pitch;
  setMode('walk');
  markVisited(spawn, false);
}

// ---------------------------------------------------------------------------
// Load Data & 3D City GLB
// ---------------------------------------------------------------------------
async function init() {
  try {
    loadStatus.textContent = 'Loading Dublin map data…';
    const resp = await fetch('./data/walk_data.json');
    if (!resp.ok) throw new Error(`walk_data.json HTTP ${resp.status}`);
    walkData = await resp.json();
    discoverableCount = walkData.landmarks.filter((l) => l.discoverable).length;
    discoveryPill.textContent = `DISCOVERED 0 / ${discoverableCount}`;
    renderPlacesList();

    minimapImgSat = new Image();
    minimapImgSat.src = './assets/maps/minimap_sat.jpg';
    minimapImgOsm = new Image();
    minimapImgOsm.src = './assets/maps/minimap_osm.jpg';

    const loader = new GLTFLoader();
    const tileUrl = walkData.tiles[0].url;

    const gltf = await new Promise((resolve, reject) => {
      loader.load(
        tileUrl,
        resolve,
        (xhr) => {
          if (xhr.lengthComputable && xhr.total > 0) {
            const pct = Math.min(99, Math.round((xhr.loaded / xhr.total) * 100));
            loadBar.style.width = `${pct}%`;
            const mb = (xhr.loaded / (1024 * 1024)).toFixed(1);
            const tot = (xhr.total / (1024 * 1024)).toFixed(1);
            loadStatus.textContent = `Streaming Google HQ & Grand Canal Dock… ${pct}% (${mb} / ${tot} MB)`;
          } else {
            loadStatus.textContent = `Streaming 3D city… ${(xhr.loaded / (1024 * 1024)).toFixed(1)} MB`;
          }
        },
        reject
      );
    });

    const city = gltf.scene;
    city.traverse((child) => {
      if (!child.isMesh) return;
      const nm = (child.name || '').toLowerCase();
      child.castShadow = !nm.includes('terrain') && !nm.includes('water') && !nm.includes('road') && !nm.includes('sidewalk') && !nm.includes('marking');
      child.receiveShadow = true;

      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const m of mats) {
        if (!m) continue;
        const mn = (m.name || '').toLowerCase();
        if (mn.includes('water') && !mn.includes('waterways')) {
          m.metalness = 0.28;
          m.roughness = 0.08;
          waterMaterials.push(m);
        } else if (mn.includes('skybridge_yellowglow') || mn.includes('lamp_bulb')) {
          m.emissiveIntensity = TIME_PRESETS[0].emissiveBoost;
          loadedEmissives.push(m);
        } else if (mn.includes('skybridge_tealglass')) {
          m.transparent = true;
          m.opacity = 0.62;
          m.depthWrite = false;
        }
      }
    });

    scene.add(city);
    applyTimePreset(0);

    loadBar.style.width = '100%';
    loadStatus.textContent = 'Ready!';
    setTimeout(() => {
      loadingScreen.classList.add('hidden');
      titleScreen.classList.remove('hidden');
      state = 'title';
    }, 220);
  } catch (err) {
    console.error(err);
    loadStatus.textContent = `Failed to load Dublin 3D: ${err.message}`;
  }
}

// ---------------------------------------------------------------------------
// Main Update Loop
// ---------------------------------------------------------------------------
const clock = new THREE.Clock();

function updateShadowFollow() {
  const p = TIME_PRESETS[timeIdx];
  const tx = playerPos.x;
  const tz = playerPos.z;
  sunLight.target.position.set(tx, 6, tz);
  sunLight.position.set(tx + p.sunPos[0] * 0.85, p.sunPos[1], tz + p.sunPos[2] * 0.85);
}

function updatePlayer(dt) {
  // Keyboard turn (handy on laptop trackpads)
  if (keys.KeyQ) yaw += 1.65 * dt;
  if (keys.KeyE) yaw -= 1.65 * dt;

  // Forward / Right vectors in XZ plane
  const fwdX = -Math.sin(yaw);
  const fwdZ = -Math.cos(yaw);
  const rightX = Math.cos(yaw);
  const rightZ = -Math.sin(yaw);

  let inFwd = 0;
  let inRight = 0;
  if (keys.KeyW || keys.ArrowUp) inFwd += 1;
  if (keys.KeyS || keys.ArrowDown) inFwd -= 1;
  if (keys.KeyD || keys.ArrowRight) inRight += 1;
  if (keys.KeyA || keys.ArrowLeft) inRight -= 1;

  if (joyActive) {
    inFwd -= joyVec.y;
    inRight += joyVec.x;
  }

  const moveLen = Math.hypot(inFwd, inRight);
  if (moveLen > 1) {
    inFwd /= moveLen;
    inRight /= moveLen;
  }

  const sprint = keys.ShiftLeft || keys.ShiftRight;
  if (mode === 'walk') {
    const speed = sprint ? 11.5 : 5.8;
    const dx = (fwdX * inFwd + rightX * inRight) * speed * dt;
    const dz = (fwdZ * inFwd + rightZ * inRight) * speed * dt;

    // Independent X / Z wall sliding
    if (!isBlockedWalk(playerPos.x + dx, playerPos.z)) playerPos.x += dx;
    if (!isBlockedWalk(playerPos.x, playerPos.z + dz)) playerPos.z += dz;

    const baseEye = walkData.ground_y + walkData.eye_height;
    if ((keys.Space || touchUp) && onGround) {
      velY = 6.2;
      onGround = false;
    }
    velY -= 16.5 * dt;
    playerPos.y += velY * dt;
    if (playerPos.y <= baseEye) {
      playerPos.y = baseEye;
      velY = 0;
      onGround = true;
    }

    // Subtle natural walk head-bob
    if (moveLen > 0.1 && onGround) {
      walkBobPhase += dt * (sprint ? 12.5 : 8.5);
    }
    const bobOffset = onGround ? Math.sin(walkBobPhase) * 0.045 * Math.min(1, moveLen) : 0;
    camera.position.set(playerPos.x, playerPos.y + bobOffset, playerPos.z);
    modeChip.textContent = `WALK • ${(playerPos.y - walkData.ground_y).toFixed(1)}m`;
  } else {
    // Free-flight drone mode
    const speed = sprint ? 42.0 : 20.0;
    const dx = (fwdX * inFwd + rightX * inRight) * speed * dt;
    const dz = (fwdZ * inFwd + rightZ * inRight) * speed * dt;
    playerPos.x = THREE.MathUtils.clamp(playerPos.x + dx, walkData.bounds.x_min - 90, walkData.bounds.x_max + 90);
    playerPos.z = THREE.MathUtils.clamp(playerPos.z + dz, walkData.bounds.z_min - 90, walkData.bounds.z_max + 90);

    let dy = 0;
    if (keys.Space || touchUp) dy += speed * 0.72 * dt;
    if (keys.KeyC || keys.ControlLeft || keys.ControlRight || touchDown) dy -= speed * 0.72 * dt;
    playerPos.y = THREE.MathUtils.clamp(playerPos.y + dy, 3.2, 290.0);

    camera.position.copy(playerPos);
    modeChip.textContent = `FLY • ${Math.max(0, playerPos.y - walkData.ground_y).toFixed(0)}m ALT`;
  }

  camera.rotation.set(pitch, yaw, 0, 'YXZ');

  // Nearest landmark detection & auto-discovery
  let nearest = null;
  let bestD = Infinity;
  for (const lm of walkData.landmarks) {
    if (!lm.discoverable) continue;
    const d = Math.hypot(playerPos.x - lm.pos[0], playerPos.z - lm.pos[2]);
    if (d < bestD) {
      bestD = d;
      nearest = lm;
    }
    if (mode === 'walk' && d <= lm.radius) {
      markVisited(lm, false);
    }
  }
  if (nearest && bestD < 85) {
    zoneLabel.textContent = nearest.title.toUpperCase();
  } else {
    zoneLabel.textContent = 'GRAND CANAL DOCK • DUBLIN 4';
  }
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, clock.getDelta());

  if (state === 'title') {
    orbitAngle += dt * 0.085;
    const rad = 215;
    camera.position.set(
      -25 + Math.cos(orbitAngle) * rad,
      118 + Math.sin(orbitAngle * 1.4) * 14,
      25 + Math.sin(orbitAngle) * rad
    );
    camera.lookAt(-28, 16, 15);
    skyDome.position.copy(camera.position);
    updateShadowFollow();
  } else if (state === 'playing' && walkData) {
    updatePlayer(dt);
    skyDome.position.copy(playerPos);
    updateShadowFollow();
    drawMinimap();
  }

  renderer.render(scene, camera);
}

init();
animate();
