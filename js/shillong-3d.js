/**
 * Avana Real Estate — High-Definition 3D Shillong Hillside Bungalow Showcase
 * Uses Three.js r186 PBR materials, custom Khasi stone & pinewood textures,
 * InstancedMesh Khasi pine forest, and GSAP ScrollTrigger camera scrubbing.
 */
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const MOODS = {
  morning: {
    skyHex: 0xcfe4f5,
    fogHex: 0xdce9f2,
    fogDensity: 0.013,
    sunColor: 0xfff5e4,
    sunIntensity: 3.1,
    sunPos: [18, 22, 16],
    hemiSky: 0xd8ecff,
    hemiGround: 0x455942,
    hemiIntensity: 0.85,
    interiorIntensity: 18,
    emissiveBoost: 1.05,
    exposure: 1.05
  },
  golden: {
    skyHex: 0xe8c19e,
    fogHex: 0xe6c8ae,
    fogDensity: 0.012,
    sunColor: 0xffb368,
    sunIntensity: 3.5,
    sunPos: [-22, 10, 18],
    hemiSky: 0xffdfc2,
    hemiGround: 0x3b4834,
    hemiIntensity: 0.72,
    interiorIntensity: 42,
    emissiveBoost: 1.65,
    exposure: 1.08
  },
  dusk: {
    skyHex: 0x0e1924,
    fogHex: 0x152430,
    fogDensity: 0.017,
    sunColor: 0x6f9ad4,
    sunIntensity: 0.85,
    sunPos: [-16, 14, -14],
    hemiSky: 0x264059,
    hemiGround: 0x121b16,
    hemiIntensity: 0.32,
    interiorIntensity: 95,
    emissiveBoost: 2.8,
    exposure: 1.18
  }
};

