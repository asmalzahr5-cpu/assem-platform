import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  attachStudioEnvironment,
  detectSoftwareWebGL,
} from '../utils/threeStudioHelper';

interface Universe3DButtonProps {
  onClick: () => void;
  compact?: boolean;
  label?: string;
}

/**
 * Interactive Three.js WebGL 3D Crystal Crown Medallion Launcher Button.
 * Renders a real multi-mesh metallic/crystal 3D object with dual-ring orbit,
 * RoomEnvironment reflections, smooth pointer hover tilt, and clean GPU disposal.
 */
export const Universe3DButton: React.FC<Universe3DButtonProps> = ({
  onClick,
  compact = false,
  label = 'الكون الشامل (26 ميزة)',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const hoveredRef = useRef(false);
  const [hovered, setHovered] = useState(false);

  const canvasSize = compact ? 52 : 76;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let animId = 0;
    let renderer: THREE.WebGLRenderer | null = null;
    let disposeEnv = () => {};
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];

    try {
      const isSw = detectSoftwareWebGL();
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
      camera.position.set(0, 0.18, 4.35);

      renderer = new THREE.WebGLRenderer({
        antialias: !isSw,
        alpha: true,
        powerPreference: 'high-performance',
      });
      renderer.setSize(canvasSize, canvasSize);
      renderer.setPixelRatio(isSw ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.25;
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = `${canvasSize}px`;
      renderer.domElement.style.height = `${canvasSize}px`;

      container.innerHTML = '';
      container.appendChild(renderer.domElement);
      disposeEnv = attachStudioEnvironment(renderer, scene);

      // Lighting (warm key + cool sky/ground fill + accent rim)
      const hemi = new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 0.85);
      const keyLight = new THREE.DirectionalLight(0xfde68a, 2.1);
      keyLight.position.set(3, 4, 4);
      const rimLight = new THREE.PointLight(0x22d3ee, 2.4, 15);
      rimLight.position.set(-3, -2, 3);
      const violetRim = new THREE.PointLight(0xd946ef, 1.8, 12);
      violetRim.position.set(2.5, -2.5, -2);
      scene.add(hemi, keyLight, rimLight, violetRim);

      const rootGroup = new THREE.Group();
      scene.add(rootGroup);

      // Core beveled 3D crystal
      const coreGeo = new THREE.IcosahedronGeometry(0.92, 0);
      geometries.push(coreGeo);
      const coreMat = new THREE.MeshPhysicalMaterial({
        color: 0x0ea5e9,
        emissive: 0x0c4a6e,
        emissiveIntensity: 0.65,
        metalness: 0.35,
        roughness: 0.14,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
        iridescence: 0.85,
      });
      materials.push(coreMat);
      const coreMesh = new THREE.Mesh(coreGeo, coreMat);
      rootGroup.add(coreMesh);

      // Golden Beveled Ring 1
      const ring1Geo = new THREE.TorusGeometry(1.32, 0.085, 16, 64);
      geometries.push(ring1Geo);
      const ring1Mat = new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xb45309,
        emissiveIntensity: 0.45,
        metalness: 0.92,
        roughness: 0.18,
      });
      materials.push(ring1Mat);
      const ring1 = new THREE.Mesh(ring1Geo, ring1Mat);
      ring1.rotation.x = Math.PI / 3;
      rootGroup.add(ring1);

      // Cyan Halo Ring 2
      const ring2Geo = new THREE.TorusGeometry(1.56, 0.055, 16, 64);
      geometries.push(ring2Geo);
      const ring2Mat = new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x0891b2,
        emissiveIntensity: 0.75,
        metalness: 0.8,
        roughness: 0.22,
      });
      materials.push(ring2Mat);
      const ring2 = new THREE.Mesh(ring2Geo, ring2Mat);
      ring2.rotation.y = Math.PI / 3.2;
      rootGroup.add(ring2);

      // Orbiting Energy Gems
      const gemGeo = new THREE.OctahedronGeometry(0.16, 0);
      geometries.push(gemGeo);
      const gemMat = new THREE.MeshStandardMaterial({
        color: 0xf472b6,
        emissive: 0xdb2777,
        emissiveIntensity: 0.9,
        metalness: 0.6,
        roughness: 0.15,
      });
      materials.push(gemMat);
      const gems: THREE.Mesh[] = [];
      for (let i = 0; i < 3; i++) {
        const g = new THREE.Mesh(gemGeo, gemMat);
        gems.push(g);
        rootGroup.add(g);
      }

      const clock = new THREE.Clock();
      const targetScaleVec = new THREE.Vector3(1, 1, 1);
      const onContextLost = (e: Event) => {
        e.preventDefault();
        cancelAnimationFrame(animId);
      };
      renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);

      const animate = () => {
        animId = requestAnimationFrame(animate);
        const t = clock.getElapsedTime();
        const boost = hoveredRef.current ? 2.4 : 1.0;

        coreMesh.rotation.y += 0.015 * boost;
        coreMesh.rotation.x = Math.sin(t * 1.1) * 0.25;
        coreMesh.position.y = Math.sin(t * 2.1) * 0.08;

        ring1.rotation.z += 0.018 * boost;
        ring1.rotation.y = Math.sin(t * 0.7) * 0.35;

        ring2.rotation.z -= 0.014 * boost;
        ring2.rotation.x = Math.cos(t * 0.85) * 0.4;

        gems.forEach((gem, idx) => {
          const angle = t * (1.6 * (hoveredRef.current ? 1.7 : 1)) + (idx * Math.PI * 2) / 3;
          gem.position.set(
            Math.cos(angle) * 1.48,
            Math.sin(angle * 2) * 0.35,
            Math.sin(angle) * 1.48
          );
          gem.rotation.y += 0.05;
        });

        const targetScale = hoveredRef.current ? 1.12 : 1.0;
        targetScaleVec.set(targetScale, targetScale, targetScale);
        rootGroup.scale.lerp(targetScaleVec, 0.12);
        renderer?.render(scene, camera);
      };
      animate();
    } catch {
      // Fallback handled cleanly by outer gradient button visuals
    }

    return () => {
      cancelAnimationFrame(animId);
      disposeEnv();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      if (renderer) {
        renderer.dispose();
        renderer.domElement.remove();
      }
    };
  }, [canvasSize]);

  return (
    <button
      type="button"
      onClick={onClick}
      onMouseEnter={() => {
        hoveredRef.current = true;
        setHovered(true);
      }}
      onMouseLeave={() => {
        hoveredRef.current = false;
        setHovered(false);
      }}
      title="افتح عالم الميزات الـ 26 الشاملة وإعداداتها المفصلة"
      className={`group relative inline-flex items-center gap-2 rounded-2xl border-2 transition-all duration-300 cursor-pointer select-none ${
        compact ? 'px-2.5 py-1' : 'px-3.5 py-1.5'
      } ${
        hovered
          ? 'border-amber-300 bg-gradient-to-br from-slate-900/95 via-indigo-950/95 to-cyan-950/95 shadow-[0_12px_36px_rgba(34,211,238,0.55),0_0_24px_rgba(251,191,36,0.45)] -translate-y-1'
          : 'border-cyan-400/75 bg-gradient-to-br from-slate-950/95 via-indigo-950/90 to-slate-900/95 shadow-[0_8px_24px_rgba(34,211,238,0.35),inset_0_1px_0_rgba(255,255,255,0.25)] border-b-[4px] border-b-cyan-500'
      }`}
    >
      {/* Real Three.js 3D WebGL Medallion Canvas */}
      <div
        ref={mountRef}
        style={{ width: canvasSize, height: canvasSize }}
        className="shrink-0 relative flex items-center justify-center rounded-xl bg-radial from-cyan-500/20 via-transparent to-transparent"
      />

      <div className="flex flex-col items-start text-right pl-1">
        <span className="font-display font-black text-[11px] sm:text-xs bg-gradient-to-r from-amber-200 via-cyan-200 to-fuchsia-200 bg-clip-text text-transparent leading-tight">
          {label}
        </span>
        <span className="text-[9.5px] font-bold text-cyan-200/85">
          اضغط لفتح الـ 26 ميزة وإعداداتها ✨
        </span>
      </div>
    </button>
  );
};
