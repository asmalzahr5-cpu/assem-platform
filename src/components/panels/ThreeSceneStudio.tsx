import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  BookmarkPlus,
  ChevronDown,
  ChevronUp,
  Compass,
  Eye,
  Orbit,
  Pause,
  Play,
  RotateCcw,
  Sun,
} from 'lucide-react';
import { auth, authFetch } from '../../firebase';
import { saveLocalWorkspaceItem } from '../../utils/localToolsFallback';

export type SceneExhibitId = 'observatory' | 'citadel' | 'phoenix' | 'orrery';
export type SceneMoodId = 'cosmic-dawn' | 'royal-gold' | 'deep-indigo';

interface CameraPreset {
  id: string;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

const EXHIBITS: Array<{ id: SceneExhibitId; label: string; subtitle: string }> = [
  { id: 'observatory', label: 'المرصد الكوني', subtitle: 'قبة فلكية وتلسكوب نحاسي دوار' },
  { id: 'citadel', label: 'قلعة المكتبة البلورية', subtitle: 'برج معرفي وحلقات ذاكرة مضيئة' },
  { id: 'phoenix', label: 'نُصُب العنقاء الذهبي', subtitle: 'جناحا العنقاء حول قلب متوهج' },
  { id: 'orrery', label: 'منظومة الأفلاك', subtitle: 'مدارات كوكبية متداخلة ثلاثية الأبعاد' },
];

const MOODS: Record<
  SceneMoodId,
  {
    label: string;
    skyHex: number;
    fogDensity: number;
    keyHex: number;
    hemiSky: number;
    hemiGround: number;
    exposure: number;
  }
> = {
  'cosmic-dawn': {
    label: 'فجر كوني',
    skyHex: 0x071024,
    fogDensity: 0.022,
    keyHex: 0xffe4b5,
    hemiSky: 0x4cc9f0,
    hemiGround: 0x11172a,
    exposure: 1.08,
  },
  'royal-gold': {
    label: 'شفق ذهبي',
    skyHex: 0x160f1f,
    fogDensity: 0.02,
    keyHex: 0xffc870,
    hemiSky: 0xf4a261,
    hemiGround: 0x1a1220,
    exposure: 1.12,
  },
  'deep-indigo': {
    label: 'ليلة سحيقة',
    skyHex: 0x040712,
    fogDensity: 0.026,
    keyHex: 0xbae6fd,
    hemiSky: 0x38bdf8,
    hemiGround: 0x090d16,
    exposure: 1.02,
  },
};

const CAMERA_PRESETS: CameraPreset[] = [
  { id: 'hero', label: 'زاوية البانوراما', position: [9.5, 6.2, 11.5], target: [0, 2.0, 0] },
  { id: 'closeup', label: 'قرب تفصيلي', position: [4.2, 3.4, 5.2], target: [0, 2.2, 0] },
  { id: 'aerial', label: 'نظرة علوية', position: [0.2, 14.5, 6.5], target: [0, 1.5, 0] },
  { id: 'low', label: 'منظور مهيب', position: [-8.5, 2.1, 8.8], target: [0, 2.6, 0] },
];

function createGroundCanvasTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0b1224';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle concentric astronomical stone tiles
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
  ctx.lineWidth = 2;
  for (let r = 32; r <= 240; r += 32) {
    ctx.beginPath();
    ctx.arc(256, 256, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.11)';
  for (let i = 0; i < 16; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 32, 0);
    ctx.lineTo(i * 32, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i * 32);
    ctx.lineTo(512, i * 32);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

function createMetalAccentTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#c89b3c');
  grad.addColorStop(0.5, '#f6d365');
  grad.addColorStop(1, '#9d6b1e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  for (let y = 0; y < 256; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildCompositeExhibit(
  exhibit: SceneExhibitId,
  goldTex: THREE.CanvasTexture
): { root: THREE.Group; animators: Array<(t: number, dt: number) => void> } {
  const root = new THREE.Group();
  const animators: Array<(t: number, dt: number) => void> = [];

  const obsidianMat = new THREE.MeshStandardMaterial({
    color: 0x16213e,
    roughness: 0.42,
    metalness: 0.35,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    map: goldTex,
    roughness: 0.28,
    metalness: 0.85,
  });
  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.35,
    roughness: 0.12,
    metalness: 0.15,
    transmission: 0.35,
    thickness: 0.8,
  });
  const warmGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.9,
    roughness: 0.2,
    metalness: 0.4,
  });

  // Shared carved circular stepped plinth (4 parts)
  const step1 = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.6, 0.35, 48), obsidianMat);
  step1.position.y = 0.175;
  step1.receiveShadow = true;
  step1.castShadow = true;
  root.add(step1);

  const step2 = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.7, 0.35, 48), obsidianMat);
  step2.position.y = 0.52;
  step2.receiveShadow = true;
  step2.castShadow = true;
  root.add(step2);

  const rimRing = new THREE.Mesh(new THREE.TorusGeometry(3.45, 0.08, 16, 64), brassMat);
  rimRing.rotation.x = Math.PI / 2;
  rimRing.position.y = 0.7;
  root.add(rimRing);

  if (exhibit === 'observatory') {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.35, 2.0, 32), obsidianMat);
    drum.position.y = 1.7;
    drum.castShadow = true;
    drum.receiveShadow = true;
    root.add(drum);

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(2.15, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.55),
      brassMat
    );
    dome.position.y = 2.65;
    dome.castShadow = true;
    root.add(dome);

    const scopeGroup = new THREE.Group();
    scopeGroup.position.set(0, 3.4, 0.6);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 3.2, 24), brassMat);
    tube.rotation.x = Math.PI / 3;
    tube.position.z = 0.9;
    tube.castShadow = true;
    scopeGroup.add(tube);

    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.12, 24), crystalMat);
    lens.rotation.x = Math.PI / 3;
    lens.position.set(0, 0.8, 2.28);
    scopeGroup.add(lens);
    root.add(scopeGroup);

    const gyro1 = new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.07, 16, 64), crystalMat);
    gyro1.position.y = 3.2;
    root.add(gyro1);

    const sat = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), warmGlowMat);
    root.add(sat);

    animators.push((t) => {
      dome.rotation.y = t * 0.25;
      scopeGroup.rotation.y = Math.sin(t * 0.6) * 0.45;
      gyro1.rotation.x = Math.PI / 3 + t * 0.4;
      gyro1.rotation.y = t * 0.55;
      sat.position.set(Math.cos(t * 1.1) * 3.1, 3.2 + Math.sin(t * 1.7) * 0.4, Math.sin(t * 1.1) * 3.1);
      sat.rotation.y = t * 2.0;
    });
  } else if (exhibit === 'citadel') {
    const coreTower = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.45, 4.0, 8), obsidianMat);
    coreTower.position.y = 2.7;
    coreTower.castShadow = true;
    root.add(coreTower);

    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.98, 2.1, 8), crystalMat);
    spire.position.y = 5.75;
    spire.castShadow = true;
    root.add(spire);

    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 2.7, 8), obsidianMat);
      col.position.set(Math.cos(ang) * 2.2, 2.05, Math.sin(ang) * 2.2);
      col.castShadow = true;
      root.add(col);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.9, 8), brassMat);
      cap.position.set(Math.cos(ang) * 2.2, 3.85, Math.sin(ang) * 2.2);
      root.add(cap);
    }

    const halo = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.06, 16, 64), warmGlowMat);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 4.6;
    root.add(halo);

    const prisms: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const p = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), crystalMat);
      root.add(p);
      prisms.push(p);
    }

    animators.push((t) => {
      halo.rotation.z = t * 0.5;
      halo.position.y = 4.6 + Math.sin(t * 1.4) * 0.18;
      spire.rotation.y = t * 0.4;
      prisms.forEach((p, idx) => {
        const a = t * 1.2 + (idx * Math.PI * 2) / 3;
        p.position.set(Math.cos(a) * 2.55, 4.6 + Math.sin(t * 2 + idx) * 0.28, Math.sin(a) * 2.55);
        p.rotation.y = t * 1.8;
      });
    });
  } else if (exhibit === 'phoenix') {
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.1, 1.6, 12), obsidianMat);
    pedestal.position.y = 1.5;
    pedestal.castShadow = true;
    root.add(pedestal);

    const phoenixGroup = new THREE.Group();
    phoenixGroup.position.y = 3.2;
    root.add(phoenixGroup);

    const heartCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 1), warmGlowMat);
    phoenixGroup.add(heartCore);

    const crownOrb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 24), crystalMat);
    crownOrb.position.y = 1.45;
    phoenixGroup.add(crownOrb);

    for (const side of [-1, 1]) {
      for (let tier = 0; tier < 3; tier++) {
        const feather = new THREE.Mesh(
          new THREE.BoxGeometry(1.75 - tier * 0.35, 0.22, 0.45),
          tier === 1 ? brassMat : warmGlowMat
        );
        feather.position.set(side * (1.25 - tier * 0.15), 0.3 - tier * 0.42, -tier * 0.12);
        feather.rotation.z = side * (0.45 - tier * 0.14);
        feather.castShadow = true;
        phoenixGroup.add(feather);
      }
    }

    const flameRing = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.08, 16, 64), warmGlowMat);
    flameRing.rotation.x = Math.PI / 2;
    flameRing.position.y = 2.4;
    root.add(flameRing);

    animators.push((t) => {
      phoenixGroup.position.y = 3.3 + Math.sin(t * 1.8) * 0.25;
      phoenixGroup.rotation.y = Math.sin(t * 0.5) * 0.35;
      flameRing.rotation.z = t * 0.7;
      crownOrb.rotation.y = t * 2.2;
    });
  } else {
    // 'orrery'
    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.85, 1.8, 24), brassMat);
    column.position.y = 1.6;
    column.castShadow = true;
    root.add(column);

    const star = new THREE.Mesh(new THREE.SphereGeometry(0.82, 32, 32), warmGlowMat);
    star.position.y = 3.2;
    root.add(star);

    const rings: THREE.Mesh[] = [];
    const planets: Array<{ mesh: THREE.Mesh; radius: number; speed: number; tilt: number }> = [];
    const ringRadii = [1.7, 2.55, 3.4];
    const planetColors = [0x38bdf8, 0xc084fc, 0x34d399];

    ringRadii.forEach((rad, idx) => {
      const rMesh = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.045, 12, 64), brassMat);
      rMesh.position.y = 3.2;
      rMesh.rotation.x = Math.PI / 2 + (idx - 1) * 0.25;
      rMesh.rotation.y = idx * 0.35;
      root.add(rMesh);
      rings.push(rMesh);

      const pMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.24 + idx * 0.06, 24, 24),
        new THREE.MeshStandardMaterial({
          color: planetColors[idx],
          roughness: 0.35,
          metalness: 0.2,
          emissive: planetColors[idx],
          emissiveIntensity: 0.25,
        })
      );
      pMesh.castShadow = true;
      root.add(pMesh);
      planets.push({
        mesh: pMesh,
        radius: rad,
        speed: 1.2 - idx * 0.32,
        tilt: (idx - 1) * 0.25,
      });
    });

    animators.push((t) => {
      star.rotation.y = t * 0.6;
      planets.forEach((p, idx) => {
        const a = t * p.speed + idx * 2.1;
        p.mesh.position.set(
          Math.cos(a) * p.radius,
          3.2 + Math.sin(a) * Math.sin(p.tilt) * p.radius * 0.65,
          Math.sin(a) * p.radius
        );
        p.mesh.rotation.y = t * 1.4;
      });
      rings.forEach((r, idx) => {
        r.rotation.z = t * (0.15 + idx * 0.08);
      });
    });
  }

  return { root, animators };
}

