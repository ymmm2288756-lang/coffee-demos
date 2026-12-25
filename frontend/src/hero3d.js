/* Три объёмные 3D-модели для первого экрана (WebGL / three.js):
   зерно кофе с бороздкой, бумажный стакан с крышкой и медная турка (джезва).
   Геометрия строится процедурно, без внешних моделей и фото; сцена грузится лениво. */
import * as THREE from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

const FOV = 32;
const CAMERA_Z = 10;
const VIEW_H = 2 * Math.tan((FOV * Math.PI) / 360) * CAMERA_Z;
const NORM_H = 2.2;

function latheGeometry(profile, segments = 96) {
  const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.0001), y));
  return new THREE.LatheGeometry(pts, segments);
}

function weld(geometry) {
  const g = mergeVertices(geometry, 1e-4);
  g.computeVertexNormals();
  return g;
}

/* Кофейное зерно: вытянутый овал, приплюснутый с боков, с S-образной бороздкой на лицевой стороне. */
function beanGeometry() {
  const g = new THREE.SphereGeometry(1, 144, 104);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const nx = pos.getX(i);
    const ny = pos.getY(i);
    const nz = pos.getZ(i);
    let x = nx * 0.72;
    let y = ny * 1.06;
    let z = nz * 0.52;
    // Лёгкая асимметрия: один конец уже другого.
    const taper = 1 - 0.12 * y;
    x *= taper;
    z *= taper;
    const front = smoothstep(-0.05, 0.55, nz);
    if (front > 0) {
      // Бороздка вдоль зерна, чуть изогнутая.
      const crease = 0.115 * Math.sin(y * 2.35) + 0.02;
      const d = x - crease;
      const groove = Math.exp(-(d * d) / 0.009);
      z -= groove * 0.19 * front;
      // Приподнятые валики по краям бороздки.
      const lips = Math.exp(-Math.pow(Math.abs(d) - 0.15, 2) / 0.012);
      z += lips * 0.035 * front;
      // Плоская «спинка» зерна.
      z *= 1 - 0.16 * front;
    }
    pos.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

/* Зерно: крупное в центре и маленькое позади — как горсть из двух зёрен. */
function buildBean(mats) {
  const raw = new THREE.Group();
  const geo = beanGeometry();
  const main = new THREE.Mesh(geo, mats.roast);
  raw.add(main);
  const small = new THREE.Mesh(geo, mats.roast);
  small.scale.setScalar(0.56);
  small.position.set(0.74, -0.7, -0.28);
  small.rotation.set(-0.35, 0.35, -0.62);
  raw.add(small);
  return wrapModel(raw);
}

/* Бумажный стаканчик с крышкой и акцентным чехлом. */
function buildCup(mats) {
  const raw = new THREE.Group();

  const body = new THREE.Mesh(
    weld(
      latheGeometry(
        [
          [0.0001, -1.14],
          [0.26, -1.14],
          [0.3, -1.11],
          [0.33, -0.99],
          [0.35, -0.84],
          [0.385, -0.55],
          [0.42, -0.22],
          [0.455, 0.1],
          [0.485, 0.42],
          [0.5, 0.56],
          [0.515, 0.59],
          [0.515, 0.64],
          [0.495, 0.68],
          [0.47, 0.68],
          [0.462, 0.64],
          [0.45, 0.55],
          [0.4, 0.1],
          [0.365, -0.22],
          [0.335, -0.55],
          [0.3, -0.84],
          [0.25, -0.99],
          [0.0001, -1.07],
        ],
        112,
      ),
    ),
    mats.paper,
  );
  raw.add(body);

  // Акцентный чехол (sleeve) поверх стакана.
  const sleeve = new THREE.Mesh(
    weld(
      latheGeometry(
        [
          [0.394, -0.62],
          [0.408, -0.6],
          [0.432, -0.28],
          [0.462, 0.05],
          [0.476, 0.115],
          [0.468, 0.135],
        ],
        112,
      ),
    ),
    mats.accent,
  );
  raw.add(sleeve);

  // Тонкие рёбра чехла.
  for (const [y, r] of [
    [-0.592, 0.409],
    [0.108, 0.476],
  ]) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(r, 0.011, 12, 112), mats.accent);
    rib.rotation.x = Math.PI / 2;
    rib.position.y = y;
    raw.add(rib);
  }

  // Крышка тёмного пластика.
  const lid = new THREE.Mesh(
    weld(
      latheGeometry(
        [
          [0.0001, 0.61],
          [0.5, 0.61],
          [0.532, 0.63],
          [0.548, 0.675],
          [0.548, 0.72],
          [0.522, 0.775],
          [0.515, 0.815],
          [0.49, 0.86],
          [0.42, 0.9],
          [0.33, 0.93],
          [0.19, 0.952],
          [0.0001, 0.958],
        ],
        112,
      ),
    ),
    mats.lid,
  );
  raw.add(lid);

  // Ободок крышки и питьевое отверстие-выступ.
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.535, 0.022, 20, 112), mats.lid);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.7;
  raw.add(rim);

  const brassRing = new THREE.Mesh(new THREE.TorusGeometry(0.536, 0.009, 12, 112), mats.brass);
  brassRing.rotation.x = Math.PI / 2;
  brassRing.position.y = 0.655;
  raw.add(brassRing);

  const tab = new THREE.Mesh(new THREE.SphereGeometry(0.13, 32, 20), mats.lid);
  tab.scale.set(1.15, 0.28, 0.86);
  tab.position.set(0.22, 0.95, 0.16);
  tab.rotation.y = -0.35;
  raw.add(tab);

  return wrapModel(raw, 2.24);
}