export function initShillong3D() {
  const section = document.getElementById("villa-3d");
  const canvas = document.getElementById("shillong-3d-canvas");
  const stage = document.getElementById("villa-3d-stage");
  if (!section || !canvas || !stage) return;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "high-performance"
    });
  } catch (err) {
    console.warn("WebGL unavailable, showing fallback architectural render", err);
    stage.classList.add("webgl-fallback");
    return;
  }

  const isMobile = window.innerWidth < 768;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2));
  renderer.setSize(stage.clientWidth, stage.clientHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = MOODS.morning.exposure;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(MOODS.morning.skyHex);
  scene.fog = new THREE.FogExp2(MOODS.morning.fogHex, MOODS.morning.fogDensity);

  // Subtle physical IBL reflections via RoomEnvironment
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRoom = new RoomEnvironment();
  scene.environment = pmrem.fromScene(envRoom, 0.04).texture;
  scene.environmentIntensity = 0.55;
  envRoom.dispose();
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(
    isMobile ? 52 : 39,
    stage.clientWidth / Math.max(1, stage.clientHeight),
    0.2,
    180
  );
  camera.position.set(18.5, 9.2, 22.0);

  // Lighting setup
  const hemi = new THREE.HemisphereLight(
    MOODS.morning.hemiSky,
    MOODS.morning.hemiGround,
    MOODS.morning.hemiIntensity
  );
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(MOODS.morning.sunColor, MOODS.morning.sunIntensity);
  sun.position.set(...MOODS.morning.sunPos);
  sun.castShadow = true;
  sun.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
  sun.shadow.camera.left = -24;
  sun.shadow.camera.right = 24;
  sun.shadow.camera.top = 20;
  sun.shadow.camera.bottom = -20;
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 75;
  sun.shadow.normalBias = 0.025;
  sun.shadow.bias = -0.0001;
  scene.add(sun);

  // Load generated PBR textures
  const texLoader = new THREE.TextureLoader();
  const stoneTex = texLoader.load("./assets/generated/tex-khasi-stone.png");
  stoneTex.colorSpace = THREE.SRGBColorSpace;
  stoneTex.wrapS = stoneTex.wrapT = THREE.RepeatWrapping;
  stoneTex.repeat.set(3, 1.5);

  const pineTex = texLoader.load("./assets/generated/tex-shillong-pine.png");
  pineTex.colorSpace = THREE.SRGBColorSpace;
  pineTex.wrapS = pineTex.wrapT = THREE.RepeatWrapping;
  pineTex.repeat.set(2.5, 2.5);

  // Shared materials
  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneTex,
    bumpMap: stoneTex,
    bumpScale: 0.05,
    roughness: 0.88,
    metalness: 0.04
  });

  const pineMat = new THREE.MeshStandardMaterial({
    map: pineTex,
    bumpMap: pineTex,
    bumpScale: 0.02,
    roughness: 0.62,
    metalness: 0.04
  });

  const darkTimberMat = new THREE.MeshStandardMaterial({
    color: 0x3b2a1d,
    roughness: 0.68,
    metalness: 0.06
  });

  const plasterMat = new THREE.MeshStandardMaterial({
    color: 0xeff2ef,
    roughness: 0.85,
    metalness: 0.02
  });

  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x1c2e27,
    roughness: 0.34,
    metalness: 0.48
  });

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x161b19,
    roughness: 0.35,
    metalness: 0.78
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xdff0f5,
    roughness: 0.06,
    metalness: 0.05,
    transmission: 0.35,
    transparent: true,
    opacity: 0.72,
    ior: 1.5,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06
  });

  const warmInteriorMat = new THREE.MeshStandardMaterial({
    color: 0xffe4b8,
    emissive: 0xffb35c,
    emissiveIntensity: MOODS.morning.emissiveBoost,
    roughness: 0.9
  });

  // 1. Terraced Khasi Hillside Terrain
  const terrainGeo = new THREE.PlaneGeometry(90, 90, 64, 64);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const cLawn = new THREE.Color(0x4b6e46);
  const cMoss = new THREE.Color(0x344f34);
  const cEarth = new THREE.Color(0x524c3e);

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const dist = Math.hypot(x, z);
    let y = 0;
    if (dist > 8.5) {
      const slopeFactor = Math.min(1, (dist - 8.5) / 22);
      const hillWave = Math.sin(x * 0.14) * Math.cos(z * 0.12) * 2.8;
      const rearRise = z < -4 ? Math.abs(z + 4) * 0.18 : -Math.max(0, z - 6) * 0.14;
      y = (hillWave + rearRise) * slopeFactor;
    }
    posAttr.setY(i, y);

    const mix = THREE.MathUtils.clamp((Math.sin(x * 0.3) + Math.cos(z * 0.3)) * 0.25 + 0.5, 0, 1);
    const col = cLawn.clone().lerp(cMoss, mix);
    if (dist < 8 && Math.abs(x) < 6) col.lerp(cEarth, 0.15);
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }
  terrainGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrain = new THREE.Mesh(
    terrainGeo,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, metalness: 0.0 })
  );
  terrain.receiveShadow = true;
  scene.add(terrain);

  // 2. Main Shillong Assam-Type Contemporary Hill Villa Group
  const villa = new THREE.Group();
  scene.add(villa);

  const mainPlinth = new THREE.Mesh(new THREE.BoxGeometry(11.6, 1.15, 7.6), stoneMat);
  mainPlinth.position.set(0, 0.55, 0);
  mainPlinth.castShadow = true;
  mainPlinth.receiveShadow = true;
  villa.add(mainPlinth);

  const deckPlinth = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.45, 3.2), stoneMat);
  deckPlinth.position.set(0, 0.22, 4.9);
  deckPlinth.castShadow = true;
  deckPlinth.receiveShadow = true;
  villa.add(deckPlinth);

  for (let s = 0; s < 4; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.14, 0.65), stoneMat);
    step.position.set(0, 0.06 + (3 - s) * 0.1, 6.7 + s * 0.72);
    step.receiveShadow = true;
    step.castShadow = true;
    villa.add(step);
  }

  const deckWood = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.14, 2.9), pineMat);
  deckWood.position.set(0, 1.15, 4.65);
  deckWood.castShadow = true;
  deckWood.receiveShadow = true;
  villa.add(deckWood);

  [-5.9, -3.9, -1.9, 1.9, 3.9, 5.9].forEach((px) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.95, 0.08), steelMat);
    post.position.set(px, 1.65, 5.95);
    post.castShadow = true;
    villa.add(post);
  });
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(12.0, 0.06, 0.09), pineMat);
  topRail.position.set(0, 2.13, 5.95);
  villa.add(topRail);

  const glassRailLeft = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.8, 0.04), glassMat);
  glassRailLeft.position.set(-3.9, 1.65, 5.95);
  const glassRailRight = glassRailLeft.clone();
  glassRailRight.position.x = 3.9;
  villa.add(glassRailLeft, glassRailRight);

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(10.6, 4.4, 0.45), plasterMat);
  backWall.position.set(0, 3.3, -3.1);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  villa.add(backWall);

  const sideWallLeft = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.4, 6.4), stoneMat);
  sideWallLeft.position.set(-5.15, 3.3, 0);
  sideWallLeft.castShadow = true;
  sideWallLeft.receiveShadow = true;
  villa.add(sideWallLeft);

  const sideWallRight = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.4, 6.4), pineMat);
  sideWallRight.position.set(5.15, 3.3, 0);
  sideWallRight.castShadow = true;
  sideWallRight.receiveShadow = true;
  villa.add(sideWallRight);

  const interiorBack = new THREE.Mesh(new THREE.PlaneGeometry(9.9, 4.1), warmInteriorMat);
  interiorBack.position.set(0, 3.25, -2.82);
  villa.add(interiorBack);

  const upperMezzanine = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.24, 5.4), darkTimberMat);
  upperMezzanine.position.set(0, 3.35, -0.35);
  villa.add(upperMezzanine);

  const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(9.9, 4.25, 0.08), glassMat);
  frontGlass.position.set(0, 3.25, 3.05);
  villa.add(frontGlass);

  [-5.0, -1.75, 1.75, 5.0].forEach((cx) => {
    const timberCol = new THREE.Mesh(new THREE.BoxGeometry(0.24, 4.5, 0.24), pineMat);
    timberCol.position.set(cx, 3.35, 3.35);
    timberCol.castShadow = true;
    villa.add(timberCol);

    const outerVerandaCol = new THREE.Mesh(new THREE.BoxGeometry(0.22, 4.4, 0.22), pineMat);
    outerVerandaCol.position.set(cx, 3.35, 5.55);
    outerVerandaCol.castShadow = true;
    villa.add(outerVerandaCol);
  });

  for (let mx = -4.95; mx <= 5.0; mx += 1.65) {
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.07, 4.3, 0.12), steelMat);
    mullion.position.set(mx, 3.25, 3.07);
    villa.add(mullion);
  }
  [2.2, 3.35, 5.3].forEach((my) => {
    const transom = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.09, 0.14), steelMat);
    transom.position.set(0, my, 3.07);
    villa.add(transom);
  });

  const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.35, 8.2, 1.35), stoneMat);
  chimney.position.set(-4.35, 4.1, -1.8);
  chimney.castShadow = true;
  chimney.receiveShadow = true;
  villa.add(chimney);

  const chimneyCap = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.2, 1.55), steelMat);
  chimneyCap.position.set(-4.35, 8.25, -1.8);
  villa.add(chimneyCap);

  function buildPitchedRoof(width, depth, ridgeHeight, eaveThick = 0.22) {
    const group = new THREE.Group();
    const halfD = depth / 2;
    const slopeLen = Math.hypot(halfD, ridgeHeight);
    const angle = Math.atan2(ridgeHeight, halfD);

    const frontSlope = new THREE.Mesh(new THREE.BoxGeometry(width, eaveThick, slopeLen), roofMat);
    frontSlope.position.set(0, ridgeHeight / 2, halfD / 2);
    frontSlope.rotation.x = angle;
    frontSlope.castShadow = true;
    frontSlope.receiveShadow = true;

    const backSlope = new THREE.Mesh(new THREE.BoxGeometry(width, eaveThick, slopeLen), roofMat);
    backSlope.position.set(0, ridgeHeight / 2, -halfD / 2);
    backSlope.rotation.x = -angle;
    backSlope.castShadow = true;
    backSlope.receiveShadow = true;

    const soffitFront = new THREE.Mesh(new THREE.BoxGeometry(width - 0.12, 0.08, slopeLen - 0.1), pineMat);
    soffitFront.position.set(0, ridgeHeight / 2 - 0.12, halfD / 2);
    soffitFront.rotation.x = angle;

    const soffitBack = new THREE.Mesh(new THREE.BoxGeometry(width - 0.12, 0.08, slopeLen - 0.1), pineMat);
    soffitBack.position.set(0, ridgeHeight / 2 - 0.12, -halfD / 2);
    soffitBack.rotation.x = -angle;

    const ridgeCap = new THREE.Mesh(new THREE.BoxGeometry(width + 0.08, 0.18, 0.28), steelMat);
    ridgeCap.position.set(0, ridgeHeight + 0.04, 0);

    const ribCount = Math.floor(width / 0.85);
    for (let i = 0; i <= ribCount; i++) {
      const rx = -width / 2 + 0.25 + (i * (width - 0.5)) / ribCount;
      const fRib = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.07, slopeLen), steelMat);
      fRib.position.set(rx, ridgeHeight / 2 + 0.09, halfD / 2);
      fRib.rotation.x = angle;
      const bRib = fRib.clone();
      bRib.position.z = -halfD / 2;
      bRib.rotation.x = -angle;
      group.add(fRib, bRib);
    }

    const gableShape = new THREE.Shape();
    gableShape.moveTo(-halfD * 0.78, 0);
    gableShape.lineTo(0, ridgeHeight * 0.84);
    gableShape.lineTo(halfD * 0.78, 0);
    gableShape.closePath();
    const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.35, bevelEnabled: false });
    gableGeo.rotateY(Math.PI / 2);

    const gableLeft = new THREE.Mesh(gableGeo, pineMat);
    gableLeft.position.set(-width * 0.37, 0, 0);
    const gableRight = new THREE.Mesh(gableGeo, pineMat);
    gableRight.position.set(width * 0.35, 0, 0);

    group.add(frontSlope, backSlope, soffitFront, soffitBack, ridgeCap, gableLeft, gableRight);
    return group;
  }

  const mainRoof = buildPitchedRoof(14.4, 10.6, 2.75);
  mainRoof.position.set(0, 5.42, 0.9);
  villa.add(mainRoof);

  const wingBase = new THREE.Mesh(new THREE.BoxGeometry(4.6, 3.6, 5.2), stoneMat);
  wingBase.position.set(6.9, 1.8, -0.6);
  wingBase.castShadow = true;
  wingBase.receiveShadow = true;
  villa.add(wingBase);

  const wingGlass = new THREE.Mesh(new THREE.BoxGeometry(3.1, 2.4, 0.1), glassMat);
  wingGlass.position.set(6.9, 2.0, 2.02);
  const wingInterior = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 2.3), warmInteriorMat);
  wingInterior.position.set(6.9, 2.0, 1.94);
  villa.add(wingGlass, wingInterior);

  const wingRoof = buildPitchedRoof(6.0, 6.8, 1.85);
  wingRoof.rotation.y = Math.PI / 2;
  wingRoof.position.set(6.9, 3.58, -0.4);
  villa.add(wingRoof);

  const interiorLightA = new THREE.PointLight(0xffba6b, MOODS.morning.interiorIntensity, 18, 2);
  interiorLightA.position.set(-2.2, 3.2, 1.2);
  const interiorLightB = new THREE.PointLight(0xffba6b, MOODS.morning.interiorIntensity, 18, 2);
  interiorLightB.position.set(2.2, 3.2, 1.2);
  const verandaLight = new THREE.PointLight(0xffcf8b, MOODS.morning.interiorIntensity * 0.65, 16, 2);
  verandaLight.position.set(0, 3.1, 4.6);
  villa.add(interiorLightA, interiorLightB, verandaLight);

  // 3. Khasi Pine Grove (InstancedMesh)
  const treePositions = [];
  const rngSeed = (n) => {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  for (let i = 0; i < 48; i++) {
    const angle = rngSeed(i + 1) * Math.PI * 2;
    const radius = 12.0 + rngSeed(i + 20) * 24;
    const tx = Math.cos(angle) * radius;
    const tz = Math.sin(angle) * radius;
    if (tz > 5.5 && Math.abs(tx) < 12.5) continue;
    const ty =
      Math.sin(tx * 0.14) * Math.cos(tz * 0.12) * 2.8 * Math.min(1, (radius - 8.5) / 22) +
      (tz < -4 ? Math.abs(tz + 4) * 0.18 * Math.min(1, (radius - 8.5) / 22) : 0);
    const scale = 0.78 + rngSeed(i + 50) * 0.65;
    treePositions.push({ x: tx, y: ty - 0.2, z: tz, s: scale });
  }

  const count = treePositions.length;
  const trunkMesh = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.12, 0.22, 3.2, 7),
    new THREE.MeshStandardMaterial({ color: 0x422d1e, roughness: 0.92 }),
    count
  );
  const cone1 = new THREE.InstancedMesh(
    new THREE.ConeGeometry(1.55, 3.1, 8),
    new THREE.MeshStandardMaterial({ color: 0x21422e, roughness: 0.85 }),
    count
  );
  const cone2 = new THREE.InstancedMesh(
    new THREE.ConeGeometry(1.2, 2.6, 8),
    new THREE.MeshStandardMaterial({ color: 0x284f37, roughness: 0.84 }),
    count
  );
  const cone3 = new THREE.InstancedMesh(
    new THREE.ConeGeometry(0.82, 2.1, 8),
    new THREE.MeshStandardMaterial({ color: 0x315c41, roughness: 0.82 }),
    count
  );
  [trunkMesh, cone1, cone2, cone3].forEach((m) => {
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
  });

  const dummy = new THREE.Object3D();
  treePositions.forEach((t, idx) => {
    dummy.scale.setScalar(t.s);
    dummy.position.set(t.x, t.y + 1.5 * t.s, t.z);
    dummy.updateMatrix();
    trunkMesh.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(t.x, t.y + 3.2 * t.s, t.z);
    dummy.updateMatrix();
    cone1.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(t.x, t.y + 4.7 * t.s, t.z);
    dummy.updateMatrix();
    cone2.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(t.x, t.y + 6.0 * t.s, t.z);
    dummy.updateMatrix();
    cone3.setMatrixAt(idx, dummy.matrix);
  });

  // 4. Drifting Soft Valley Mist Sprites
  const mistCanvas = document.createElement("canvas");
  mistCanvas.width = mistCanvas.height = 128;
  const mctx = mistCanvas.getContext("2d");
  const grad = mctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, "rgba(255,255,255,0.48)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  mctx.fillStyle = grad;
  mctx.fillRect(0, 0, 128, 128);
  const mistTex = new THREE.CanvasTexture(mistCanvas);
  mistTex.colorSpace = THREE.SRGBColorSpace;

  const mistSprites = [];
  for (let i = 0; i < 8; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: mistTex,
        transparent: true,
        opacity: 0.34,
        depthWrite: false
      })
    );
    sp.position.set((i - 3.5) * 6.5, 1.2 + (i % 3) * 0.9, -9 - (i % 4) * 3.5);
    sp.scale.set(16, 6, 1);
    scene.add(sp);
    mistSprites.push({ sp, baseX: sp.position.x, speed: 0.15 + (i % 3) * 0.08 });
  }

  // Wider architectural framing across all 3 beats (never clips roof or crops into glass)
  const camCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(18.5, 9.2, 22.0),  // Beat 1: Full Khasi ridge & pitched gable silhouette
    new THREE.Vector3(7.5, 4.8, 18.2),   // Beat 2: Three-quarter timber veranda & stone plinth
    new THREE.Vector3(-15.5, 6.8, 19.5)  // Beat 3: Sweeping opposite hillside plot panorama
  ]);
  const targetCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.8, 2.9, 0.2),
    new THREE.Vector3(0.4, 2.7, 1.0),
    new THREE.Vector3(0.8, 2.9, 0.2)
  ]);

  const scrollState = { progress: 0 };
  const pointerOffset = { x: 0, y: 0, tx: 0, ty: 0 };

  if (window.matchMedia("(pointer: fine)").matches) {
    stage.addEventListener("pointermove", (e) => {
      const rect = stage.getBoundingClientRect();
      pointerOffset.tx = ((e.clientX - rect.left) / rect.width - 0.5) * 2.0;
      pointerOffset.ty = ((e.clientY - rect.top) / rect.height - 0.5) * -1.0;
    });
  }

  const beatCards = Array.from(document.querySelectorAll(".villa-beat"));
  function syncBeatUI(p) {
    const activeIdx = p < 0.34 ? 0 : p < 0.72 ? 1 : 2;
    beatCards.forEach((el, idx) => {
      el.classList.toggle("is-active", idx === activeIdx);
    });
  }

  gsap.to(scrollState, {
    progress: 1,
    ease: "none",
    scrollTrigger: {
      id: "villa-3d-scrub",
      trigger: section,
      start: "top top",
      end: "bottom bottom",
      scrub: 0.95,
      onUpdate: (self) => syncBeatUI(self.progress)
    }
  });

  // Reliable Color-interpolated Lighting Mood Toggle (Morning Mist / Golden Hour / Shillong Dusk)
  const moodBtns = document.querySelectorAll("[data-mood]");
  let activeMoodKey = "morning";
  let moodTween = null;

  moodBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.getAttribute("data-mood");
      const targetMood = MOODS[key];
      if (!targetMood || key === activeMoodKey) return;

      moodBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
      stage.dataset.mood = key;

      const startSky = scene.background.clone();
      const endSky = new THREE.Color(targetMood.skyHex);
      const startFog = scene.fog.color.clone();
      const endFog = new THREE.Color(targetMood.fogHex);
      const startSunCol = sun.color.clone();
      const endSunCol = new THREE.Color(targetMood.sunColor);

      const startHemiSky = hemi.color.clone();
      const endHemiSky = new THREE.Color(targetMood.hemiSky);
      const startHemiGround = hemi.groundColor.clone();
      const endHemiGround = new THREE.Color(targetMood.hemiGround);

      const startFogDen = scene.fog.density;
      const startSunInt = sun.intensity;
      const startSunPos = sun.position.clone();
      const endSunPos = new THREE.Vector3(...targetMood.sunPos);
      const startHemiInt = hemi.intensity;
      const startIntLight = interiorLightA.intensity;
      const startEmissive = warmInteriorMat.emissiveIntensity;
      const startExposure = renderer.toneMappingExposure;

      if (moodTween) moodTween.kill();
      const mix = { t: 0 };
      moodTween = gsap.to(mix, {
        t: 1,
        duration: 0.95,
        ease: "power2.inOut",
        onUpdate: () => {
          const k = mix.t;
          scene.background.lerpColors(startSky, endSky, k);
          scene.fog.color.lerpColors(startFog, endFog, k);
          scene.fog.density = THREE.MathUtils.lerp(startFogDen, targetMood.fogDensity, k);
          sun.color.lerpColors(startSunCol, endSunCol, k);
          sun.intensity = THREE.MathUtils.lerp(startSunInt, targetMood.sunIntensity, k);
          sun.position.lerpVectors(startSunPos, endSunPos, k);
          hemi.color.lerpColors(startHemiSky, endHemiSky, k);
          hemi.groundColor.lerpColors(startHemiGround, endHemiGround, k);
          hemi.intensity = THREE.MathUtils.lerp(startHemiInt, targetMood.hemiIntensity, k);

          const curLight = THREE.MathUtils.lerp(startIntLight, targetMood.interiorIntensity, k);
          interiorLightA.intensity = curLight;
          interiorLightB.intensity = curLight;
          verandaLight.intensity = curLight * 0.65;
          warmInteriorMat.emissiveIntensity = THREE.MathUtils.lerp(startEmissive, targetMood.emissiveBoost, k);
          renderer.toneMappingExposure = THREE.MathUtils.lerp(startExposure, targetMood.exposure, k);
        }
      });

      activeMoodKey = key;
    });
  });

  // Pause render loop only when section is completely outside viewport
  let isVisible = true;
  const observer = new IntersectionObserver(
    (entries) => {
      isVisible = entries[0]?.isIntersecting ?? true;
    },
    { threshold: 0.01 }
  );
  observer.observe(section);

  const onResize = () => {
    const w = stage.clientWidth;
    const h = Math.max(1, stage.clientHeight);
    camera.aspect = w / h;
    camera.fov = w < 768 ? 52 : 39;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  };
  window.addEventListener("resize", onResize);

  const timer = new THREE.Timer();
  timer.connect(document);

  const camPos = new THREE.Vector3();
  const camTarget = new THREE.Vector3();

  renderer.setAnimationLoop(() => {
    if (!isVisible) return;
    timer.update();
    const t = timer.getElapsed();

    pointerOffset.x += (pointerOffset.tx - pointerOffset.x) * 0.06;
    pointerOffset.y += (pointerOffset.ty - pointerOffset.y) * 0.06;

    const p = THREE.MathUtils.clamp(scrollState.progress, 0, 1);
    camCurve.getPointAt(p, camPos);
    targetCurve.getPointAt(p, camTarget);

    camera.position.set(
      camPos.x + pointerOffset.x,
      camPos.y + pointerOffset.y,
      camPos.z
    );
    camera.lookAt(camTarget);

    for (const item of mistSprites) {
      item.sp.position.x = item.baseX + Math.sin(t * item.speed) * 2.4;
    }

    renderer.render(scene, camera);
  });
}