interface ThreeSceneStudioProps {
  onToast: (msg: string) => void;
  variant?: 'cosmic' | 'whatsapp' | 'facebook';
  defaultMood?: SceneMoodId;
  defaultAutoRotate?: boolean;
}

export const ThreeSceneStudio: React.FC<ThreeSceneStudioProps> = ({
  onToast,
  variant = 'cosmic',
  defaultMood = 'cosmic-dawn',
  defaultAutoRotate = true,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [exhibit, setExhibit] = useState<SceneExhibitId>('observatory');
  const [mood, setMood] = useState<SceneMoodId>(defaultMood);
  const [autoRotate, setAutoRotate] = useState<boolean>(defaultAutoRotate);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [savingPreset, setSavingPreset] = useState<boolean>(false);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState<number>(0);

  const cameraTweenRef = useRef<{
    active: boolean;
    position: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    position: new THREE.Vector3(9.5, 6.2, 11.5),
    target: new THREE.Vector3(0, 2.0, 0),
  });

  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const autoRotateRef = useRef<boolean>(autoRotate);
  autoRotateRef.current = autoRotate;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    setWebglError(null);
    const width = Math.max(320, container.clientWidth);
    const height = Math.max(320, container.clientHeight);
    const moodCfg = MOODS[mood];

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('متصفحك أو جهازك لا يدعم تسريع الرسوميات WebGL حالياً.');
      return;
    }

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      setWebglError('تم إيقاف سياق الرسوميات ثلاثية الأبعاد مؤقتاً.');
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const gl = renderer.getContext();
    let isSoftwareGl = false;
    try {
      const glRendererName = String(gl.getParameter(gl.RENDERER) || '').toLowerCase();
      if (
        glRendererName.includes('swiftshader') ||
        glRendererName.includes('llvmpipe') ||
        glRendererName.includes('software')
      ) {
        isSoftwareGl = true;
      }
    } catch {
      isSoftwareGl = false;
    }

    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = moodCfg.exposure;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(moodCfg.skyHex);
    scene.fog = new THREE.FogExp2(moodCfg.skyHex, moodCfg.fogDensity);

    let pmremGen: THREE.PMREMGenerator | null = null;
    let envRT: THREE.WebGLRenderTarget | null = null;
    if (!isSoftwareGl) {
      pmremGen = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      envRT = pmremGen.fromScene(roomEnv, 0.04);
      scene.environment = envRT.texture;
      scene.environmentIntensity = 0.65;
      roomEnv.dispose();
    }

    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 140);
    camera.position.set(9.5, 6.2, 11.5);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.target.set(0, 2.0, 0);
    controls.minDistance = 4;
    controls.maxDistance = 26;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.autoRotate = autoRotateRef.current;
    controls.autoRotateSpeed = 0.65;
    controlsRef.current = controls;

    // Warm Key + Cool Sky Fill Lighting
    const hemiLight = new THREE.HemisphereLight(moodCfg.hemiSky, moodCfg.hemiGround, 0.72);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(moodCfg.keyHex, 2.1);
    keyLight.position.set(10, 14, 9);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 42;
      keyLight.shadow.camera.left = -10;
      keyLight.shadow.camera.right = 10;
      keyLight.shadow.camera.top = 10;
      keyLight.shadow.camera.bottom = -10;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.85);
    rimLight.position.set(-9, 7, -8);
    scene.add(rimLight);

    // Textured Ground Disc & Starfield
    const groundTex = createGroundCanvasTexture();
    const groundGeo = new THREE.CircleGeometry(36, 64);
    const groundMat = new THREE.MeshStandardMaterial({
      map: groundTex,
      roughness: 0.75,
      metalness: 0.25,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const starCount = isSoftwareGl ? 320 : 750;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 22 + Math.random() * 48;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.44;
      starPos[i * 3] = r * Math.cos(theta) * Math.sin(phi);
      starPos[i * 3 + 1] = Math.max(2, r * Math.cos(phi));
      starPos[i * 3 + 2] = r * Math.sin(theta) * Math.sin(phi);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xe0f2fe,
      size: 0.18,
      transparent: true,
      opacity: 0.82,
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    const goldTex = createMetalAccentTexture();
    const { root: exhibitRoot, animators } = buildCompositeExhibit(exhibit, goldTex);
    scene.add(exhibitRoot);

    const onControlsStart = () => {
      cameraTweenRef.current.active = false;
    };
    controls.addEventListener('start', onControlsStart);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(300, entry.contentRect.width);
        const h = Math.max(300, entry.contentRect.height);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    let rafId = 0;
    let lastTime = performance.now();
    let elapsedTotal = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsedTotal += dt;

      controls.autoRotate = autoRotateRef.current && !cameraTweenRef.current.active;

      if (cameraTweenRef.current.active) {
        const alpha = 1 - Math.exp(-5.5 * dt);
        camera.position.lerp(cameraTweenRef.current.position, alpha);
        controls.target.lerp(cameraTweenRef.current.target, alpha);
        if (
          camera.position.distanceTo(cameraTweenRef.current.position) < 0.05 &&
          controls.target.distanceTo(cameraTweenRef.current.target) < 0.05
        ) {
          cameraTweenRef.current.active = false;
        }
      }

      for (const fn of animators) {
        fn(elapsedTotal, dt);
      }
      stars.rotation.y += dt * 0.015;

      controls.update();
      renderer.render(scene, camera);
    };

    animate();

      return () => {
        cancelAnimationFrame(rafId);
        resizeObserver.disconnect();
        renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
        controls.removeEventListener('start', onControlsStart);
        controls.dispose();
        groundTex.dispose();
        goldTex.dispose();
        envRT?.dispose();
        pmremGen?.dispose();
        scene.traverse((obj) => {
          if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
            obj.geometry.dispose();
            if (Array.isArray(obj.material)) {
              obj.material.forEach((m) => m.dispose());
            } else {
              obj.material.dispose();
            }
          }
        });
        renderer.dispose();
      };
    }, [exhibit, mood, retryToken]);

  const applyCameraPreset = (preset: CameraPreset) => {
    cameraTweenRef.current = {
      active: true,
      position: new THREE.Vector3(...preset.position),
      target: new THREE.Vector3(...preset.target),
    };
  };

  const handleSavePresetToSql = async () => {
    setSavingPreset(true);
    const activeExhibit = EXHIBITS.find((e) => e.id === exhibit)!;
    const camPos = cameraRef.current
      ? [
          Number(cameraRef.current.position.x.toFixed(2)),
          Number(cameraRef.current.position.y.toFixed(2)),
          Number(cameraRef.current.position.z.toFixed(2)),
        ]
      : [9.5, 6.2, 11.5];
    const payload = {
      toolType: 'scene_preset',
      title: `مشهد 3D: ${activeExhibit.label}`,
      inputSummary: `الإضاءة: ${MOODS[mood].label} | الكاميرا: (${camPos.join(', ')})`,
      outputJson: { exhibit, mood, cameraPosition: camPos },
    };
    try {
      if (auth.currentUser) {
        const res = await authFetch('/api/sql/workspace', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (res.ok && (res.headers.get('content-type') || '').includes('application/json')) {
          onToast('تم حفظ تكوين المشهد ثلاثي الأبعاد في Cloud SQL بنجاح!');
          return;
        }
      }
      saveLocalWorkspaceItem(payload);
      onToast('تم حفظ تكوين المشهد ثلاثي الأبعاد في الأرشيف المحلي بنجاح!');
    } catch {
      saveLocalWorkspaceItem(payload);
      onToast('تم حفظ تكوين المشهد ثلاثي الأبعاد في الأرشيف المحلي بنجاح!');
    } finally {
      setSavingPreset(false);
    }
  };

  const frameBorder =
    variant === 'whatsapp'
      ? 'border-[#2a3942] bg-[#0b141a]'
      : variant === 'facebook'
      ? 'border-[#3e4042] bg-[#18191a]'
      : 'border-cyan-400/35 bg-[#040712]';

  const activeInfo = EXHIBITS.find((e) => e.id === exhibit) || EXHIBITS[0];

  return (
    <div
      className={`relative w-full h-[540px] sm:h-[620px] rounded-2xl border overflow-hidden select-none ${frameBorder}`}
    >
      {/* Full-bleed WebGL Viewport */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {webglError && (
        <div
          dir="rtl"
          className="absolute inset-0 z-30 bg-slate-950/95 flex flex-col items-center justify-center text-center p-6 gap-3"
        >
          <Orbit className="w-12 h-12 text-amber-300" />
          <h4 className="font-display font-black text-base text-white">تعذر تشغيل العارض ثلاثي الأبعاد</h4>
          <p className="text-xs text-slate-300 max-w-md">{webglError}</p>
          <button
            type="button"
            onClick={() => setRetryToken((t) => t + 1)}
            className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-display font-extrabold text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>إعادة المحاولة</span>
          </button>
        </div>
      )}

      {/* Top Overlay Strip (Solid translucent dark surface, NO backdrop-filter over WebGL) */}
      <div className="pointer-events-none absolute top-3 inset-x-3 flex items-start justify-between gap-2">
        <div className="pointer-events-auto rounded-xl bg-slate-950/88 border border-cyan-400/35 px-3.5 py-2 text-right shadow-lg">
          <div className="flex items-center gap-2">
            <Orbit className="w-4 h-4 text-cyan-300 shrink-0" />
            <h3 className="font-display font-extrabold text-sm text-white">
              {activeInfo.label}
            </h3>
          </div>
          <p className="text-[11px] text-slate-300 mt-0.5">{activeInfo.subtitle}</p>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAutoRotate((prev) => !prev)}
            className="px-2.5 py-1.5 rounded-lg bg-slate-950/90 hover:bg-slate-800 border border-white/20 text-[11px] font-bold text-slate-100 flex items-center gap-1.5 cursor-pointer"
            title="تبديل الدوران التلقائي"
          >
            {autoRotate ? <Pause className="w-3.5 h-3.5 text-amber-300" /> : <Play className="w-3.5 h-3.5 text-cyan-300" />}
            <span>{autoRotate ? 'إيقاف الدوران' : 'تدوير تلقائي'}</span>
          </button>
          <button
            type="button"
            onClick={handleSavePresetToSql}
            disabled={savingPreset}
            className="px-2.5 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-[11px] font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <BookmarkPlus className="w-3.5 h-3.5" />
            <span>{savingPreset ? 'جاري الحفظ...' : 'حفظ في SQL'}</span>
          </button>
        </div>
      </div>

      {/* Compact Collapsible Bottom Control Dock (<= 15% height, NO backdrop-filter) */}
      <div className="absolute bottom-3 inset-x-3 flex flex-col items-center pointer-events-none">
        <div className="pointer-events-auto w-full max-w-4xl rounded-xl bg-slate-950/92 border border-cyan-400/35 px-3 py-2 shadow-2xl">
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {EXHIBITS.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => setExhibit(ex.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer border ${
                    exhibit === ex.id
                      ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                      : 'bg-slate-900 text-slate-200 border-white/15 hover:border-cyan-400/45'
                  }`}
                >
                  {ex.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setDockCollapsed((c) => !c)}
              className="px-2 py-1 rounded-lg bg-slate-900 border border-white/15 text-[11px] text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer shrink-0"
            >
              {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              <span>{dockCollapsed ? 'الكاميرا والإضاءة' : 'طيّ'}</span>
            </button>
          </div>

          {!dockCollapsed && (
            <div className="mt-2 pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10.5px] text-slate-400 flex items-center gap-1 ml-1">
                  <Eye className="w-3 h-3 text-cyan-300" />
                  الكاميرا:
                </span>
                {CAMERA_PRESETS.map((cp) => (
                  <button
                    key={cp.id}
                    type="button"
                    onClick={() => applyCameraPreset(cp)}
                    className="px-2 py-0.5 rounded-md bg-slate-900 hover:bg-slate-800 border border-white/15 text-[10.5px] font-semibold text-slate-200 cursor-pointer"
                  >
                    {cp.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => applyCameraPreset(CAMERA_PRESETS[0])}
                  className="p-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-white/15 text-slate-300 cursor-pointer"
                  title="إعادة ضبط المنظور"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10.5px] text-slate-400 flex items-center gap-1 ml-1">
                  <Sun className="w-3 h-3 text-amber-300" />
                  الإضاءة:
                </span>
                {(Object.keys(MOODS) as SceneMoodId[]).map((mKey) => (
                  <button
                    key={mKey}
                    type="button"
                    onClick={() => setMood(mKey)}
                    className={`px-2 py-0.5 rounded-md text-[10.5px] font-semibold border cursor-pointer ${
                      mood === mKey
                        ? 'bg-amber-400 text-slate-950 border-amber-300'
                        : 'bg-slate-900 text-slate-300 border-white/15 hover:border-amber-300/45'
                    }`}
                  >
                    {MOODS[mKey].label}
                  </button>
                ))}
                <span className="hidden sm:inline-flex items-center gap-1 text-[10px] text-slate-400 mr-1">
                  <Compass className="w-3 h-3" />
                  اسحب للتدوير • مرر للتكبير
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