function alignedCylinder(a, b, r1, r2, material, segments = 32) {
  const start = new THREE.Vector3(...a);
  const end = new THREE.Vector3(...b);
  const dir = end.clone().sub(start);
  const len = dir.length();
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, len, segments), material);
  mesh.position.copy(start).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return mesh;
}

/* Медная турка (джезва): конусное тело с носиком, деревянная ручка и латунная петля. */
function buildCezve(mats) {
  const raw = new THREE.Group();

  const body = new THREE.Mesh(
    weld(
      latheGeometry(
        [
          [0.0001, -1.05],
          [0.23, -1.05],
          [0.3, -1.02],
          [0.36, -0.91],
          [0.4, -0.73],
          [0.402, -0.52],
          [0.36, -0.28],
          [0.3, 0.0],
          [0.255, 0.26],
          [0.235, 0.46],
          [0.25, 0.56],
          [0.305, 0.6],
          [0.315, 0.635],
          [0.292, 0.655],
          [0.268, 0.635],
          [0.24, 0.6],
          [0.205, 0.46],
          [0.228, 0.26],
          [0.272, 0.0],
          [0.333, -0.28],
          [0.372, -0.52],
          [0.37, -0.73],
          [0.335, -0.91],
          [0.28, -0.995],
          [0.0001, -1.01],
        ],
        112,
      ),
    ),
    mats.copper,
  );
  raw.add(body);

  // Кофе внутри и латунный поясок на шейке.
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.212, 64), mats.roast);
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.y = 0.51;
  raw.add(coffee);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.248, 0.018, 16, 96), mats.brass);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.475;
  raw.add(collar);

  // Деревянная ручка вверх-вправо от верхней части корпуса.
  const A = [0.26, 0.34, 0];
  const B = [1.48, 0.84, 0];
  raw.add(alignedCylinder(A, [0.42, 0.41, 0], 0.085, 0.075, mats.brass));
  raw.add(alignedCylinder([0.4, 0.4, 0], B, 0.058, 0.072, mats.wood));

  // Латунная петля на конце ручки.
  const dir = new THREE.Vector3(B[0] - A[0], B[1] - A[1], B[2] - A[2]).normalize();
  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.032, 20, 64), mats.brass);
  loop.position.set(B[0] + dir.x * 0.13, B[1] + dir.y * 0.13, 0);
  loop.rotation.z = Math.atan2(dir.y, dir.x);
  raw.add(loop);

  return wrapModel(raw, 2.15);
}

