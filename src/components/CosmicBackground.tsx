import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

interface CosmicBackgroundProps {
  starsEnabled: boolean;
  glowIntensity: number;
  cosmicTheme?: 'cosmic-classic' | 'obsidian-pro' | 'royal-gold';
  towerDensity?: 'normal' | 'high';
  starSpeedMultiplier?: number;
  paused?: boolean;
}

function createEarthTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const ocean = ctx.createLinearGradient(0, 0, 0, 512);
  ocean.addColorStop(0, '#1d4ed8');
  ocean.addColorStop(0.5, '#0b2b73');
  ocean.addColorStop(1, '#051238');
  ctx.fillStyle = ocean;
  ctx.fillRect(0, 0, 1024, 512);

  const continents = [
    { cx: 230, cy: 170, rx: 128, ry: 82 },
    { cx: 525, cy: 160, rx: 158, ry: 98 },
    { cx: 590, cy: 318, rx: 98, ry: 108 },
    { cx: 795, cy: 205, rx: 150, ry: 88 },
    { cx: 295, cy: 335, rx: 78, ry: 95 },
    { cx: 880, cy: 345, rx: 68, ry: 52 },
  ];

  continents.forEach((m, idx) => {
    const grad = ctx.createRadialGradient(m.cx, m.cy, 8, m.cx, m.cy, m.rx);
    grad.addColorStop(0, 'rgba(103, 232, 249, 0.72)');
    grad.addColorStop(0.45, 'rgba(59, 130, 246, 0.5)');
    grad.addColorStop(0.8, 'rgba(139, 92, 246, 0.28)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(m.cx, m.cy, m.rx, m.ry, idx * 0.35, 0, Math.PI * 2);
    ctx.fill();

    const nodes: [number, number][] = [];
    for (let i = 0; i < 48; i++) {
      const ang = (i * 2.399 + idx) % (Math.PI * 2);
      const rad = 0.14 + (((i * 23) % 86) / 100);
      const px = m.cx + Math.cos(ang) * m.rx * 0.74 * rad;
      const py = m.cy + Math.sin(ang) * m.ry * 0.74 * rad;
      nodes.push([px, py]);
      ctx.fillStyle = i % 3 === 0 ? '#fef08a' : i % 2 === 0 ? '#fb923c' : '#67e8f9';
      ctx.globalAlpha = 0.94;
      ctx.beginPath();
      ctx.arc(px, py, (i % 3) + 1.3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = 'rgba(253, 224, 71, 0.48)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < nodes.length - 1; i += 2) {
      ctx.beginPath();
      ctx.moveTo(nodes[i][0], nodes[i][1]);
      ctx.lineTo(nodes[i + 1][0], nodes[i + 1][1]);
      ctx.stroke();
    }
  });

  // Illuminated cloud swirls
  ctx.globalAlpha = 0.3;
  ctx.strokeStyle = '#f0f9ff';
  ctx.lineWidth = 6;
  for (let i = 0; i < 20; i++) {
    ctx.beginPath();
    ctx.moveTo((i * 75) % 1024, 48 + ((i * 37) % 400));
    ctx.bezierCurveTo(
      (i * 75 + 120) % 1024,
      30 + ((i * 41) % 400),
      (i * 75 + 240) % 1024,
      95 + ((i * 29) % 360),
      (i * 75 + 360) % 1024,
      62 + ((i * 53) % 400)
    );
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createBuildingTexture(accentHex: string, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, '#273578');
  bg.addColorStop(0.55, '#131b4d');
  bg.addColorStop(1, '#080c24');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 128, 256);

  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 6, 256);
  ctx.fillRect(122, 0, 6, 256);
  ctx.fillRect(0, 0, 128, 6);

  for (let r = 10; r < 246; r += 10) {
    for (let c = 12; c < 114; c += 14) {
      if ((r + c) % 3 !== 0) {
        ctx.fillStyle = (r * c) % 5 === 0 ? '#fde047' : accentHex;
        ctx.globalAlpha = 0.9;
        ctx.fillRect(c, r, 9, 5);
      }
    }
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createGlowTexture(innerColor: string, outerColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 6, 128, 128, 128);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.45, outerColor);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const CosmicBackground: React.FC<CosmicBackgroundProps> = ({
  starsEnabled,
  glowIntensity,
  cosmicTheme = 'cosmic-classic',
  towerDensity = 'high',
  starSpeedMultiplier = 1,
  paused = false,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const propsRef = useRef({ starsEnabled, glowIntensity, cosmicTheme, towerDensity, starSpeedMultiplier, paused });
  propsRef.current = { starsEnabled, glowIntensity, cosmicTheme, towerDensity, starSpeedMultiplier, paused };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const isCompactDevice = window.innerWidth < 900;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    renderer.setPixelRatio(
      isSoftwareGl
        ? 1
        : Math.min(window.devicePixelRatio || 1, isCompactDevice ? 1.1 : 1.35)
    );
    renderer.setSize(window.innerWidth, window.innerHeight);
    container.appendChild(renderer.domElement);

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    const onContextRestored = () => setWebglFailed(false);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2('#070a27', 0.011);

    // Track disposable textures/geometries/materials
    const disposables: { dispose: () => void }[] = [];

    if (!isSoftwareGl && !isCompactDevice) {
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = envTarget.texture;
      disposables.push(envTarget.texture);
      pmremGenerator.dispose();
    }

    const camera = new THREE.PerspectiveCamera(
      48,
      window.innerWidth / window.innerHeight,
      0.1,
      200
    );
    camera.position.set(0, 0.2, 24);

    // Three-Point + Hemisphere Lighting Rig
    const hemiLight = new THREE.HemisphereLight('#bae6fd', '#31105f', 1.15);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fef3c7', 2.1);
    keyLight.position.set(-8, 15, 16);
    scene.add(keyLight);

    const purpleRim = new THREE.PointLight('#c084fc', 55, 80);
    purpleRim.position.set(-15, 5, -3);
    scene.add(purpleRim);

    const goldLight = new THREE.PointLight('#fbbf24', 52, 80);
    goldLight.position.set(14, 4, -3);
    scene.add(goldLight);

    // 1. Center Cosmic Planet / Earth with Atmosphere Rim
    const planetGroup = new THREE.Group();
    scene.add(planetGroup);

    const earthTex = createEarthTexture(maxAnisotropy);
    disposables.push(earthTex);
    const earthGeo = new THREE.SphereGeometry(4.45, 34, 34);
    const earthMat = new THREE.MeshStandardMaterial({
      map: earthTex,
      emissive: new THREE.Color('#0284c7'),
      emissiveIntensity: 0.48,
      roughness: 0.36,
      metalness: 0.22,
    });
    disposables.push(earthGeo, earthMat);
    const earthMesh = new THREE.Mesh(earthGeo, earthMat);
    planetGroup.add(earthMesh);

    const atmoGeo = new THREE.SphereGeometry(4.72, 26, 26);
    const atmoMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.2,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
    });
    disposables.push(atmoGeo, atmoMat);
    planetGroup.add(new THREE.Mesh(atmoGeo, atmoMat));

    const haloTex = createGlowTexture('rgba(103,232,249,0.85)', 'rgba(168,85,247,0.34)');
    const haloMat = new THREE.SpriteMaterial({
      map: haloTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    disposables.push(haloTex, haloMat);
    const haloSprite = new THREE.Sprite(haloMat);
    haloSprite.scale.set(16, 16, 1);
    planetGroup.add(haloSprite);

    // 2. Sweeping 3D Orbital Light Rings & Satellites
    const ringGroup = new THREE.Group();
    scene.add(ringGroup);

    const ringConfigs = [
      { r: 11.4, tube: 0.11, col: '#fbbf24', rx: 1.32, ry: -0.1, op: 0.88 },
      { r: 13.4, tube: 0.085, col: '#22d3ee', rx: 1.24, ry: 0.08, op: 0.85 },
      { r: 15.2, tube: 0.06, col: '#e879f9', rx: 1.38, ry: -0.05, op: 0.65 },
    ];
    const orbitalRings: THREE.Mesh[] = [];
    ringConfigs.forEach((rc) => {
      const g = new THREE.TorusGeometry(rc.r, rc.tube, 10, 68);
      const m = new THREE.MeshBasicMaterial({
        color: rc.col,
        transparent: true,
        opacity: rc.op,
      });
      disposables.push(g, m);
      const mesh = new THREE.Mesh(g, m);
      mesh.rotation.x = rc.rx;
      mesh.rotation.y = rc.ry;
      ringGroup.add(mesh);
      orbitalRings.push(mesh);
    });

    // Shared Tower Textures & Podium Material (cuts GPU texture uploads by 6x)
    const sharedPodMat = new THREE.MeshStandardMaterial({
      color: '#0f172a',
      roughness: 0.45,
      metalness: 0.78,
    });
    disposables.push(sharedPodMat);
    const towerMatCache = new Map<string, { bodyMat: THREE.MeshStandardMaterial; crownMat: THREE.MeshBasicMaterial }>();
    const getTowerMats = (col: string) => {
      const cached = towerMatCache.get(col);
      if (cached) return cached;
      const tex = createBuildingTexture(col, maxAnisotropy);
      const bodyMat = new THREE.MeshStandardMaterial({
        map: tex,
        emissive: new THREE.Color(col),
        emissiveMap: tex,
        emissiveIntensity: 0.85,
        roughness: 0.24,
        metalness: 0.76,
      });
      const crownMat = new THREE.MeshBasicMaterial({ color: col });
      disposables.push(tex, bodyMat, crownMat);
      const entry = { bodyMat, crownMat };
      towerMatCache.set(col, entry);
      return entry;
    };

    // 3. Composite Multi-Part Futuristic 3D Neon Skylines on Floating Crystal Islands
    const buildFloatingCity = (flip: number, isMini = false) => {
      const group = new THREE.Group();

      // Layered rocky island underside
      const rockGeo = new THREE.ConeGeometry(4.6, 4.4, 8);
      const rockMat = new THREE.MeshStandardMaterial({
        color: '#1e1b4b',
        emissive: '#312e81',
        emissiveIntensity: 0.45,
        roughness: 0.78,
        flatShading: true,
      });
      disposables.push(rockGeo, rockMat);
      const rock = new THREE.Mesh(rockGeo, rockMat);
      rock.rotation.x = Math.PI;
      rock.position.y = -2.2;
      group.add(rock);

      // Glowing island rim ring
      const islandRimGeo = new THREE.TorusGeometry(4.5, 0.11, 10, 48);
      const islandRimMat = new THREE.MeshBasicMaterial({
        color: flip > 0 ? '#38bdf8' : '#c084fc',
        transparent: true,
        opacity: 0.88,
      });
      disposables.push(islandRimGeo, islandRimMat);
      const islandRim = new THREE.Mesh(islandRimGeo, islandRimMat);
      islandRim.rotation.x = Math.PI / 2;
      islandRim.position.y = -0.15;
      group.add(islandRim);

      // Crystal shards beneath floating island
      const crystalGeo = new THREE.OctahedronGeometry(0.46, 0);
      const crystalMat = new THREE.MeshStandardMaterial({
        color: '#67e8f9',
        emissive: '#22d3ee',
        emissiveIntensity: 0.9,
        roughness: 0.18,
        metalness: 0.4,
        transparent: true,
        opacity: 0.86,
      });
      disposables.push(crystalGeo, crystalMat);
      for (let c = 0; c < 5; c++) {
        const shard = new THREE.Mesh(crystalGeo, crystalMat);
        shard.position.set((c - 2) * 1.0, -3.5 - (c % 2) * 0.6, (c % 2) * 0.45);
        shard.scale.set(0.75, 1.95, 0.75);
        group.add(shard);
      }

      const specs = [
        { x: -3.0, w: 0.9, h: 4.5, d: 0.9, col: '#38bdf8' },
        { x: -1.75, w: 1.15, h: 6.5, d: 1.15, col: '#fbbf24' },
        { x: -0.45, w: 0.88, h: 4.1, d: 0.88, col: '#c084fc' },
        { x: 0.85, w: 1.25, h: 7.4, d: 1.25, col: '#22d3ee' },
        { x: 2.2, w: 0.96, h: 5.3, d: 0.96, col: '#f59e0b' },
        { x: 3.4, w: 0.78, h: 3.7, d: 0.78, col: '#e879f9' },
      ];

      specs.forEach((s) => {
        const towerGroup = new THREE.Group();
        const { bodyMat, crownMat } = getTowerMats(s.col);

        const podGeo = new THREE.BoxGeometry(s.w * 1.24, 0.45, s.d * 1.24);
        disposables.push(podGeo);
        const pod = new THREE.Mesh(podGeo, sharedPodMat);
        pod.position.y = 0.22;
        towerGroup.add(pod);

        const bodyGeo = new THREE.BoxGeometry(s.w, s.h, s.d);
        disposables.push(bodyGeo);
        const body = new THREE.Mesh(bodyGeo, bodyMat);
        body.position.y = s.h / 2 + 0.1;
        towerGroup.add(body);

        const crownGeo = new THREE.BoxGeometry(s.w * 0.72, 0.32, s.d * 0.72);
        disposables.push(crownGeo);
        const crown = new THREE.Mesh(crownGeo, crownMat);
        crown.position.y = s.h + 0.25;
        towerGroup.add(crown);

        const spireGeo = new THREE.CylinderGeometry(0.025, 0.06, 1.35, 8);
        disposables.push(spireGeo);
        const spire = new THREE.Mesh(spireGeo, crownMat);
        spire.position.y = s.h + 1.0;
        towerGroup.add(spire);

        towerGroup.position.set(s.x * flip, -0.1, (Math.abs(s.x) % 1.2) - 0.5);
        group.add(towerGroup);
      });

      if (isMini) {
        group.scale.setScalar(0.54);
      }

      scene.add(group);
      return group;
    };

    const leftCity = buildFloatingCity(1);
    const rightCity = buildFloatingCity(-1);
    const miniLeft = buildFloatingCity(1, true);
    const miniRight = buildFloatingCity(-1, true);
    const farLeft = buildFloatingCity(1, true);
    const farRight = buildFloatingCity(-1, true);
    farLeft.scale.setScalar(0.38);
    farRight.scale.setScalar(0.38);

    // 4. Bottom 3D Circular Illuminated Sci-Fi Stage Platform
    const stageGroup = new THREE.Group();
    stageGroup.rotation.x = -1.28;
    scene.add(stageGroup);

    const stageGlowTex = createGlowTexture(
      'rgba(251,191,36,0.48)',
      'rgba(56,189,248,0.28)'
    );
    const stageBaseGeo = new THREE.CircleGeometry(13.2, 64);
    const stageBaseMat = new THREE.MeshBasicMaterial({
      map: stageGlowTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    disposables.push(stageGlowTex, stageBaseGeo, stageBaseMat);
    stageGroup.add(new THREE.Mesh(stageBaseGeo, stageBaseMat));

    const stageRings: THREE.Mesh[] = [];
    [
      { r: 12.8, tube: 0.15, col: '#22d3ee' },
      { r: 10.7, tube: 0.11, col: '#c084fc' },
      { r: 8.3, tube: 0.12, col: '#fbbf24' },
      { r: 5.7, tube: 0.08, col: '#38bdf8' },
    ].forEach((cfg) => {
      const g = new THREE.TorusGeometry(cfg.r, cfg.tube, 10, 60);
      const mat = new THREE.MeshBasicMaterial({
        color: cfg.col,
        transparent: true,
        opacity: 0.9,
      });
      disposables.push(g, mat);
      const m = new THREE.Mesh(g, mat);
      stageGroup.add(m);
      stageRings.push(m);
    });

    // 5. 3D Multi-Chromatic Starfield (Cyan, Gold, Violet, White)
    const starCount = isCompactDevice ? 550 : 820;
    const starPos = new Float32Array(starCount * 3);
    const starCols = new Float32Array(starCount * 3);
    const palette = [
      new THREE.Color('#ffffff'),
      new THREE.Color('#67e8f9'),
      new THREE.Color('#fde68a'),
      new THREE.Color('#e9d5ff'),
      new THREE.Color('#f0abfc'),
    ];
    for (let i = 0; i < starCount; i++) {
      starPos[i * 3] = (Math.random() - 0.5) * 80;
      starPos[i * 3 + 1] = (Math.random() - 0.5) * 56;
      starPos[i * 3 + 2] = -Math.random() * 46 - 6;
      const c = palette[i % palette.length];
      starCols[i * 3] = c.r;
      starCols[i * 3 + 1] = c.g;
      starCols[i * 3 + 2] = c.b;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starCols, 3));
    const starMat = new THREE.PointsMaterial({
      size: 0.26,
      vertexColors: true,
      transparent: true,
      opacity: 0.94,
    });
    disposables.push(starGeo, starMat);
    const starPoints = new THREE.Points(starGeo, starMat);
    scene.add(starPoints);

    // Nebula glow sprites
    const nebLeftTex = createGlowTexture('rgba(168,85,247,0.52)', 'rgba(56,189,248,0.16)');
    const nebLeftMat = new THREE.SpriteMaterial({
      map: nebLeftTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    disposables.push(nebLeftTex, nebLeftMat);
    const nebLeft = new THREE.Sprite(nebLeftMat);
    nebLeft.position.set(-12, 2.5, -18);
    nebLeft.scale.set(30, 24, 1);
    scene.add(nebLeft);

    const nebRightTex = createGlowTexture('rgba(14,165,233,0.52)', 'rgba(245,158,11,0.14)');
    const nebRightMat = new THREE.SpriteMaterial({
      map: nebRightTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    disposables.push(nebRightTex, nebRightMat);
    const nebRight = new THREE.Sprite(nebRightMat);
    nebRight.position.set(12, 2.5, -18);
    nebRight.scale.set(30, 24, 1);
    scene.add(nebRight);

    // Responsive Aspect-Aware 3D Framing
    const updateLayoutMetrics = () => {
      const aspect = window.innerWidth / Math.max(1, window.innerHeight);
      const isPortrait = aspect < 0.95;

      camera.aspect = aspect;
      camera.fov = isPortrait ? 58 : 48;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);

      const citySpread = isPortrait ? 5.9 : Math.min(13.6, 8.6 * aspect);
      const planetY = isPortrait ? 9.6 : 7.0;
      const planetScale = isPortrait ? 0.78 : 1.02;

      planetGroup.position.set(0, planetY, -11.5);
      planetGroup.scale.setScalar(planetScale);

      ringGroup.position.set(0, planetY - 1.5, -11);
      ringGroup.scale.setScalar(isPortrait ? 0.68 : 1.0);

      leftCity.position.set(-citySpread, isPortrait ? 6.2 : 2.9, -10.5);
      rightCity.position.set(citySpread, isPortrait ? 6.2 : 2.9, -10.5);
      leftCity.scale.setScalar(isPortrait ? 0.66 : 1.02);
      rightCity.scale.setScalar(isPortrait ? 0.66 : 1.02);

      miniLeft.position.set(-citySpread * 1.06, isPortrait ? -6.6 : -4.5, -12);
      miniRight.position.set(citySpread * 1.06, isPortrait ? -6.4 : -4.3, -12);

      farLeft.position.set(-citySpread * 1.35, isPortrait ? 0.8 : -0.4, -15);
      farRight.position.set(citySpread * 1.35, isPortrait ? 0.9 : -0.2, -15);

      stageGroup.position.set(0, isPortrait ? -11.3 : -8.5, -3.5);
      stageGroup.scale.setScalar(isPortrait ? 0.66 : 1.0);
    };

    updateLayoutMetrics();
    window.addEventListener('resize', updateLayoutMetrics);

    const mouse = { x: 0, y: 0 };
    const onMouseMove = (e: MouseEvent) => {
      mouse.x = (e.clientX / window.innerWidth - 0.5) * 1.6;
      mouse.y = -(e.clientY / window.innerHeight - 0.5) * 1.0;
    };
    window.addEventListener('mousemove', onMouseMove, { passive: true });

    let frameId = 0;
    let timerId = 0;
    let lastDrawTime = 0;
    const clock = new THREE.Clock();

    const tick = (now = performance.now()) => {
      const {
        starsEnabled: showStars,
        glowIntensity: glow,
        cosmicTheme: themeMode,
        towerDensity: density,
        starSpeedMultiplier: spd = 1,
        paused: isPaused,
      } = propsRef.current;

      if (isPaused || document.hidden) {
        timerId = window.setTimeout(() => {
          frameId = requestAnimationFrame(tick);
        }, 260);
        return;
      }

      const isPortraitNow =
        window.innerWidth / Math.max(1, window.innerHeight) < 0.95;
      const minFrameMs = isSoftwareGl ? 66 : isPortraitNow ? 33 : 22;
      if (now - lastDrawTime < minFrameMs) {
        frameId = requestAnimationFrame(tick);
        return;
      }
      lastDrawTime = now;

      const t = clock.getElapsedTime();
      const speedMult = Math.max(0.2, Math.min(2.5, spd));
      const ts = t * speedMult;
      const gFactor = Math.max(0.35, Math.min(1.25, glow / 100));

      earthMesh.rotation.y = ts * 0.095;
      orbitalRings[0].rotation.z = ts * 0.12;
      orbitalRings[1].rotation.z = -ts * 0.09;
      orbitalRings[2].rotation.z = ts * 0.07;

      const baseCityY = isPortraitNow ? 6.2 : 2.9;
      leftCity.position.y = baseCityY + Math.sin(ts * 0.72) * 0.24;
      rightCity.position.y = baseCityY + Math.cos(ts * 0.66) * 0.24;

      farLeft.visible = density === 'high' && !isPortraitNow;
      farRight.visible = density === 'high' && !isPortraitNow;

      if (themeMode === 'royal-gold') {
        purpleRim.color.set('#f59e0b');
        goldLight.color.set('#fde047');
      } else if (themeMode === 'obsidian-pro') {
        purpleRim.color.set('#38bdf8');
        goldLight.color.set('#818cf8');
      } else {
        purpleRim.color.set('#c084fc');
        goldLight.color.set('#fbbf24');
      }

      stageRings.forEach((ring, i) => {
        ring.rotation.z = ts * (i % 2 === 0 ? 0.14 : -0.11);
      });

      starPoints.visible = showStars;
      starPoints.rotation.y = ts * 0.012;
      renderer.toneMappingExposure = 0.95 + gFactor * 0.45;

      camera.position.x += (mouse.x - camera.position.x) * 0.04;
      camera.position.y += (mouse.y + 0.2 - camera.position.y) * 0.04;
      camera.lookAt(0, -0.3, -8);

      renderer.render(scene, camera);
      frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(timerId);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('resize', updateLayoutMetrics);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const backdropStyle =
    cosmicTheme === 'royal-gold'
      ? 'radial-gradient(ellipse at 50% 22%, #3b1c6e 0%, #1c113d 44%, #08071b 84%, #02030d 100%)'
      : cosmicTheme === 'obsidian-pro'
      ? 'radial-gradient(ellipse at 50% 22%, #0d2352 0%, #06102d 44%, #030714 84%, #010208 100%)'
      : 'radial-gradient(ellipse at 50% 22%, #291b76 0%, #0f1042 44%, #05081d 84%, #02030d 100%)';

  return (
    <div
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden"
      style={{ background: backdropStyle }}
    >
      {!webglFailed && <div ref={mountRef} className="w-full h-full" />}
    </div>
  );
};
