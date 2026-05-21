// ============================================================
//  Sonsuz Şəhər Yolu  –  Three.js r128
//  Şəkilə əsasən: yol, binalar, ağaclar, şar fənərlər, sunset
// ============================================================

const ROAD_LENGTH = 700;
const ROAD_WIDTH  = 14;
const CAMERA_SPEED = 0.35;   // unit / frame
const CAMERA_Y    = 3.2;

// ── Mouse Look State ──────────────────────────────
const mouseLook = {
  yaw: 0,
  pitch: 0,
  sensitivity: 0.0018,
  maxPitch: Math.PI / 2.2,
  locked: false,
};

const overlay = document.getElementById('overlay');

// Overlay-ə klik → pointer lock istə
overlay.addEventListener('click', () => {
  renderer.domElement.requestPointerLock();
});

// Lock açıldı/qapandı
document.addEventListener('pointerlockchange', () => {
  mouseLook.locked =
    (document.pointerLockElement === renderer.domElement);

  overlay.style.opacity  = mouseLook.locked ? '0' : '1';
  overlay.style.pointerEvents = mouseLook.locked ? 'none' : 'auto';
});

// Mouse hərəkəti → yaw/pitch yenilə
document.addEventListener('mousemove', (e) => {
  if (!mouseLook.locked) return;

  mouseLook.yaw   -= e.movementX * mouseLook.sensitivity;
  mouseLook.pitch -= e.movementY * mouseLook.sensitivity;

  // Yuxarı/aşağı baxış limitini məhdudlaşdır (flip olmasın)
  mouseLook.pitch = Math.max(
    -mouseLook.maxPitch,
    Math.min(mouseLook.maxPitch, mouseLook.pitch)
  );
});

// ── Renderer ────────────────────────────────────────────────
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

// ── Scene ────────────────────────────────────────────────────
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x7aafd4);
scene.fog = new THREE.FogExp2(0xc8a87a, 0.004);

// ── Camera ───────────────────────────────────────────────────
const camera = new THREE.PerspectiveCamera(
  60, window.innerWidth / window.innerHeight, 0.1, 800
);
camera.position.set(0, CAMERA_Y, 50);
camera.lookAt(0, CAMERA_Y, 0);
camera.rotation.order = 'YXZ';

// ── Lighting ─────────────────────────────────────────────────
// Hemisphere (sky / ground)
const hemi = new THREE.HemisphereLight(0x87ceeb, 0x4a6830, 0.55);
scene.add(hemi);

// Sun – from far ahead, low angle → sunset feel
const sun = new THREE.DirectionalLight(0xffc570, 1.1);
sun.position.set(0, 60, -400);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.near = 1;
sun.shadow.camera.far  = 600;
sun.shadow.camera.left = -80;
sun.shadow.camera.right = 80;
sun.shadow.camera.top   = 80;
sun.shadow.camera.bottom = -80;
scene.add(sun);

// Soft fill from behind
const fill = new THREE.DirectionalLight(0xc0d8ff, 0.3);
fill.position.set(0, 30, 200);
scene.add(fill);

// ── Helpers ──────────────────────────────────────────────────
function randBetween(a, b) { return a + Math.random() * (b - a); }

// ── Sky gradient quad (simple far plane trick) ────────────────
(function buildSky() {
  const geo = new THREE.PlaneGeometry(1200, 500);
  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.BackSide,
    fog: false
  });
  const colors = [];
  const topColor    = new THREE.Color(0x4a8fc7);
  const horizColor  = new THREE.Color(0xffd090);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = (y + 250) / 500; // 0 at bottom, 1 at top
    const c = horizColor.clone().lerp(topColor, t);
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const sky = new THREE.Mesh(geo, mat);
  sky.position.set(0, 120, -380);
  scene.add(sky);
})();