function wrapModel(raw, targetHeight = NORM_H) {
  raw.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(raw);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  raw.position.sub(center);
  const holder = new THREE.Group();
  holder.add(raw);
  holder.scale.setScalar(targetHeight / size.y);
  const pivot = new THREE.Group();
  pivot.add(holder);
  return { pivot, holder };
}

/* Студийное окружение для отражений: тёплый свет сверху, тёмный низ,
   мягкие софтбоксы, холодный контровой свет и акцентная полоса в цвет темы. */
function buildEnvScene(accentHex) {
  let accent = new THREE.Color(0x0f766e);
  try {
    accent = new THREE.Color(accentHex || "#0f766e");
  } catch {}

  const env = new THREE.Scene();
  const R = 40;
  const geo = new THREE.SphereGeometry(R, 48, 32);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const top = new THREE.Color(0xfff0db).multiplyScalar(1.5);
  const mid = new THREE.Color(0xcdb39c).multiplyScalar(0.44);
  const bottom = new THREE.Color(0x140f0c).multiplyScalar(0.16);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const yN = pos.getY(i) / R;
    if (yN >= 0) c.copy(mid).lerp(top, Math.pow(yN, 0.6));
    else c.copy(mid).lerp(bottom, Math.pow(-yN, 0.5));
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  env.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));

  const panel = (w, h, x, y, z, hex, power) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(hex).multiplyScalar(power),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0, 0);
    env.add(mesh);
  };
  panel(10, 16, -9, 4, 9, 0xfff7ea, 2.7);
  panel(2.5, 10, 5, 5, 12, 0xffffff, 2.7);
  panel(18, 8, 0, 15, 2, 0xfffdf6, 1.6);
  panel(5, 12, 9, 3, -8, 0xcfe3ff, 2.4);
  panel(16, 1.5, 1, -1.5, 10, accent.getHex(), 2.8);
  panel(1.6, 11, -11, 1, 2, accent.getHex(), 1.8);
  panel(8, 10, 11, -1, 8, 0x120d0b, 1);

  // Тёплая стена за камерой — её отражение видно на меди и бумаге.
  const wallGeo = new THREE.PlaneGeometry(26, 16, 10, 10);
  const wpos = wallGeo.attributes.position;
  const wallColors = new Float32Array(wpos.count * 3);
  const wallTop = new THREE.Color(0xffe9cc).multiplyScalar(0.55);
  const wallBottom = new THREE.Color(accent).multiplyScalar(1.15);
  const wc = new THREE.Color();
  for (let i = 0; i < wpos.count; i++) {
    const wx = wpos.getX(i);
    const wy = wpos.getY(i);
    const up = smoothstep(-8, 8, wy);
    wc.copy(wallBottom).lerp(wallTop, up);
    const edge = 0.5 + 0.5 * Math.exp(-(wx * wx) / 90);
    wc.multiplyScalar(edge);
    wallColors[i * 3] = wc.r;
    wallColors[i * 3 + 1] = wc.g;
    wallColors[i * 3 + 2] = wc.b;
  }
  wallGeo.setAttribute("color", new THREE.BufferAttribute(wallColors, 3));
  const wall = new THREE.Mesh(wallGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  wall.position.set(0, 1.5, 13.5);
  wall.lookAt(0, 0, 0);
  env.add(wall);
  return env;
}

function disposeScene(root) {
  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.geometry.dispose();
      obj.material.dispose();
    }
  });
}

