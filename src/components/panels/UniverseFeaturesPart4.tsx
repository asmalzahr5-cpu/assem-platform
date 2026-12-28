import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Compass,
  Landmark,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Timer,
  Trees,
} from 'lucide-react';
import type { Novel } from '../../types';
import type { UniverseFeatureId } from '../../utils/universeHubStore';
import type { UniverseTabCommonProps } from './UniverseFeaturesPart1';
import { attachStudioEnvironment, detectSoftwareWebGL } from '../../utils/threeStudioHelper';

const FeatureSettingsShell: React.FC<{
  title: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}> = ({ title, open, onToggle, children }) => (
  <div className="rounded-2xl border border-cyan-400/30 bg-slate-900/85 overflow-hidden">
    <button
      type="button"
      onClick={onToggle}
      className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-extrabold text-cyan-200 hover:bg-cyan-500/10 cursor-pointer"
    >
      <span className="flex items-center gap-2">
        <SlidersHorizontal className="w-4 h-4 text-cyan-300" />
        <span>إعدادات {title} المفصلة</span>
      </span>
      <span className="text-[11px] text-amber-200">{open ? 'إخفاء ▲' : 'عرض الإعدادات ▼'}</span>
    </button>
    {open && (
      <div className="p-3.5 border-t border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        {children}
      </div>
    )}
  </div>
);