// Sun disc
(function buildSunDisc() {
  const geo = new THREE.SphereGeometry(9, 16, 16);
  const mat = new THREE.MeshBasicMaterial({ color: 0xfffacc, fog: false });
  const disc = new THREE.Mesh(geo, mat);
  disc.position.set(0, 75, -395);
  scene.add(disc);

  // Glow halo
  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(14, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xffdd88, transparent: true, opacity: 0.18, fog: false })
  );
  halo.position.copy(disc.position);
  scene.add(halo);
})();

// ── Ground planes ─────────────────────────────────────────────
function addPlane(x, width, color, yOffset = 0) {
  const geo = new THREE.PlaneGeometry(width, ROAD_LENGTH + 100);
  const mat = new THREE.MeshLambertMaterial({ color });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, yOffset, -(ROAD_LENGTH / 2) + 60);
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

// Road surface
addPlane(0, ROAD_WIDTH, 0x2b2b2b, 0);

// Sidewalks
addPlane(-9.5, 4, 0xa0a090, 0.005);
addPlane( 9.5, 4, 0xa0a090, 0.005);

// Grass (beyond sidewalks)
addPlane(-22, 24, 0x3a6020, -0.01);
addPlane( 22, 24, 0x3a6020, -0.01);

// ── Road Markings ─────────────────────────────────────────────
(function buildMarkings() {
  const yellowMat = new THREE.MeshBasicMaterial({ color: 0xffcc00 });
  const whiteMat  = new THREE.MeshBasicMaterial({ color: 0xffffff });

  // Double yellow centre line
  [-0.18, 0.18].forEach(xOff => {
    const geo = new THREE.PlaneGeometry(0.14, ROAD_LENGTH + 80);
    const m   = new THREE.Mesh(geo, yellowMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(xOff, 0.01, -(ROAD_LENGTH / 2) + 60);
    scene.add(m);
  });

  // White dashed lane lines
  for (let z = 48; z > -ROAD_LENGTH + 10; z -= 14) {
    [-3.5, 3.5].forEach(x => {
      const dg = new THREE.PlaneGeometry(0.13, 5);
      const d  = new THREE.Mesh(dg, whiteMat);
      d.rotation.x = -Math.PI / 2;
      d.position.set(x, 0.01, z);
      scene.add(d);
    });
  }
})();

// ── Low-poly Tree (Şəkildəki kimi Gövdəsi Görünən Versiya) ────────
function createTree(x, z, height = 8) {
  const g = new THREE.Group();

  // 1. Trunk (Gövdə - Ölçüləri böyüdüldü və yuxarı qaldırıldı)
  const trunkHeight = height * 0.30; // Gövdənin ümumi hündürlüyü artırıldı
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.50, trunkHeight, 8), // Gövdə şəkildəki kimi low-poly və daha qalın edildi
    new THREE.MeshLambertMaterial({ color: 0x6b3a1f })
  );
  // Gövdənin alt təməli tam olaraq yer səthinə (Y=0) oturdulur
  trunk.position.y = trunkHeight / 2; 
  trunk.castShadow = true;
  g.add(trunk);

  // 2. Three stacked cones (Şəkildəki qat-qat yaşıl low-poly şam ağacı)
  const darkGreen  = new THREE.MeshLambertMaterial({ color: 0x2a5c22 });
  const lightGreen = new THREE.MeshLambertMaterial({ color: 0x3a7a2a });

  // Hər bir qatın y mövqeyi gövdənin bitdiyi yerdən (trunkHeight) etibarən zəncirvari hesablanır
  const tiers = [
    { r: height * 0.35, h: height * 0.45, y: trunkHeight + (height * 0.15), mat: darkGreen  }, // Alt Geniş Qat
    { r: height * 0.26, h: height * 0.38, y: trunkHeight + (height * 0.40), mat: lightGreen }, // Orta Qat
    { r: height * 0.16, h: height * 0.30, y: trunkHeight + (height * 0.62), mat: darkGreen  }, // Təpə Qat
  ];

  tiers.forEach(t => {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(t.r, t.h, 7),
      t.mat
    );
    cone.position.y = t.y;
    cone.castShadow = true;
    g.add(cone);
  });

  g.position.set(x, 0, z);
  scene.add(g);
}