function makeMaterials(accentHex) {
  let accent = new THREE.Color(0x0f766e);
  try {
    accent = new THREE.Color(accentHex || "#0f766e");
  } catch {}
  return {
    roast: new THREE.MeshPhysicalMaterial({
      color: 0x5a3220,
      roughness: 0.36,
      metalness: 0,
      clearcoat: 0.4,
      clearcoatRoughness: 0.32,
      sheen: 0.3,
      sheenRoughness: 0.5,
      sheenColor: new THREE.Color(0xc98a5c),
      envMapIntensity: 1.05,
      side: THREE.DoubleSide,
    }),
    paper: new THREE.MeshPhysicalMaterial({
      color: 0xfff7ec,
      roughness: 0.62,
      metalness: 0,
      clearcoat: 0.15,
      clearcoatRoughness: 0.5,
      sheen: 0.2,
      sheenRoughness: 0.6,
      sheenColor: new THREE.Color(0xffffff),
      envMapIntensity: 0.9,
      side: THREE.DoubleSide,
    }),
    lid: new THREE.MeshPhysicalMaterial({
      color: 0x2b211c,
      roughness: 0.4,
      metalness: 0,
      clearcoat: 0.35,
      clearcoatRoughness: 0.3,
      envMapIntensity: 1,
      side: THREE.DoubleSide,
    }),
    copper: new THREE.MeshStandardMaterial({
      color: 0xd18a5a,
      metalness: 1,
      roughness: 0.22,
      envMapIntensity: 1.3,
      side: THREE.DoubleSide,
    }),
    wood: new THREE.MeshPhysicalMaterial({
      color: 0x3d2416,
      roughness: 0.48,
      metalness: 0,
      clearcoat: 0.2,
      clearcoatRoughness: 0.45,
      envMapIntensity: 0.8,
      side: THREE.DoubleSide,
    }),
    brass: new THREE.MeshStandardMaterial({
      color: 0xe2b25e,
      metalness: 1,
      roughness: 0.2,
      envMapIntensity: 1.25,
      side: THREE.DoubleSide,
    }),
    accent: new THREE.MeshPhysicalMaterial({
      color: accent,
      roughness: 0.4,
      metalness: 0.04,
      clearcoat: 0.45,
      clearcoatRoughness: 0.3,
      envMapIntensity: 0.95,
      side: THREE.DoubleSide,
    }),
  };
}

const ITEMS = [
  {
    key: "bean",
    build: buildBean,
    baseRX: 0.26,
    baseRY: -0.55,
    baseRZ: -0.26,
    phase: 0.4,
    mode: "sway",
    swayAmp: 0.3,
    swaySpeed: 0.45,
  },
  {
    key: "cup",
    build: buildCup,
    baseRX: 0.04,
    baseRY: 0.25,
    baseRZ: 0.1,
    phase: 2.3,
    mode: "spin",
    spinSpeed: 0.3,
  },
  {
    key: "cezve",
    build: buildCezve,
    baseRX: 0.12,
    baseRY: -0.3,
    baseRZ: -0.14,
    phase: 4.1,
    mode: "sway",
    swayAmp: 0.24,
    swaySpeed: 0.42,
  },
];

function computeLayout(w, h) {
  const narrow = w < 720;
  const m = Math.min(w, h);
  if (narrow) {
    return [
      { fx: 0.21, fy: 0.265, px: clamp(w * 0.46, 116, 196), dirX: -1.0, dirY: -0.5, floatPx: 7 },
      { fx: 0.79, fy: 0.25, px: clamp(w * 0.46, 118, 200), dirX: 1.0, dirY: -0.45, floatPx: 8 },
      { fx: 0.72, fy: 0.7, px: clamp(w * 0.5, 126, 210), dirX: 0.9, dirY: 0.85, floatPx: 7 },
    ];
  }
  return [
    { fx: 0.16, fy: 0.36, px: clamp(m * 0.35, 190, 335), dirX: -1.0, dirY: -0.5, floatPx: 12 },
    { fx: 0.845, fy: 0.32, px: clamp(m * 0.38, 200, 355), dirX: 1.0, dirY: -0.42, floatPx: 13 },
    { fx: 0.825, fy: 0.695, px: clamp(m * 0.45, 220, 410), dirX: 0.92, dirY: 0.9, floatPx: 12 },
  ];
}