function buildBookPlaqueTexture(
  title: string,
  author: string,
  badge: string,
  accentHex: string,
  bgHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 700;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 512, 700);
    grad.addColorStop(0, bgHex);
    grad.addColorStop(1, '#030712');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 700);

    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 10;
    ctx.strokeRect(24, 24, 464, 652);

    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    ctx.strokeRect(40, 40, 432, 620);

    ctx.direction = 'rtl';
    ctx.textAlign = 'center';

    ctx.fillStyle = accentHex;
    ctx.font = '700 24px Cairo, Arial, sans-serif';
    ctx.fillText(badge || 'معرض منصة عاصم', 256, 108);

    ctx.beginPath();
    ctx.arc(256, 225, 58, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = accentHex;
    ctx.stroke();
    ctx.fillStyle = '#fde68a';
    ctx.font = '900 44px Cairo, Arial, sans-serif';
    ctx.fillText('📖', 256, 242);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 34px Cairo, Arial, sans-serif';
    const words = title.split(/\s+/).filter(Boolean);
    const lines: string[] = [];
    let current = '';
    for (const w of words) {
      const candidate = current ? `${current} ${w}` : w;
      if (candidate.length > 18 && current) {
        lines.push(current);
        current = w;
      } else {
        current = candidate;
      }
    }
    if (current) lines.push(current);
    lines.slice(0, 3).forEach((line, idx) => {
      ctx.fillText(line, 256, 355 + idx * 52);
    });

    ctx.fillStyle = '#bae6fd';
    ctx.font = '700 25px Cairo, Arial, sans-serif';
    ctx.fillText(author || 'مكتبة عاصم', 256, 565);

    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '600 18px Cairo, Arial, sans-serif';
    ctx.fillText('اضغط لفحص المخطوطة والقراءة', 256, 622);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function buildMarbleFloorTexture(accentHex: string, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#070b1a';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = accentHex;
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = 3;
    for (let i = 0; i <= 512; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.14;
    ctx.beginPath();
    ctx.arc(256, 256, 210, 0, Math.PI * 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

export const UniverseFeaturesPart4: React.FC<
  UniverseTabCommonProps & {
    activeFeature: UniverseFeatureId;
    novels: Novel[];
    onOpenNovel?: (novelId: string) => void;
    onAddPost?: (content: string, category?: string) => void | Promise<void>;
  }
> = ({
  activeFeature,
  state,
  updateState,
  updateSettings,
  userName,
  novels,
  onOpenNovel,
  onAddPost,
  onToast,
}) => {
  const [settingsOpen, setSettingsOpen] = useState(false);

  // =========================================================================
  // 17. VIRTUAL 3D WALKABLE MUSEUM
  // =========================================================================
  const museumMountRef = useRef<HTMLDivElement | null>(null);
  const museumCamStateRef = useRef({
    targetX: 0,
    targetZ: 7.4,
    targetYaw: 0,
    currX: 0,
    currZ: 7.4,
    currYaw: 0,
  });
  const pressedKeysRef = useRef<Record<string, boolean>>({});
  const museumSettingsRef = useRef(state.settings);
  museumSettingsRef.current = state.settings;

  const museumNovels = useMemo(() => {
    const count = state.settings.museumExhibitCount || 6;
    const picked = novels.slice(0, count);
    if (picked.length > 0) return picked;
    return [
      {
        id: 'fallback-1',
        title: 'وريث العنقاء: رمح الثأر',
        author: 'عاصم زاهر',
        gradeLabel: 'فانتازيا ملحمية',
        tagline: 'ملحمة السماء والأجنحة الخالدة',
        coverTheme: 'phoenix',
        chapters: [],
      } as Novel,
    ];
  }, [novels, state.settings.museumExhibitCount]);

  const [selectedMuseumNovel, setSelectedMuseumNovel] = useState<Novel | null>(
    () => museumNovels[0] || null
  );

  useEffect(() => {
    if (!selectedMuseumNovel && museumNovels[0]) {
      setSelectedMuseumNovel(museumNovels[0]);
    }
  }, [museumNovels, selectedMuseumNovel]);

  const nudgeMuseum = (forward: number, strafe: number, yawDelta: number) => {
    const s = museumCamStateRef.current;
    s.targetYaw += yawDelta;
    const sin = Math.sin(s.targetYaw);
    const cos = Math.cos(s.targetYaw);
    const nextX = s.targetX - sin * forward + cos * strafe;
    const nextZ = s.targetZ - cos * forward - sin * strafe;
    const dist = Math.hypot(nextX, nextZ);
    if (dist <= 11.5) {
      s.targetX = nextX;
      s.targetZ = nextZ;
    }
  };

  useEffect(() => {
    if (activeFeature !== 'virtual_museum') return;
    const container = museumMountRef.current;
    if (!container) return;

    const isSwWebGL = detectSoftwareWebGL();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSwWebGL,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSwWebGL ? 1 : 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const initW = Math.max(container.clientWidth, 320);
    const initH = Math.max(container.clientHeight, 320);
    renderer.setSize(initW, initH);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const mood = state.settings.museumLightingMood;
    const moodPalette =
      mood === 'cosmic_cyan'
        ? { bg: 0x030b1e, accent: '#22d3ee', lightHex: 0x38bdf8, floorHex: '#22d3ee' }
        : mood === 'emerald_archive'
        ? { bg: 0x021712, accent: '#34d399', lightHex: 0x10b981, floorHex: '#34d399' }
        : { bg: 0x0a0717, accent: '#fbbf24', lightHex: 0xfbbf24, floorHex: '#f59e0b' };

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(moodPalette.bg);
    scene.fog = new THREE.FogExp2(moodPalette.bg, 0.032);
    const disposeEnv = attachStudioEnvironment(renderer, scene);

    const camera = new THREE.PerspectiveCamera(56, initW / initH, 0.1, 80);
    camera.position.set(0, 1.75, 7.4);

    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x0f172a, 0.75);
    scene.add(hemi);
    const keyDir = new THREE.DirectionalLight(0xfffbeb, 1.25);
    keyDir.position.set(8, 14, 10);
    scene.add(keyDir);
    const centerLight = new THREE.PointLight(moodPalette.lightHex, 3.2, 24, 1.5);
    centerLight.position.set(0, 4.2, 0);
    scene.add(centerLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const disposables: Array<{ dispose: () => void }> = [];

    // Floor & ceiling halo
    const floorTex = buildMarbleFloorTexture(moodPalette.floorHex, maxAniso);
    disposables.push(floorTex);
    const floorGeo = new THREE.CircleGeometry(14, 48);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.25,
      metalness: 0.55,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    scene.add(floorMesh);
    disposables.push(floorGeo, floorMat);

    const haloGeo = new THREE.TorusGeometry(9.6, 0.12, 16, 64);
    const haloMat = new THREE.MeshStandardMaterial({
      color: moodPalette.lightHex,
      emissive: moodPalette.lightHex,
      emissiveIntensity: 0.85,
      metalness: 0.8,
      roughness: 0.2,
    });
    const haloMesh = new THREE.Mesh(haloGeo, haloMat);
    haloMesh.rotation.x = Math.PI / 2;
    haloMesh.position.y = 5.4;
    scene.add(haloMesh);
    disposables.push(haloGeo, haloMat);

    // Architectural columns around perimeter
    const colBaseGeo = new THREE.CylinderGeometry(0.45, 0.52, 0.35, 16);
    const colShaftGeo = new THREE.CylinderGeometry(0.28, 0.32, 5.1, 16);
    const colMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.35,
      metalness: 0.65,
    });
    disposables.push(colBaseGeo, colShaftGeo, colMat);
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const colGroup = new THREE.Group();
      const base = new THREE.Mesh(colBaseGeo, colMat);
      base.position.y = 0.175;
      const shaft = new THREE.Mesh(colShaftGeo, colMat);
      shaft.position.y = 2.75;
      colGroup.add(base, shaft);
      colGroup.position.set(Math.cos(ang) * 11.4, 0, Math.sin(ang) * 11.4);
      scene.add(colGroup);
    }

    // Center crystal astrolabe sculpture
    const centerGroup = new THREE.Group();
    const cPlinthGeo = new THREE.CylinderGeometry(1.1, 1.35, 0.75, 24);
    const cPlinthMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.75,
      roughness: 0.25,
    });
    const cOrbGeo = new THREE.OctahedronGeometry(0.68, 1);
    const cOrbMat = new THREE.MeshStandardMaterial({
      color: moodPalette.lightHex,
      emissive: moodPalette.lightHex,
      emissiveIntensity: 0.5,
      metalness: 0.9,
      roughness: 0.15,
    });
    const cRingGeo = new THREE.TorusGeometry(0.95, 0.045, 12, 48);
    const cOrb = new THREE.Mesh(cOrbGeo, cOrbMat);
    cOrb.position.y = 1.95;
    const cRing = new THREE.Mesh(cRingGeo, haloMat);
    cRing.position.y = 1.95;
    centerGroup.add(new THREE.Mesh(cPlinthGeo, cPlinthMat), cOrb, cRing);
    centerGroup.children[0].position.y = 0.375;
    scene.add(centerGroup);
    disposables.push(cPlinthGeo, cPlinthMat, cOrbGeo, cOrbMat, cRingGeo);

    // Exhibit pedestals built dynamically from novels
    const pedBaseGeo = new THREE.BoxGeometry(1.35, 0.28, 1.35);
    const pedColGeo = new THREE.CylinderGeometry(0.42, 0.5, 0.95, 20);
    const pedRimGeo = new THREE.TorusGeometry(0.55, 0.04, 12, 32);
    const pedBodyMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.3,
      metalness: 0.7,
    });
    const pedGoldMat = new THREE.MeshStandardMaterial({
      color: moodPalette.lightHex,
      roughness: 0.22,
      metalness: 0.88,
    });
    const bookGeo = new THREE.BoxGeometry(0.95, 1.32, 0.14);
    const spineMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.35,
      metalness: 0.65,
    });
    disposables.push(pedBaseGeo, pedColGeo, pedRimGeo, pedBodyMat, pedGoldMat, bookGeo, spineMat);

    const interactiveMeshes: THREE.Object3D[] = [];
    const floatingBooks: Array<{ mesh: THREE.Object3D; baseY: number; phase: number }> = [];
    const radius = 5.9;

    museumNovels.forEach((novel, idx) => {
      const angle = (idx / museumNovels.length) * Math.PI * 2 - Math.PI / 2;
      const ex = Math.cos(angle) * radius;
      const ez = Math.sin(angle) * radius;

      const pedestal = new THREE.Group();
      pedestal.position.set(ex, 0, ez);
      pedestal.lookAt(0, 0, 0);

      const base = new THREE.Mesh(pedBaseGeo, pedBodyMat);
      base.position.y = 0.14;
      const col = new THREE.Mesh(pedColGeo, pedBodyMat);
      col.position.y = 0.75;
      const rim = new THREE.Mesh(pedRimGeo, pedGoldMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 1.24;

      const bgColors = ['#0c1938', '#23103a', '#062c2b', '#2b1808'];
      const coverTex = buildBookPlaqueTexture(
        novel.title,
        novel.author,
        novel.gradeLabel || 'مقتنى نادر',
        moodPalette.accent,
        bgColors[idx % bgColors.length],
        maxAniso
      );
      const faceMat = new THREE.MeshStandardMaterial({
        map: coverTex,
        roughness: 0.28,
        metalness: 0.25,
      });
      disposables.push(coverTex, faceMat);

      const bookMesh = new THREE.Mesh(bookGeo, [
        spineMat,
        spineMat,
        spineMat,
        spineMat,
        faceMat,
        faceMat,
      ]);
      bookMesh.position.y = 2.05;
      bookMesh.userData.novelId = novel.id;
      pedestal.add(base, col, rim, bookMesh);
      scene.add(pedestal);

      interactiveMeshes.push(bookMesh);
      floatingBooks.push({ mesh: bookMesh, baseY: 2.05, phase: idx * 0.9 });
    });

    // Raycaster for clicking an exhibit
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e: PointerEvent) => {
      const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (moved > 8) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(interactiveMeshes, false);
      if (hits.length > 0) {
        const hitId = hits[0].object.userData.novelId;
        const found = museumNovels.find((n) => n.id === hitId);
        if (found) {
          setSelectedMuseumNovel(found);
          onToast(`تم تحديد المخطوطة: ${found.title}`);
        }
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd', 'W', 'A', 'S', 'D'].includes(e.key)) {
        pressedKeysRef.current[e.key.toLowerCase()] = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      pressedKeysRef.current[e.key.toLowerCase()] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(entry.contentRect.width, 280);
        const h = Math.max(entry.contentRect.height, 280);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    let contextLost = false;
    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      contextLost = true;
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const lookTarget = new THREE.Vector3();
    let rafId = 0;
    let lastTime = performance.now();

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      if (contextLost) return;
      const dt = Math.min((now - lastTime) / 1000, 0.08);
      lastTime = now;

      const s = museumCamStateRef.current;
      const keys = pressedKeysRef.current;
      const speedFactor = (museumSettingsRef.current.museumMoveSpeed / 65) * 4.2 * dt;

      if (keys['w'] || keys['arrowup']) {
        nudgeMuseum(speedFactor, 0, 0);
      }
      if (keys['s'] || keys['arrowdown']) {
        nudgeMuseum(-speedFactor, 0, 0);
      }
      if (keys['a'] || keys['arrowleft']) {
        s.targetYaw += 1.55 * dt;
      }
      if (keys['d'] || keys['arrowright']) {
        s.targetYaw -= 1.55 * dt;
      }
      if (museumSettingsRef.current.museumAutoTour) {
        const t = now * 0.00022;
        s.targetX = Math.sin(t) * 7.6;
        s.targetZ = Math.cos(t) * 7.6;
        s.targetYaw = Math.atan2(s.targetX, s.targetZ);
      }

      s.currX = THREE.MathUtils.damp(s.currX, s.targetX, 7, dt);
      s.currZ = THREE.MathUtils.damp(s.currZ, s.targetZ, 7, dt);
      s.currYaw = THREE.MathUtils.damp(s.currYaw, s.targetYaw, 7, dt);

      camera.position.set(s.currX, 1.78, s.currZ);
      lookTarget.set(
        s.currX - Math.sin(s.currYaw) * 4,
        1.72,
        s.currZ - Math.cos(s.currYaw) * 4
      );
      camera.lookAt(lookTarget);

      cOrb.rotation.y += dt * 0.7;
      cRing.rotation.x += dt * 0.45;
      cRing.rotation.y -= dt * 0.35;
      const sec = now * 0.0014;
      for (let i = 0; i < floatingBooks.length; i++) {
        const fb = floatingBooks[i];
        fb.mesh.position.y = fb.baseY + Math.sin(sec + fb.phase) * 0.07;
      }

      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      disposeEnv();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
    };
  }, [activeFeature, museumNovels, state.settings.museumLightingMood, onToast]);

  // =========================================================================
  // 22. READING GARDEN 3D + POMODORO TIMER
  // =========================================================================
  const gardenMountRef = useRef<HTMLDivElement | null>(null);
  const [pomodoroSecLeft, setPomodoroSecLeft] = useState(state.settings.gardenSessionMinutes * 60);
  const [pomodoroRunning, setPomodoroRunning] = useState(false);

  useEffect(() => {
    if (!pomodoroRunning) {
      setPomodoroSecLeft(state.settings.gardenSessionMinutes * 60);
    }
  }, [state.settings.gardenSessionMinutes, pomodoroRunning]);

  const playGardenChime = () => {
    if (!state.settings.gardenChimeOnComplete) return;
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      const now = ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.14);
        gain.gain.setValueAtTime(0.001, now + i * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.14, now + i * 0.14 + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 0.55);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.14);
        osc.stop(now + i * 0.14 + 0.6);
      });
      setTimeout(() => {
        ctx.close().catch(() => {});
      }, 1500);
    } catch {
      // audio chime optional
    }
  };

  const completeGardenSession = (minutesAdded: number) => {
    playGardenChime();
    updateState((prev) => ({
      ...prev,
      gardenTreesCount: prev.gardenTreesCount + 1,
      gardenTotalFocusMinutes: prev.gardenTotalFocusMinutes + minutesAdded,
      coins: prev.coins + 40,
    }));
    onToast(`أحسنت! نمت شجرة كونية جديدة في حديقتك وحصلت على +40 عملة عاصم`);
  };

  useEffect(() => {
    if (!pomodoroRunning) return;
    const id = window.setInterval(() => {
      setPomodoroSecLeft((prev) => {
        if (prev <= 1) {
          setPomodoroRunning(false);
          setTimeout(() => {
            completeGardenSession(state.settings.gardenSessionMinutes);
          }, 0);
          return state.settings.gardenSessionMinutes * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [pomodoroRunning, state.settings.gardenSessionMinutes]);

  useEffect(() => {
    if (activeFeature !== 'reading_garden') return;
    const container = gardenMountRef.current;
    if (!container) return;

    const isSwWebGL = detectSoftwareWebGL();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSwWebGL,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSwWebGL ? 1 : 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const initW = Math.max(container.clientWidth, 300);
    const initH = Math.max(container.clientHeight, 280);
    renderer.setSize(initW, initH);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const biome = state.settings.gardenBiome;
    const palette =
      biome === 'golden_meadow'
        ? { bg: 0x160f04, grass: 0x65a30d, foliage: 0xf59e0b, crystal: 0xfbbf24, water: 0x0284c7 }
        : biome === 'sakura_moon'
        ? { bg: 0x140821, grass: 0x1e293b, foliage: 0xf472b6, crystal: 0xe879f9, water: 0x6366f1 }
        : { bg: 0x04121f, grass: 0x047857, foliage: 0x10b981, crystal: 0x22d3ee, water: 0x0ea5e9 };

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(palette.bg);
    const disposeEnv = attachStudioEnvironment(renderer, scene);

    const camera = new THREE.PerspectiveCamera(44, initW / initH, 0.1, 60);
    camera.position.set(0, 4.4, 8.6);
    camera.lookAt(0, 0.6, 0);

    const hemi = new THREE.HemisphereLight(0xf0f9ff, 0x0f172a, 0.85);
    const dir = new THREE.DirectionalLight(0xfffbeb, 1.35);
    dir.position.set(6, 10, 7);
    const lanternLight = new THREE.PointLight(palette.crystal, 2.6, 12, 1.5);
    lanternLight.position.set(0, 2.1, 0);
    scene.add(hemi, dir, lanternLight);

    const disposables: Array<{ dispose: () => void }> = [];
    const islandGroup = new THREE.Group();
    scene.add(islandGroup);

    // Floating rocky underside + lush meadow disk + lagoon halo
    const rockGeo = new THREE.ConeGeometry(3.8, 2.6, 18);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85, metalness: 0.15 });
    const rockMesh = new THREE.Mesh(rockGeo, rockMat);
    rockMesh.rotation.x = Math.PI;
    rockMesh.position.y = -1.3;

    const turfGeo = new THREE.CylinderGeometry(3.85, 3.65, 0.36, 32);
    const turfMat = new THREE.MeshStandardMaterial({ color: palette.grass, roughness: 0.65, metalness: 0.08 });
    const turfMesh = new THREE.Mesh(turfGeo, turfMat);
    turfMesh.position.y = 0.08;

    const pondGeo = new THREE.CylinderGeometry(1.15, 1.15, 0.06, 28);
    const pondMat = new THREE.MeshStandardMaterial({
      color: palette.water,
      emissive: palette.water,
      emissiveIntensity: 0.25,
      roughness: 0.12,
      metalness: 0.85,
    });
    const pondMesh = new THREE.Mesh(pondGeo, pondMat);
    pondMesh.position.set(0, 0.27, 0);

    // Central luminous reading lantern monument
    const lanternBaseGeo = new THREE.CylinderGeometry(0.24, 0.32, 0.65, 12);
    const lanternCrystalGeo = new THREE.OctahedronGeometry(0.32, 0);
    const lanternCrystalMat = new THREE.MeshStandardMaterial({
      color: palette.crystal,
      emissive: palette.crystal,
      emissiveIntensity: 0.9,
      roughness: 0.15,
      metalness: 0.6,
    });
    const lanternBase = new THREE.Mesh(lanternBaseGeo, rockMat);
    lanternBase.position.set(0, 0.58, 0);
    const lanternCrystal = new THREE.Mesh(lanternCrystalGeo, lanternCrystalMat);
    lanternCrystal.position.set(0, 1.25, 0);

    islandGroup.add(rockMesh, turfMesh, pondMesh, lanternBase, lanternCrystal);
    disposables.push(
      rockGeo,
      rockMat,
      turfGeo,
      turfMat,
      pondGeo,
      pondMat,
      lanternBaseGeo,
      lanternCrystalGeo,
      lanternCrystalMat
    );

    // Composite procedural trees & luminous lotus crystals
    const trunkGeo = new THREE.CylinderGeometry(0.08, 0.14, 0.85, 10);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
    const leafGeo1 = new THREE.DodecahedronGeometry(0.46, 0);
    const leafGeo2 = new THREE.DodecahedronGeometry(0.34, 0);
    const leafMat = new THREE.MeshStandardMaterial({ color: palette.foliage, roughness: 0.55 });
    const bloomMat = new THREE.MeshStandardMaterial({
      color: palette.crystal,
      emissive: palette.crystal,
      emissiveIntensity: 0.65,
      roughness: 0.25,
    });
    const bloomGeo = new THREE.SphereGeometry(0.11, 10, 10);
    disposables.push(trunkGeo, trunkMat, leafGeo1, leafGeo2, leafMat, bloomMat, bloomGeo);

    const renderedCount = Math.min(Math.max(state.gardenTreesCount, 1), 16);
    const treeGroups: THREE.Group[] = [];
    for (let i = 0; i < renderedCount; i++) {
      const ringRadius = i < 8 ? 2.15 : 2.95;
      const idxInRing = i < 8 ? i : i - 8;
      const totalInRing = i < 8 ? Math.min(renderedCount, 8) : Math.max(renderedCount - 8, 1);
      const ang = (idxInRing / totalInRing) * Math.PI * 2 + (i >= 8 ? 0.35 : 0);

      const tg = new THREE.Group();
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 0.42;
      const canopyBottom = new THREE.Mesh(leafGeo1, leafMat);
      canopyBottom.position.y = 0.96;
      const canopyTop = new THREE.Mesh(leafGeo2, leafMat);
      canopyTop.position.set(0.12, 1.32, -0.08);
      const glowFruit = new THREE.Mesh(bloomGeo, bloomMat);
      glowFruit.position.set(-0.22, 0.98, 0.24);
      tg.add(trunk, canopyBottom, canopyTop, glowFruit);
      const scale = 0.85 + ((i * 19) % 5) * 0.08;
      tg.scale.setScalar(scale);
      tg.position.set(Math.cos(ang) * ringRadius, 0.24, Math.sin(ang) * ringRadius);
      islandGroup.add(tg);
      treeGroups.push(tg);
    }

    let isDragging = false;
    let prevX = 0;
    let targetRotY = 0;
    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      prevX = e.clientX;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      targetRotY += (e.clientX - prevX) * 0.01;
      prevX = e.clientX;
    };
    const onPointerUp = () => {
      isDragging = false;
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(entry.contentRect.width, 280);
        const h = Math.max(entry.contentRect.height, 260);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    let contextLost = false;
    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      contextLost = true;
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    let rafId = 0;
    let last = performance.now();
    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      if (contextLost) return;
      const dt = Math.min((now - last) / 1000, 0.08);
      last = now;
      if (!isDragging) {
        targetRotY += dt * 0.24;
      }
      islandGroup.rotation.y = THREE.MathUtils.damp(islandGroup.rotation.y, targetRotY, 6, dt);
      islandGroup.position.y = Math.sin(now * 0.0013) * 0.11;
      lanternCrystal.rotation.y += dt * 1.1;
      const swayBase = now * 0.002;
      for (let i = 0; i < treeGroups.length; i++) {
        treeGroups[i].rotation.z = Math.sin(swayBase + i) * 0.035;
      }
      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      disposeEnv();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
    };
  }, [activeFeature, state.gardenTreesCount, state.settings.gardenBiome]);

  // =========================================================================
  // RENDER ACTIVE FEATURE
  // =========================================================================
  if (activeFeature === 'virtual_museum') {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display font-black text-lg text-white flex items-center gap-2">
              <Landmark className="w-5 h-5 text-amber-300" />
              <span>17. المتحف الأدبي التفاعلي ثلاثي الأبعاد</span>
            </h3>
            <p className="text-xs text-slate-300">
              تجوّل داخل قاعة المخطوطات بأسهم الكيبورد أو أزرار الحركة واضغط على أي كتاب لفحصه وقراءته
            </p>
          </div>
          <span className="px-3 py-1 rounded-xl bg-amber-500/15 border border-amber-300/40 text-[11px] font-bold text-amber-200">
            {museumNovels.length} معروضة نشطة
          </span>
        </div>

        <div className="rounded-3xl border border-cyan-400/35 bg-slate-950 overflow-hidden">
          <div className="relative w-full h-[360px] sm:h-[400px]">
            <div ref={museumMountRef} className="w-full h-full cursor-pointer" />

            {/* On-screen compact D-pad without backdrop-blur */}
            <div className="absolute bottom-3 left-3 flex flex-col items-center gap-1 bg-slate-950/90 border border-white/15 rounded-2xl p-2">
              <button
                type="button"
                onClick={() => nudgeMuseum(1.3, 0, 0)}
                className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-cyan-500/30 text-white flex items-center justify-center cursor-pointer"
                aria-label="تقدم"
              >
                <ArrowUp className="w-4 h-4" />
              </button>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => nudgeMuseum(0, 0, 0.35)}
                  className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-cyan-500/30 text-white flex items-center justify-center cursor-pointer"
                  aria-label="التفاف يسار"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => nudgeMuseum(-1.3, 0, 0)}
                  className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-cyan-500/30 text-white flex items-center justify-center cursor-pointer"
                  aria-label="رجوع"
                >
                  <ArrowDown className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => nudgeMuseum(0, 0, -0.35)}
                  className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-cyan-500/30 text-white flex items-center justify-center cursor-pointer"
                  aria-label="التفاف يمين"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="absolute top-3 right-3 px-3 py-1.5 rounded-xl bg-slate-950/90 border border-cyan-400/35 text-[11px] font-bold text-cyan-200 flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5 text-amber-300" />
              <span>استخدم WASD أو الأسهم واضغط على مجسم الكتاب</span>
            </div>
          </div>

          {/* Exhibit Quick Selector + Inspection Bar */}
          {selectedMuseumNovel && (
            <div className="p-4 border-t border-white/10 bg-slate-900/95 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-[11px] text-amber-300 font-bold">
                  العمل المعروض: {selectedMuseumNovel.gradeLabel || 'مقتنى أدبي'}
                </p>
                <h4 className="font-display font-black text-base text-white truncate">
                  {selectedMuseumNovel.title}
                </h4>
                <p className="text-xs text-slate-300 truncate">
                  المؤلف: {selectedMuseumNovel.author} — {selectedMuseumNovel.tagline}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {onOpenNovel && (
                  <button
                    type="button"
                    onClick={() => onOpenNovel(selectedMuseumNovel.id)}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-300 to-yellow-500 text-slate-950 font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <BookOpen className="w-4 h-4" />
                    <span>اقرأ الرواية الآن</span>
                  </button>
                )}
                {onAddPost && (
                  <button
                    type="button"
                    onClick={() => {
                      onAddPost(
                        `زرتُ اليوم المتحف الأدبي ثلاثي الأبعاد في منصة عاصم وتفقدتُ مخطوطة «${selectedMuseumNovel.title}» للمؤلف ${selectedMuseumNovel.author} ✨🏛️`,
                        'ثقافة'
                      );
                      onToast('تمت مشاركة جولتك في المتحف كمنشور!');
                    }}
                    className="px-3 py-2 rounded-xl border border-cyan-400/45 bg-cyan-500/15 text-cyan-200 font-bold text-xs cursor-pointer"
                  >
                    مشاركة بالمنشورات
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Exhibit switcher tabs for instant focus */}
        <div className="flex flex-wrap gap-1.5">
          {museumNovels.map((nv) => (
            <button
              key={nv.id}
              type="button"
              onClick={() => setSelectedMuseumNovel(nv)}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer ${
                selectedMuseumNovel?.id === nv.id
                  ? 'border-amber-300 bg-amber-400/20 text-amber-200'
                  : 'border-white/10 bg-slate-900/70 text-slate-300'
              }`}
            >
              {nv.title}
            </button>
          ))}
        </div>

        <FeatureSettingsShell
          title="المتحف الأدبي 3D"
          open={settingsOpen}
          onToggle={() => setSettingsOpen((v) => !v)}
        >
          <div>
            <label className="block text-slate-300 mb-1">
              سرعة التجول ({state.settings.museumMoveSpeed}%)
            </label>
            <input
              type="range"
              min={25}
              max={120}
              value={state.settings.museumMoveSpeed}
              onChange={(e) => updateSettings('museumMoveSpeed', Number(e.target.value))}
              className="w-full accent-cyan-400"
            />
          </div>
          <div>
            <label className="block text-slate-300 mb-1">طراز إضاءة القاعة</label>
            <select
              value={state.settings.museumLightingMood}
              onChange={(e) =>
                updateSettings(
                  'museumLightingMood',
                  e.target.value as 'royal_gold' | 'cosmic_cyan' | 'emerald_archive'
                )
              }
              className="w-full rounded-xl bg-slate-950 border border-white/15 px-3 py-1.5 text-white"
            >
              <option value="royal_gold">القاعة الملكية الذهبية</option>
              <option value="cosmic_cyan">قاعة السديم السماوي</option>
              <option value="emerald_archive">الأرشيف الزمردي</option>
            </select>
          </div>
          <div>
            <label className="block text-slate-300 mb-1">عدد المنصات المعروضة</label>
            <select
              value={state.settings.museumExhibitCount}
              onChange={(e) =>
                updateSettings('museumExhibitCount', Number(e.target.value) as 4 | 6 | 8)
              }
              className="w-full rounded-xl bg-slate-950 border border-white/15 px-3 py-1.5 text-white"
            >
              <option value={4}>4 منصات مركّزة</option>
              <option value={6}>6 منصات متوازنة</option>
              <option value={8}>8 منصات كاملة</option>
            </select>
          </div>
          <label className="flex items-center gap-2 text-slate-200 cursor-pointer pt-2">
            <input
              type="checkbox"
              checked={state.settings.museumAutoTour}
              onChange={(e) => updateSettings('museumAutoTour', e.target.checked)}
              className="accent-amber-400"
            />
            <span>جولة كاميرا سينمائية تلقائية</span>
          </label>
        </FeatureSettingsShell>
      </div>
    );
  }

  // 22. READING GARDEN
  const mins = String(Math.floor(pomodoroSecLeft / 60)).padStart(2, '0');
  const secs = String(pomodoroSecLeft % 60).padStart(2, '0');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display font-black text-lg text-white flex items-center gap-2">
            <Trees className="w-5 h-5 text-emerald-400" />
            <span>22. حديقة القراءة الكونية (3D + بومودورو)</span>
          </h3>
          <p className="text-xs text-slate-300">
            كل جلسة قراءة مركّزة تنبت شجرة كونية حقيقية فوق جزيرتك وتمنحك +40 عملة عاصم
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-3 py-1 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-xs font-extrabold text-emerald-200">
            🌳 {state.gardenTreesCount} شجرة
          </span>
          <span className="px-3 py-1 rounded-xl bg-amber-500/15 border border-amber-300/40 text-xs font-extrabold text-amber-200">
            ⏱️ {state.gardenTotalFocusMinutes} دقيقة تركيز
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 rounded-3xl border border-emerald-400/35 bg-slate-950 overflow-hidden">
          <div ref={gardenMountRef} className="w-full h-[300px] sm:h-[340px] cursor-grab active:cursor-grabbing" />
          <div className="px-4 py-2 border-t border-white/10 bg-slate-900/90 text-[11px] text-slate-300 flex items-center justify-between">
            <span>اسحب لتدوير الجزيرة الكونية 360°</span>
            <span className="text-emerald-300 font-bold">
              البيئة:{' '}
              {state.settings.gardenBiome === 'golden_meadow'
                ? 'مرج الخريف الذهبي'
                : state.settings.gardenBiome === 'sakura_moon'
                ? 'بستان القمر الوردي'
                : 'واحة النجوم الخضراء'}
            </span>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-3xl border border-white/15 bg-slate-900/85 p-4 flex flex-col justify-between gap-4">
          <div className="text-center space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/35 text-[11px] font-bold text-cyan-200">
              <Timer className="w-3.5 h-3.5" />
              <span>مؤقت القراءة المركّزة</span>
            </div>
            <div className="font-display font-black text-5xl text-white tracking-wider py-2">
              {mins}:{secs}
            </div>
            <p className="text-xs text-slate-300">
              مرحباً {userName} — استعد لغرس الشجرة رقم {state.gardenTreesCount + 1}
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPomodoroRunning((r) => !r)}
                className={`py-2.5 rounded-xl font-black text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  pomodoroRunning
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950'
                }`}
              >
                {pomodoroRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{pomodoroRunning ? 'إيقاف مؤقت' : 'بدء جلسة القراءة'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPomodoroRunning(false);
                  setPomodoroSecLeft(state.settings.gardenSessionMinutes * 60);
                }}
                className="py-2.5 rounded-xl border border-white/15 bg-slate-800 text-slate-200 font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>إعادة ضبط</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => completeGardenSession(state.settings.gardenSessionMinutes)}
              className="w-full py-2.5 rounded-xl border border-emerald-400/50 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-100 font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-amber-300" />
              <span>محاكاة إكمال الجلسة الآن (+1 شجرة 3D و +40 عملة)</span>
            </button>

            {onAddPost && (
              <button
                type="button"
                onClick={() => {
                  onAddPost(
                    `حديقتي الكونية في منصة عاصم وصلت اليوم إلى ${state.gardenTreesCount} شجرة مضيئة بعد ${state.gardenTotalFocusMinutes} دقيقة قراءة مركّزة 🌳✨`,
                    'إنجازات'
                  );
                  onToast('تم نشر إنجاز حديقتك الكونية!');
                }}
                className="w-full py-2 rounded-xl border border-white/10 bg-slate-950 text-cyan-200 text-xs font-bold cursor-pointer"
              >
                مشاركة نمو الحديقة بالمنشورات
              </button>
            )}
          </div>
        </div>
      </div>

      <FeatureSettingsShell
        title="حديقة القراءة الكونية"
        open={settingsOpen}
        onToggle={() => setSettingsOpen((v) => !v)}
      >
        <div>
          <label className="block text-slate-300 mb-1">مدة جلسة البومودورو</label>
          <select
            value={state.settings.gardenSessionMinutes}
            onChange={(e) =>
              updateSettings('gardenSessionMinutes', Number(e.target.value) as 15 | 25 | 45)
            }
            className="w-full rounded-xl bg-slate-950 border border-white/15 px-3 py-1.5 text-white"
          >
            <option value={15}>15 دقيقة (سريعة)</option>
            <option value={25}>25 دقيقة (قياسية)</option>
            <option value={45}>45 دقيقة (عميقة)</option>
          </select>
        </div>
        <div>
          <label className="block text-slate-300 mb-1">مناخ الجزيرة الثلاثية</label>
          <select
            value={state.settings.gardenBiome}
            onChange={(e) =>
              updateSettings(
                'gardenBiome',
                e.target.value as 'starlit_oasis' | 'golden_meadow' | 'sakura_moon'
              )
            }
            className="w-full rounded-xl bg-slate-950 border border-white/15 px-3 py-1.5 text-white"
          >
            <option value="starlit_oasis">واحة النجوم الخضراء</option>
            <option value="golden_meadow">مرج الخريف الذهبي</option>
            <option value="sakura_moon">بستان القمر الوردي</option>
          </select>
        </div>
        <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={state.settings.gardenChimeOnComplete}
            onChange={(e) => updateSettings('gardenChimeOnComplete', e.target.checked)}
            className="accent-emerald-400"
          />
          <span>تشغيل نغمة جرس عند اكتمال الجلسة</span>
        </label>
        <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={state.settings.gardenAutoBreak}
            onChange={(e) => updateSettings('gardenAutoBreak', e.target.checked)}
            className="accent-cyan-400"
          />
          <span>اقتراح استراحة 5 دقائق تلقائياً</span>
        </label>
      </FeatureSettingsShell>
    </div>
  );
};