// ── Globe Street Lamp ─────────────────────────────────────────
function createLamp(x, z) {
  const g = new THREE.Group();

  // Pole
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.10, 0.14, 7.5, 8),
    new THREE.MeshLambertMaterial({ color: 0x1a1a1a })
  );
  pole.position.y = 3.75;
  pole.castShadow = true;
  g.add(pole);

  // Base
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.28, 0.35, 8),
    new THREE.MeshLambertMaterial({ color: 0x111111 })
  );
  base.position.y = 0.17;
  g.add(base);

  // Globe (translucent sphere – like image 1)
  const globe = new THREE.Mesh(
    new THREE.SphereGeometry(0.72, 16, 16),
    new THREE.MeshPhongMaterial({
      color:       0xddeeff,
      emissive:    0x88aacc,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity:     0.82,
      shininess:   120,
    })
  );
  globe.position.y = 8.0;
  g.add(globe);

  // Point light inside globe (small radius, low intensity)
  const pt = new THREE.PointLight(0xaaccff, 0.4, 12);
  pt.position.y = 8.0;
  g.add(pt);

  g.position.set(x, 0, z);
  scene.add(g);
}

// ── Building ──────────────────────────────────────────────────
const BLDG_COLORS = [0x8a7f74, 0x6e7f8c, 0x9a8c80, 0x7a8a7e, 0x8c7a6e];

function createBuilding(x, z, w, d, h, colorHex) {
  const mat = new THREE.MeshLambertMaterial({ color: colorHex });
  const geo = new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, h / 2, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);

  // Window rows
  const winMat = new THREE.MeshBasicMaterial({ color: 0xffe8a0 });
  const darkMat = new THREE.MeshBasicMaterial({ color: 0x334455 });

  const faceZ = z - d / 2 - 0.02;   // front face
  for (let wy = 2.5; wy < h - 1.5; wy += 3) {
    for (let wx = -w / 2 + 1.2; wx < w / 2 - 0.5; wx += 2.2) {
      const lit = Math.random() > 0.3;
      const wg  = new THREE.PlaneGeometry(0.9, 1.3);
      const wm  = new THREE.Mesh(wg, lit ? winMat : darkMat);
      wm.position.set(x + wx, wy, faceZ);
      scene.add(wm);
    }
  }
}

// ── Populate Scene ────────────────────────────────────────────
const STEP = 24;           // spacing between building slots
const START_Z = 40;
const END_Z   = -(ROAD_LENGTH - 40);

for (let z = START_Z; z > END_Z; z -= STEP) {
  const lH  = randBetween(22, 48);
  const rH  = randBetween(22, 48);
  const lW  = randBetween(10, 16);
  const rW  = randBetween(10, 16);
  const lD  = randBetween(8, 14);
  const rD  = randBetween(8, 14);

  createBuilding(
    -(ROAD_WIDTH / 2 + 9 + lW / 2), z,
    lW, lD, lH,
    BLDG_COLORS[Math.floor(Math.random() * BLDG_COLORS.length)]
  );
  createBuilding(
    (ROAD_WIDTH / 2 + 9 + rW / 2), z,
    rW, rD, rH,
    BLDG_COLORS[Math.floor(Math.random() * BLDG_COLORS.length)]
  );
}


// Lamps (every 20 units, alternating sides)
for (let z = START_Z - 3; z > END_Z; z -= 20) {
  createLamp(-8.5, z);
  createLamp( 8.5, z);
}

// Trees — kaldırım ilə bina arasında
for (let z = START_Z; z > END_Z; z -= 10) {
  const h = randBetween(7, 11);
  if (Math.random() > 0.25) createTree(-11.5 + randBetween(-0.8, 0.8), z, h);
  if (Math.random() > 0.25) createTree( 11.5 + randBetween(-0.8, 0.8), z, h);
}

// ── Camera animation state ────────────────────────────────────
let camZ = 50;