export function mountHeroScene(canvas, hero, opts = {}) {
  if (!canvas || !hero) return () => {};
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
    });
  } catch {
    hero.classList.add("hero-no3d");
    return () => {};
  }
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = buildEnvScene(opts.accent);
  const envRT = pmrem.fromScene(envScene, 0.035);
  disposeScene(envScene);
  pmrem.dispose();
  scene.environment = envRT.texture;
  scene.environmentIntensity = 1.0;

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 80);
  camera.position.set(0, 0, CAMERA_Z);
  camera.lookAt(0, 0, 0);

  const key = new THREE.DirectionalLight(0xfff2e0, 0.8);
  key.position.set(-5, 8, 10);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -9;
  key.shadow.camera.right = 9;
  key.shadow.camera.top = 9;
  key.shadow.camera.bottom = -9;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 40;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.025;
  key.shadow.radius = 5;

  const rim = new THREE.DirectionalLight(0xbfe0ff, 0.85);
  rim.position.set(6, 3, -5);
  const fill = new THREE.DirectionalLight(0xffffff, 0.16);
  fill.position.set(4, -3, 5);
  scene.add(key, rim, fill);

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 80),
    new THREE.ShadowMaterial({ opacity: 0.16, color: 0x000000 }),
  );
  shadowPlane.position.z = -2.1;
  shadowPlane.receiveShadow = true;
  scene.add(shadowPlane);

  const mats = makeMaterials(opts.accent);
  const items = [];
  for (const def of ITEMS) {
    const { pivot, holder } = def.build(mats);
    pivot.traverse((o) => {
      if (o.isMesh) o.castShadow = true;
    });
    scene.add(pivot);
    items.push({
      ...def,
      pivot,
      holder,
      baseX: 0,
      baseY: 0,
      scale: 1,
      floatWorld: 0,
      dirX: 0,
      dirY: 0,
      layout: null,
    });
  }

  let composer = null;
  try {
    composer = new EffectComposer(renderer);
    const renderPass = new RenderPass(scene, camera);
    renderPass.clearColor = new THREE.Color(0x000000);
    renderPass.clearAlpha = 0;
    const bloom = new UnrealBloomPass(new THREE.Vector2(1280, 720), 0.022, 0.4, 1.45);
    const outputPass = new OutputPass();
    composer.addPass(renderPass);
    composer.addPass(bloom);
    composer.addPass(outputPass);
  } catch {
    composer = null;
  }

  let viewW = 1;
  const applyLayout = () => {
    const w = canvas.clientWidth || hero.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || hero.clientHeight || window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    if (composer) {
      composer.setPixelRatio(dpr);
      composer.setSize(w, h);
    }
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    viewW = VIEW_H * camera.aspect;
    const worldPerPx = VIEW_H / h;
    const layout = computeLayout(w, h);
    items.forEach((item, i) => {
      const l = layout[i];
      item.layout = l;
      item.baseX = (l.fx - 0.5) * viewW;
      item.baseY = (0.5 - l.fy) * VIEW_H;
      item.scale = (l.px * worldPerPx) / NORM_H;
      item.floatWorld = l.floatPx * worldPerPx;
      item.dirX = l.dirX;
      item.dirY = l.dirY;
    });
  };

  const reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  let reduce = reduceQuery.matches;
  let destroyed = false;
  let raf = 0;
  let inView = true;
  const t0 = performance.now();
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

  const draw = (now, animate) => {
    const t = animate ? (now - t0) / 1000 : 0;
    if (animate && !reduce) {
      pointer.x += (pointer.tx - pointer.x) * 0.06;
      pointer.y += (pointer.ty - pointer.y) * 0.06;
    }
    camera.position.x = pointer.x * 0.26;
    camera.position.y = -pointer.y * 0.16;
    camera.lookAt(0, 0, 0);

    let p = 0;
    if (animate && !reduce) {
      const rect = hero.getBoundingClientRect();
      const span = Math.max(1, hero.offsetHeight - window.innerHeight);
      p = clamp(-rect.top / span, 0, 1);
    }
    const active = reduce ? 0.92 : 1;
    const fade = (1 - smoothstep(0.36, 0.7, p)) * active;
    canvas.style.opacity = fade.toFixed(3);
    if (fade <= 0.003) return;

    for (const item of items) {
      const l = item.layout;
      if (!l) continue;
      let sway = 0;
      if (item.mode === "spin") sway = t * item.spinSpeed;
      else sway = Math.sin(t * item.swaySpeed + item.phase) * item.swayAmp;

      item.holder.rotation.x =
        item.baseRX + Math.sin(t * 0.33 + item.phase) * 0.05 + pointer.y * 0.08;
      item.holder.rotation.y = item.baseRY + sway + pointer.x * 0.12;
      item.holder.rotation.z = item.baseRZ + Math.sin(t * 0.27 + item.phase * 0.7) * 0.045;

      const floatY = Math.sin(t * 0.85 + item.phase) * item.floatWorld;
      item.pivot.position.set(
        item.baseX + item.dirX * p * 0.34 * viewW,
        item.baseY + item.dirY * p * 0.36 * VIEW_H + floatY,
        0,
      );
      item.pivot.scale.setScalar(item.scale * (1 + p * 1.6));
    }
    if (composer) composer.render();
    else renderer.render(scene, camera);
  };

  const loop = (now) => {
    if (!raf) return;
    raf = requestAnimationFrame(loop);
    draw(now, true);
  };
  const stop = () => {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  };
  const start = () => {
    if (destroyed || !inView || document.hidden) return;
    if (reduce) {
      stop();
      draw(performance.now(), false);
      return;
    }
    if (!raf) raf = requestAnimationFrame(loop);
  };
  const refresh = () => {
    applyLayout();
    if (!raf || reduce) draw(performance.now(), false);
  };

  const onPointer = (e) => {
    if (e.pointerType === "touch") return;
    pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
  };
  const onVisibility = () => (document.hidden ? stop() : start());
  const onReduceChange = () => {
    reduce = reduceQuery.matches;
    pointer.x = pointer.y = pointer.tx = pointer.ty = 0;
    start();
  };

  applyLayout();
  draw(performance.now(), false);
  start();

  window.addEventListener("resize", refresh);
  window.addEventListener("pointermove", onPointer, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);
  if (reduceQuery.addEventListener) reduceQuery.addEventListener("change", onReduceChange);
  let io = null;
  if (typeof IntersectionObserver !== "undefined") {
    io = new IntersectionObserver(
      (entries) => {
        inView = entries.some((e) => e.isIntersecting);
        if (inView) start();
        else stop();
      },
      { threshold: 0 },
    );
    io.observe(hero);
  }

  return () => {
    destroyed = true;
    stop();
    window.removeEventListener("resize", refresh);
    window.removeEventListener("pointermove", onPointer);
    document.removeEventListener("visibilitychange", onVisibility);
    if (reduceQuery.removeEventListener) reduceQuery.removeEventListener("change", onReduceChange);
    if (io) io.disconnect();
    if (composer) composer.dispose();
    scene.traverse((obj) => {
      if (obj.isMesh) {
        obj.geometry.dispose();
        if (obj.material) obj.material.dispose();
      }
    });
    Object.values(mats).forEach((m) => m.dispose());
    envRT.dispose();
    renderer.dispose();
  };
}