// ── Resize ────────────────────────────────────────────────────
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ── Render loop ───────────────────────────────────────────────
function animate() {
  requestAnimationFrame(animate);

  camZ -= CAMERA_SPEED;
  // Loop back to start when reaching near the end
  if (camZ < END_Z + 80) camZ = 50;

  camera.position.set(0, CAMERA_Y, camZ);
  camera.lookAt(0, CAMERA_Y - 0.15, camZ - 60);

  camera.rotation.y = mouseLook.yaw;
  camera.rotation.x = mouseLook.pitch;

  renderer.render(scene, camera);
}

animate();

// ── Mouse Look Toggle ────────────────────────────────────────
let lookEnabled = false;

window.toggleLook = function () {
  const btn = document.getElementById('btn-look');

  if (!lookEnabled) {
    // Aktivləşdir — pointer lock istə
    renderer.domElement.requestPointerLock();
    lookEnabled = true;
    btn.textContent = '🖱️ Baxış: ON';
    btn.style.background = 'rgba(100,255,150,0.25)';
    btn.style.borderColor = 'rgba(100,255,150,0.6)';
  } else {
    // Söndür — pointer lock-u burax
    document.exitPointerLock();
    lookEnabled = false;
    btn.textContent = '🖱️ Baxış: OFF';
    btn.style.background = 'rgba(255,255,255,0.15)';
    btn.style.borderColor = 'rgba(255,255,255,0.25)';
  }
};

// Pointer lock xaricdən bağlananda (ESC) buttonu da sıfırla
document.addEventListener('pointerlockchange', () => {
  mouseLook.locked =
    (document.pointerLockElement === renderer.domElement);

  if (!mouseLook.locked && lookEnabled) {
    lookEnabled = false;
    const btn = document.getElementById('btn-look');
    btn.textContent = '🖱️ Baxış: OFF';
    btn.style.background = 'rgba(255,255,255,0.15)';
    btn.style.borderColor = 'rgba(255,255,255,0.25)';
  }
});

// ── Time of Day ──────────────────────────────────────────────
// NOT: aşağıdakı dəyişənlər (hemi, sun, scene) main.js-də
// artıq var — onları yenidən elan etmə, sadəcə bu funksiyanı əlavə et.

const timePresets = {
  dawn: {
    sky:       0xFFB87A,
    fog:       0xFFB87A,
    fogDensity:0.020,
    hemiSky:   0xFFCC99,
    hemiGround:0x334422,
    hemiInt:   0.5,
    sunColor:  0xFF9944,
    sunInt:    0.7,
    sunPos:    [20, 15, -60],
  },
  day: {
    sky:       0x87CEEB,
    fog:       0xCCDDEE,
    fogDensity:0.018,
    hemiSky:   0x87CEEB,
    hemiGround:0x556B2F,
    hemiInt:   0.6,
    sunColor:  0xFFF8DC,
    sunInt:    1.0,
    sunPos:    [40, 80, -20],
  },
  sunset: {
    sky:       0xFF5520,
    fog:       0xFF7744,
    fogDensity:0.022,
    hemiSky:   0xFF6633,
    hemiGround:0x221100,
    hemiInt:   0.45,
    sunColor:  0xFF4400,
    sunInt:    0.6,
    sunPos:    [-60, 8, -30],
  },
  night: {
    sky:       0x050A1A,
    fog:       0x05081A,
    fogDensity:0.030,
    hemiSky:   0x10183A,
    hemiGround:0x000005,
    hemiInt:   0.15,
    sunColor:  0x2233AA,
    sunInt:    0.1,
    sunPos:    [40, 80, -20],
  },
};

window.setTimeOfDay = function (name) {
  const p = timePresets[name];
  if (!p) return;

  scene.background.setHex(p.sky);
  scene.fog.color.setHex(p.fog);
  scene.fog.density = p.fogDensity;

  hemi.color.setHex(p.hemiSky);
  hemi.groundColor.setHex(p.hemiGround);
  hemi.intensity = p.hemiInt;

  sun.color.setHex(p.sunColor);
  sun.intensity = p.sunInt;
  sun.position.set(...p.sunPos);
};
