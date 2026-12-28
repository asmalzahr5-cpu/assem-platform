import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Award,
  Calendar,
  Camera,
  CheckCircle2,
  Download,
  HeartHandshake,
  Headphones,
  Mic,
  MicOff,
  Pause,
  Play,
  Plus,
  Scissors,
  Send,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Ticket,
  Users,
} from 'lucide-react';
import type { RegisteredUser } from '../../types';
import type { UniverseTabCommonProps } from './UniverseFeaturesPart1';
import type { UniverseFeatureId } from '../../utils/universeHubStore';
import {
  attachStudioEnvironment,
  detectSoftwareWebGL,
} from '../../utils/threeStudioHelper';

const SettingsAccordion: React.FC<{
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

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export const UniverseFeaturesPart2: React.FC<
  UniverseTabCommonProps & {
    activeFeature: UniverseFeatureId;
    registeredUsers: RegisteredUser[];
    onOpenChatWithUser?: (uid: string) => void;
    onAddPost?: (content: string, category?: string) => void | Promise<void>;
  }
> = ({
  activeFeature,
  state,
  updateState,
  updateSettings,
  userName,
  registeredUsers,
  onToast,
  onOpenChatWithUser,
  onAddPost,
}) => {
  const [settingsOpen, setSettingsOpen] = useState(false);

  // =========================================================================
  // 6. 3D AVATAR VTUBER STUDIO (THREE.JS + MIC SYNC)
  // =========================================================================
  const avatarMountRef = useRef<HTMLDivElement | null>(null);
  const avatarRendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const [micActive, setMicActive] = useState(false);
  const micLevelRef = useRef(0);
  const micStreamRef = useRef<MediaStream | null>(null);
  const micCtxRef = useRef<AudioContext | null>(null);
  const micRafRef = useRef<number>(0);

  useEffect(() => {
    if (activeFeature !== 'avatar_3d') return;
    const container = avatarMountRef.current;
    if (!container) return;

    let animId = 0;
    let renderer: THREE.WebGLRenderer | null = null;
    let disposeEnv = () => {};
    const geos: THREE.BufferGeometry[] = [];
    const mats: THREE.Material[] = [];

    try {
      const isSw = detectSoftwareWebGL();
      const width = container.clientWidth || 440;
      const height = 290;
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(
        state.settings.avatarGreenScreen ? 0x00b140 : 0x050b1f
      );

      const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
      camera.position.set(0, 0.3, 4.2);

      renderer = new THREE.WebGLRenderer({
        antialias: !isSw,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      });
      renderer.setSize(width, height);
      renderer.setPixelRatio(isSw ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.15;
      container.innerHTML = '';
      container.appendChild(renderer.domElement);
      avatarRendererRef.current = renderer;
      disposeEnv = attachStudioEnvironment(renderer, scene);

      const hemi = new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 0.75);
      const key = new THREE.DirectionalLight(0xfef08a, 1.85);
      key.position.set(3, 4, 5);
      const rim = new THREE.PointLight(0x22d3ee, 2.2, 14);
      rim.position.set(-3, 1, 3);
      scene.add(hemi, key, rim);

      const avatarGroup = new THREE.Group();
      scene.add(avatarGroup);

      const primaryMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(state.settings.avatarPrimaryColor),
        metalness: 0.45,
        roughness: 0.25,
      });
      const accentMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(state.settings.avatarAccentColor),
        emissive: new THREE.Color(state.settings.avatarAccentColor),
        emissiveIntensity: 0.35,
        metalness: 0.85,
        roughness: 0.18,
      });
      const eyeMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
      mats.push(primaryMat, accentMat, eyeMat);

      // Head mesh matching preset
      const headGeo =
        state.settings.avatarPreset === 'crystal_knight'
          ? new THREE.DodecahedronGeometry(0.95, 0)
          : state.settings.avatarPreset === 'cosmic_sage'
          ? new THREE.SphereGeometry(0.92, 32, 32)
          : new THREE.BoxGeometry(1.42, 1.42, 1.32);
      geos.push(headGeo);
      const head = new THREE.Mesh(headGeo, primaryMat);
      head.position.y = 0.25;
      avatarGroup.add(head);

      // Eyes
      const eyeGeo = new THREE.SphereGeometry(0.14, 16, 16);
      geos.push(eyeGeo);
      const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
      const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
      leftEye.position.set(-0.34, 0.38, 0.82);
      rightEye.position.set(0.34, 0.38, 0.82);
      avatarGroup.add(leftEye, rightEye);

      // Animated Mouth/Jaw bar
      const mouthGeo = new THREE.BoxGeometry(0.55, 0.12, 0.18);
      geos.push(mouthGeo);
      const mouth = new THREE.Mesh(mouthGeo, accentMat);
      mouth.position.set(0, -0.14, 0.85);
      avatarGroup.add(mouth);

      // Crown / Halo
      const crownGeo = new THREE.TorusGeometry(1.22, 0.065, 16, 48);
      geos.push(crownGeo);
      const crown = new THREE.Mesh(crownGeo, accentMat);
      crown.position.y = 0.95;
      crown.rotation.x = Math.PI / 2.2;
      avatarGroup.add(crown);

      // Shoulders pedestal
      const bodyGeo = new THREE.CylinderGeometry(0.65, 1.05, 0.95, 24);
      geos.push(bodyGeo);
      const body = new THREE.Mesh(bodyGeo, primaryMat);
      body.position.y = -1.1;
      avatarGroup.add(body);

      const resizeObserver = new ResizeObserver((entries) => {
        const w = entries[0]?.contentRect.width;
        if (w && w > 40 && renderer) {
          camera.aspect = w / height;
          camera.updateProjectionMatrix();
          renderer.setSize(w, height);
        }
      });
      resizeObserver.observe(container);

      const clock = new THREE.Clock();
      const animate = () => {
        animId = requestAnimationFrame(animate);
        const t = clock.getElapsedTime();
        const micBoost = micLevelRef.current * (state.settings.avatarMicSensitivity / 50);
        const bobAmp = state.settings.avatarHeadBobAmount / 450;

        avatarGroup.rotation.y = Math.sin(t * 0.9) * 0.22;
        avatarGroup.rotation.x = Math.sin(t * 1.4) * bobAmp + micBoost * 0.12;
        mouth.scale.y = 1 + Math.min(3.5, micBoost * 4.5);

        if (state.settings.avatarBlinkEnabled) {
          const blink = Math.sin(t * 2.1) > 0.96 ? 0.15 : 1;
          leftEye.scale.y = blink;
          rightEye.scale.y = blink;
        }
        crown.rotation.z = t * 0.8;
        renderer?.render(scene, camera);
      };
      animate();

      return () => {
        resizeObserver.disconnect();
        cancelAnimationFrame(animId);
        disposeEnv();
        geos.forEach((g) => g.dispose());
        mats.forEach((m) => m.dispose());
        if (renderer) {
          renderer.dispose();
          renderer.domElement.remove();
        }
        avatarRendererRef.current = null;
      };
    } catch {
      return undefined;
    }
  }, [
    activeFeature,
    state.settings.avatarPreset,
    state.settings.avatarPrimaryColor,
    state.settings.avatarAccentColor,
    state.settings.avatarGreenScreen,
    state.settings.avatarMicSensitivity,
    state.settings.avatarHeadBobAmount,
    state.settings.avatarBlinkEnabled,
  ]);

  useEffect(() => {
    const stopMic = () => {
      cancelAnimationFrame(micRafRef.current);
      micStreamRef.current?.getTracks().forEach((tr) => tr.stop());
      micStreamRef.current = null;
      try {
        void micCtxRef.current?.close();
      } catch {
        // ignore
      }
      micCtxRef.current = null;
      micLevelRef.current = 0;
    };
    if (activeFeature !== 'avatar_3d' && micStreamRef.current) {
      stopMic();
      setMicActive(false);
    }
    return () => {
      if (activeFeature !== 'avatar_3d') return;
      stopMic();
    };
  }, [activeFeature]);

  const toggleAvatarMic = async () => {
    if (micActive) {
      cancelAnimationFrame(micRafRef.current);
      micStreamRef.current?.getTracks().forEach((tr) => tr.stop());
      micStreamRef.current = null;
      try {
        void micCtxRef.current?.close();
      } catch {
        // ignore
      }
      micCtxRef.current = null;
      micLevelRef.current = 0;
      setMicActive(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      if (ctx.state === 'suspended') void ctx.resume();
      micCtxRef.current = ctx;
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      const buf = new Uint8Array(analyser.frequencyBinCount);
      setMicActive(true);
      const sampleLoop = () => {
        if (!micStreamRef.current) return;
        analyser.getByteFrequencyData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i];
        micLevelRef.current = sum / (buf.length * 128);
        micRafRef.current = requestAnimationFrame(sampleLoop);
      };
      sampleLoop();
      onToast('تم ربط الميكروفون بالأفتار 3D — تكلم الآن!');
    } catch {
      onToast('تعذر الوصول إلى الميكروفون أو تم رفض الإذن');
    }
  };

  // =========================================================================
  // 8. LIVE HIGHLIGHTS CLIPPER STATE
  // =========================================================================
  const [clipTitle, setClipTitle] = useState('لقطة حماسية من البث الأدبي');
  const [clipStart, setClipStart] = useState(15);
  const [clipEnd, setClipEnd] = useState(45);
  const [clipCaption, setClipCaption] = useState('أجمل ما قيل الليلة في منصة عاصم ✨');

  // =========================================================================
  // 9. LITERARY GUILDS STATE
  // =========================================================================
  const [guildMsgInput, setGuildMsgInput] = useState('');
  const activeGuild =
    state.guilds.find((g) => g.id === state.joinedGuildId) || state.guilds[0];

  // =========================================================================
  // 10. PODCASTS TIMESTAMP PLAYER STATE
  // =========================================================================
  const [activePodId, setActivePodId] = useState(state.podcasts[0]?.id || 'pod1');
  const [podPlaying, setPodPlaying] = useState(false);
  const [podCurrentSec, setPodCurrentSec] = useState(0);
  const activePod = state.podcasts.find((p) => p.id === activePodId) || state.podcasts[0];

  useEffect(() => {
    if (!podPlaying || !activePod) return;
    const id = window.setInterval(() => {
      setPodCurrentSec((prev) => Math.min(activePod.durationSec, prev + state.settings.podcastSpeed));
    }, 1000);
    return () => window.clearInterval(id);
  }, [podPlaying, activePod, state.settings.podcastSpeed]);

  useEffect(() => {
    if (podPlaying && activePod && podCurrentSec >= activePod.durationSec) {
      setPodPlaying(false);
      setPodCurrentSec(0);
    }
  }, [podPlaying, podCurrentSec, activePod]);

  // =========================================================================
  // 11. READING TWIN MATCHES COMPUTED FROM REGISTERED USERS
  // =========================================================================
  const twinMatches = useMemo(() => {
    const others = registeredUsers.filter(
      (u) => (u.displayName || '').trim() !== userName.trim()
    );
    const basePool =
      others.length > 0
        ? others
        : [
            { uid: 'u-demo-1', displayName: 'سارة النجدي', onlineStatus: 'متصل', bio: 'عاشقة الفانتازيا وعلم الفلك', isDemo: true },
            { uid: 'u-demo-2', displayName: 'يزيد الكندي', onlineStatus: 'مشغول', bio: 'مهتم بالتاريخ والروايات الملحمية', isDemo: true },
            { uid: 'u-demo-3', displayName: 'مريم الجابر', onlineStatus: 'متصل', bio: 'قارئة كتب علم النفس والأدب', isDemo: true },
          ];
    return basePool
      .map((u, idx) => {
        const displayName = u.displayName || 'قارئ عاصم';
        const score = 58 + ((displayName.length * 7 + idx * 13) % 41);
        return {
          uid: u.uid,
          name: displayName,
          photoUrl: 'photoUrl' in u ? u.photoUrl : undefined,
          online: 'onlineStatus' in u && u.onlineStatus === 'متصل',
          isDemo: 'isDemo' in u && Boolean(u.isDemo),
          sharedGenre: ['الفانتازيا الملحمية', 'الأدب العربي', 'التطوير الذاتي', 'الخيال العلمي'][idx % 4],
          score,
        };
      })
      .filter((m) => m.score >= state.settings.twinMinScorePct)
      .sort((a, b) =>
        state.settings.twinPrioritizeActiveOnline
          ? Number(b.online) - Number(a.online) || b.score - a.score
          : b.score - a.score
      );
  }, [registeredUsers, userName, state.settings.twinMinScorePct, state.settings.twinPrioritizeActiveOnline]);

  // Render active feature
  if (activeFeature === 'avatar_3d') {
    return (
      <div className="space-y-4">
        <div>
          <h3 className="font-display font-black text-base sm:text-lg text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-cyan-300" />
            بث الأفتار التفاعلي ثلاثي الأبعاد (3D VTuber Studio)
          </h3>
          <p className="text-xs text-slate-300">
            تجسّد في شخصية 3D تتكلم وتتحرك مع صوتك مباشرة بدلاً من فتح الكاميرا الحقيقية
          </p>
        </div>

        <SettingsAccordion
          title="الأفتار ثلاثي الأبعاد"
          open={settingsOpen}
          onToggle={() => setSettingsOpen((v) => !v)}
        >
          <div>
            <span className="text-slate-300">نموذج الأفتار: </span>
            <select
              value={state.settings.avatarPreset}
              onChange={(e) =>
                updateSettings(
                  'avatarPreset',
                  e.target.value as 'crystal_knight' | 'cosmic_sage' | 'phoenix_bot'
                )
              }
              className="rounded-lg border border-white/15 bg-slate-950 px-2 py-1 text-white"
            >
              <option value="crystal_knight">فارس الكريستال</option>
              <option value="cosmic_sage">حكيم المجرات</option>
              <option value="phoenix_bot">روبوت العنقاء</option>
            </select>
          </div>
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-1.5 text-slate-200">
              <span>لون الأفتار:</span>
              <input
                type="color"
                value={state.settings.avatarPrimaryColor}
                onChange={(e) => updateSettings('avatarPrimaryColor', e.target.value)}
              />
            </label>
            <label className="flex items-center gap-1.5 text-slate-200">
              <span>التاج والفم:</span>
              <input
                type="color"
                value={state.settings.avatarAccentColor}
                onChange={(e) => updateSettings('avatarAccentColor', e.target.value)}
              />
            </label>
          </div>
          <div>
            <span className="text-slate-300">حساسية الميكروفون: {state.settings.avatarMicSensitivity}%</span>
            <input
              type="range"
              min={20}
              max={100}
              value={state.settings.avatarMicSensitivity}
              onChange={(e) => updateSettings('avatarMicSensitivity', Number(e.target.value))}
              className="w-full accent-cyan-400"
            />
          </div>
          <div>
            <span className="text-slate-300">حركة الرأس: {state.settings.avatarHeadBobAmount}%</span>
            <input
              type="range"
              min={0}
              max={100}
              value={state.settings.avatarHeadBobAmount}
              onChange={(e) => updateSettings('avatarHeadBobAmount', Number(e.target.value))}
              className="w-full accent-cyan-400"
            />
          </div>
          <label className="flex items-center justify-between text-slate-200 cursor-pointer">
            <span>رمش العينين التلقائي</span>
            <input
              type="checkbox"
              checked={state.settings.avatarBlinkEnabled}
              onChange={(e) => updateSettings('avatarBlinkEnabled', e.target.checked)}
              className="accent-cyan-400"
            />
          </label>
          <label className="flex items-center justify-between text-slate-200 cursor-pointer">
            <span>خلفية كروما خضراء للمونتاج</span>
            <input
              type="checkbox"
              checked={state.settings.avatarGreenScreen}
              onChange={(e) => updateSettings('avatarGreenScreen', e.target.checked)}
              className="accent-emerald-400"
            />
          </label>
        </SettingsAccordion>

        <div
          ref={avatarMountRef}
          className="w-full h-[290px] rounded-2xl border border-cyan-400/40 overflow-hidden bg-slate-950"
        />

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void toggleAvatarMic()}
            className={`px-4 py-2 rounded-xl font-black text-xs inline-flex items-center gap-1.5 cursor-pointer ${
              micActive
                ? 'bg-rose-500 text-white'
                : 'bg-gradient-to-r from-cyan-400 to-sky-400 text-slate-950'
            }`}
          >
            {micActive ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            <span>{micActive ? 'فصل الميكروفون' : 'ربط الميكروفون لتحريك الفم'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const canvas = avatarRendererRef.current?.domElement;
              if (!canvas) return;
              const url = canvas.toDataURL('image/png');
              const a = document.createElement('a');
              a.href = url;
              a.download = `assem-avatar-3d-${Date.now()}.png`;
              a.click();
              onToast('تم التقاط صورة الأفتار 3D وتنزيلها!');
            }}
            className="px-4 py-2 rounded-xl border border-amber-300/45 bg-amber-500/20 text-amber-100 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Camera className="w-4 h-4" />
            <span>تصوير الأفتار PNG</span>
          </button>
        </div>
      </div>
    );
  }

  if (activeFeature === 'events_tickets') {
    const downloadDigitalTicket = (evTitle: string, host: string, startsAt: string) => {
      const c = document.createElement('canvas');
      c.width = 960;
      c.height = 460;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      const g = ctx.createLinearGradient(0, 0, 960, 460);
      g.addColorStop(0, '#070b24');
      g.addColorStop(1, '#1e1b4b');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 960, 460);

      drawRoundRect(ctx, 24, 24, 912, 412, 24);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.direction = 'rtl';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 28px Cairo, sans-serif';
      ctx.fillText('تذكرة دخول VIP — مسرح فعاليات منصة عاصم', 480, 90);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 34px Cairo, sans-serif';
      ctx.fillText(evTitle.slice(0, 46), 480, 175);

      ctx.fillStyle = '#67e8f9';
      ctx.font = '24px Cairo, sans-serif';
      ctx.fillText(`حامل التذكرة: ${userName} • تقديم: ${host}`, 480, 250);
      ctx.fillText(`الموعد: ${startsAt}`, 480, 305);

      ctx.fillStyle = '#a7f3d0';
      ctx.font = 'bold 20px monospace';
      ctx.fillText(`ASSEM-TICKET-${Math.floor(100000 + Math.random() * 899999)}`, 480, 380);

      const a = document.createElement('a');
      a.href = c.toDataURL('image/png');
      a.download = `assem-ticket-${Date.now()}.png`;
      a.click();
      onToast('تم تنزيل تذكرتك الرقمية بنجاح!');
    };

    return (
      <div className="space-y-4">
        <div>
          <h3 className="font-display font-black text-base sm:text-lg text-white flex items-center gap-2">
            <Ticket className="w-5 h-5 text-amber-300" />
            مسرح الفعاليات الكبرى والتذاكر الرقمية
          </h3>
          <p className="text-xs text-slate-300">
            احجز تذكرتك المجانية أو الـ VIP لحفلات إطلاق الروايات والأمسيات الأدبية وحمّل شهادتك
          </p>
        </div>

        <SettingsAccordion
          title="الفعاليات والتذاكر"
          open={settingsOpen}
          onToggle={() => setSettingsOpen((v) => !v)}
        >
          <div>
            <span className="text-slate-300">التذكير قبل الفعالية: </span>
            <select
              value={state.settings.eventsRemindMinutes}
              onChange={(e) => updateSettings('eventsRemindMinutes', Number(e.target.value) as 15 | 30 | 60)}
              className="rounded-lg border border-white/15 bg-slate-950 px-2 py-1 text-white"
            >
              <option value={15}>15 دقيقة</option>
              <option value={30}>30 دقيقة</option>
              <option value={60}>ساعة واحدة</option>
            </select>
          </div>
          <label className="flex items-center justify-between text-slate-200 cursor-pointer">
            <span>إظهار عدد المقاعد المتبقية</span>
            <input
              type="checkbox"
              checked={state.settings.eventsShowSeatsLeft}
              onChange={(e) => updateSettings('eventsShowSeatsLeft', e.target.checked)}
              className="accent-amber-400"
            />
          </label>
        </SettingsAccordion>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {state.events.map((ev) => {
            const booked = state.claimedTicketIds.includes(ev.id);
            return (
              <div
                key={ev.id}
                className="rounded-2xl border border-amber-300/35 bg-slate-900/90 p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-0.5 rounded-lg bg-amber-500/20 text-[10px] font-bold text-amber-200">
                    {ev.category}
                  </span>
                  {state.settings.eventsShowSeatsLeft && (
                    <span className="text-[11px] text-cyan-200">
                      المتبقي {Math.max(1, ev.seatsTotal - ev.seatsTaken)} مقعداً
                    </span>
                  )}
                </div>
                <h4 className="font-extrabold text-sm text-white">{ev.title}</h4>
                <p className="text-xs text-slate-300">{ev.description}</p>
                <p className="text-[11px] text-sky-200 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>{ev.startsAt} — بإشراف: {ev.host}</span>
                </p>

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    disabled={booked}
                    onClick={() => {
                      updateState((p) => ({
                        ...p,
                        claimedTicketIds: [...p.claimedTicketIds, ev.id],
                      }));
                      onToast(`تم حجز مقعدك في «${ev.title}»!`);
                    }}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-black cursor-pointer ${
                      booked
                        ? 'bg-emerald-500/20 text-emerald-200'
                        : 'bg-amber-400 text-slate-950'
                    }`}
                  >
                    {booked ? 'تم حجز تذكرتك ✓' : 'احجز تذكرتك مجاناً'}
                  </button>
                  {booked && (
                    <button
                      type="button"
                      onClick={() => downloadDigitalTicket(ev.title, ev.host, ev.startsAt)}
                      className="px-3 py-1.5 rounded-xl border border-cyan-400/40 bg-cyan-500/15 text-xs font-bold text-cyan-100 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>تنزيل التذكرة PNG</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (activeFeature === 'highlights_clip') {
    return (
      <div className="space-y-4">
        <div>
          <h3 className="font-display font-black text-base sm:text-lg text-white flex items-center gap-2">
            <Scissors className="w-5 h-5 text-cyan-300" />
            غرفة مونتاج واستخلاص المقاطع من البث (Auto-Highlights)
          </h3>
          <p className="text-xs text-slate-300">
            استخلص أجمل اللقطات وأضف عنواناً متحركاً ثم انشرها مباشرة في مجتمع المنصة أو الريلز
          </p>
        </div>

        <SettingsAccordion
          title="استوديو المقاطع"
          open={settingsOpen}
          onToggle={() => setSettingsOpen((v) => !v)}
        >
          <div>
            <span className="text-slate-300">المدة الافتراضية للمقطع: </span>
            <select
              value={state.settings.clipDefaultSec}
              onChange={(e) => updateSettings('clipDefaultSec', Number(e.target.value) as 15 | 30 | 60)}
              className="rounded-lg border border-white/15 bg-slate-950 px-2 py-1 text-white"
            >
              <option value={15}>15 ثانية</option>
              <option value={30}>30 ثانية</option>
              <option value={60}>60 ثانية</option>
            </select>
          </div>
          <label className="flex items-center justify-between text-slate-200 cursor-pointer">
            <span>التقاط ذروة التفاعل تلقائياً</span>
            <input
              type="checkbox"
              checked={state.settings.clipPeakDetect}
              onChange={(e) => updateSettings('clipPeakDetect', e.target.checked)}
              className="accent-cyan-400"
            />
          </label>
          <label className="flex items-center justify-between text-slate-200 cursor-pointer">
            <span>إضافة شعار منصة عاصم على المقطع</span>
            <input
              type="checkbox"
              checked={state.settings.clipWatermark}
              onChange={(e) => updateSettings('clipWatermark', e.target.checked)}
              className="accent-cyan-400"
            />
          </label>
        </SettingsAccordion>

        <div className="rounded-2xl border border-cyan-400/35 bg-slate-900/90 p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              value={clipTitle}
              onChange={(e) => setClipTitle(e.target.value)}
              placeholder="عنوان اللقطة..."
              className="rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              value={clipCaption}
              onChange={(e) => setClipCaption(e.target.value)}
              placeholder="النص التوضيحي على المقطع..."
              className="rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
            />
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs text-slate-300">
            <div>
              <span>بداية القص: {clipStart} ثانية</span>
              <input
                type="range"
                min={0}
                max={180}
                value={clipStart}
                onChange={(e) => {
                  const nextStart = Number(e.target.value);
                  setClipStart(nextStart);
                  if (clipEnd < nextStart + 5) setClipEnd(Math.min(240, nextStart + 5));
                }}
                className="w-full accent-cyan-400"
              />
            </div>
            <div>
              <span>نهاية القص: {clipEnd} ثانية</span>
              <input
                type="range"
                min={Math.min(235, clipStart + 5)}
                max={240}
                value={Math.max(clipStart + 5, clipEnd)}
                onChange={(e) => setClipEnd(Number(e.target.value))}
                className="w-full accent-amber-400"
              />
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              const dur = Math.max(5, clipEnd - clipStart);
              updateState((p) => ({
                ...p,
                clips: [
                  {
                    id: `clip-${Date.now()}`,
                    title: clipTitle.trim() || 'مقطع مميز',
                    durationSec: dur,
                    startSec: clipStart,
                    endSec: clipEnd,
                    caption: clipCaption,
                    style: state.settings.clipAutoCaptions ? 'بترجمة آلية' : 'خام',
                    createdAt: Date.now(),
                  },
                  ...p.clips,
                ],
              }));
              onToast(`تم قص واستخلاص مقطع (${dur} ثانية)!`);
            }}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-400 text-slate-950 font-black text-xs cursor-pointer"
          >
            استخلاص وحفظ المقطع
          </button>
        </div>

        <div className="space-y-2">
          {state.clips.map((c) => (
            <div
              key={c.id}
              className="rounded-xl border border-white/15 bg-slate-900/80 p-3 flex flex-wrap items-center justify-between gap-2"
            >
              <div>
                <h4 className="font-bold text-sm text-white">{c.title}</h4>
                <p className="text-[11px] text-slate-300">
                  {c.caption} • المدة: {c.durationSec}ث ({c.startSec}ث ← {c.endSec}ث) • {c.style}
                </p>
              </div>
              {onAddPost && (
                <button
                  type="button"
                  onClick={() => {
                    void onAddPost(`🎬 مقطع مختار من البث: «${c.title}» (${c.durationSec} ثانية)\n${c.caption}`, 'صور وفيديو');
                    onToast('تمت مشاركة اللقطة في مجتمع المنصة!');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-amber-400 text-slate-950 font-black text-xs cursor-pointer"
                >
                  نشر في المجتمع
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (activeFeature === 'guilds') {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display font-black text-base sm:text-lg text-white flex items-center gap-2">
              <Shield className="w-5 h-5 text-amber-300" />
              العائلات والقبائل الأدبية (Guilds & Clubs)
            </h3>
            <p className="text-xs text-slate-300">
              انضم لقبيلة قرّاء وتحدَّ باقي العائلات على النقاط الأسبوعية والشارات الحصرية
            </p>
          </div>
          <select
            value={state.joinedGuildId}
            onChange={(e) => {
              const id = e.target.value;
              updateState((p) => ({ ...p, joinedGuildId: id }));
              onToast('تم الانضمام وتبديل القبيلة الأدبية النشطة');
            }}
            className="rounded-xl border border-amber-300/40 bg-slate-900 px-3 py-2 text-xs text-white"
          >
            {state.guilds.map((g) => (
              <option key={g.id} value={g.id}>
                {g.emblem} {g.name} ({g.weeklyPoints} نقطة)
              </option>
            ))}
          </select>
        </div>

        <SettingsAccordion
          title="العائلات والقبائل"
          open={settingsOpen}
          onToggle={() => setSettingsOpen((v) => !v)}
        >
          <div>
            <span className="text-slate-300">هدفي اليومي للقبيلة: {state.settings.guildDailyGoalPts} نقطة</span>
            <input
              type="range"
              min={50}
              max={500}
              step={25}
              value={state.settings.guildDailyGoalPts}
              onChange={(e) => updateSettings('guildDailyGoalPts', Number(e.target.value))}
              className="w-full accent-amber-400"
            />
          </div>
          <label className="flex items-center justify-between text-slate-200 cursor-pointer">
            <span>إظهار راية القبيلة في ملفي</span>
            <input
              type="checkbox"
              checked={state.settings.guildShowBanner}
              onChange={(e) => updateSettings('guildShowBanner', e.target.checked)}
              className="accent-amber-400"
            />
          </label>
        </SettingsAccordion>

        {activeGuild && (
          <div className="rounded-2xl border border-amber-300/40 bg-slate-900/90 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="font-black text-base text-white">
                  {activeGuild.emblem} {activeGuild.name}
                </h4>
                <p className="text-xs text-amber-200">{activeGuild.motto}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  updateState((p) => ({
                    ...p,
                    guilds: p.guilds.map((g) =>
                      g.id === activeGuild.id
                        ? { ...g, weeklyPoints: g.weeklyPoints + 50 }
                        : g
                    ),
                  }));
                  onToast('دعمت قبيلتك بـ +50 نقطة في تحدي الأسبوع!');
                }}
                className="px-3.5 py-2 rounded-xl bg-amber-400 text-slate-950 font-black text-xs cursor-pointer"
              >
                +50 نقطة لتحدي القبيلة
              </button>
            </div>
            <p className="text-xs text-cyan-200 bg-cyan-500/10 border border-cyan-400/25 rounded-xl px-3 py-2">
              🎯 التحدي الأسبوعي: {activeGuild.weeklyChallenge} • النقاط الحالية: {activeGuild.weeklyPoints.toLocaleString('ar-EG')}
            </p>
            <div className="space-y-1.5 max-h-40 overflow-y-auto cosmic-scroll">
              {activeGuild.messages.map((m) => (
                <div key={m.id} className="rounded-xl bg-slate-950/90 border border-white/10 px-3 py-2 text-xs">
                  <span className="font-bold text-amber-200">{m.author}: </span>
                  <span className="text-slate-100">{m.text}</span>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={guildMsgInput}
                onChange={(e) => setGuildMsgInput(e.target.value)}
                placeholder="اكتب رسالة لأعضاء قبيلتك..."
                className="flex-1 rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
              />
              <button
                type="button"
                onClick={() => {
                  if (!guildMsgInput.trim()) return;
                  updateState((p) => ({
                    ...p,
                    guilds: p.guilds.map((g) =>
                      g.id === activeGuild.id
                        ? {
                            ...g,
                            messages: [
                              ...g.messages,
                              {
                                id: `gm-${Date.now()}`,
                                author: userName,
                                text: guildMsgInput.trim(),
                                time: 'الآن',
                              },
                            ],
                          }
                        : g
                    ),
                  }));
                  setGuildMsgInput('');
                }}
                className="px-4 py-2 rounded-xl bg-cyan-400 text-slate-950 font-black text-xs cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (activeFeature === 'podcasts') {
    const fmt = (sec: number) =>
      `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
    return (
      <div className="space-y-4">
        <div>
          <h3 className="font-display font-black text-base sm:text-lg text-white flex items-center gap-2">
            <Headphones className="w-5 h-5 text-sky-300" />
            منصة البودكاست الدائم بالفصول الزمنية (Timestamps)
          </h3>
          <p className="text-xs text-slate-300">
            استمع للحلقات الثقافية والروائية وانتقل بضغطة واحدة إلى أي فصل زمني داخل الحلقة
          </p>
        </div>

        <SettingsAccordion
          title="مشغل البودكاست"
          open={settingsOpen}
          onToggle={() => setSettingsOpen((v) => !v)}
        >
          <div>
            <span className="text-slate-300">سرعة الاستماع: </span>
            <select
              value={state.settings.podcastSpeed}
              onChange={(e) => updateSettings('podcastSpeed', Number(e.target.value) as 1 | 1.25 | 1.5 | 1.75)}
              className="rounded-lg border border-white/15 bg-slate-950 px-2 py-1 text-white"
            >
              <option value={1}>1.0x عادي</option>
              <option value={1.25}>1.25x سريع</option>
              <option value={1.5}>1.5x متقدم</option>
              <option value={1.75}>1.75x مكثف</option>
            </select>
          </div>
          <label className="flex items-center justify-between text-slate-200 cursor-pointer">
            <span>الانتقال السلس للفصول الزمنية</span>
            <input
              type="checkbox"
              checked={state.settings.podcastAutoChapterJump}
              onChange={(e) => updateSettings('podcastAutoChapterJump', e.target.checked)}
              className="accent-sky-400"
            />
          </label>
        </SettingsAccordion>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {state.podcasts.map((pod) => (
            <button
              key={pod.id}
              type="button"
              onClick={() => {
                setActivePodId(pod.id);
                setPodCurrentSec(0);
              }}
              className={`text-right p-3.5 rounded-2xl border transition-all cursor-pointer ${
                pod.id === activePod?.id
                  ? 'border-sky-400 bg-sky-500/20'
                  : 'border-white/15 bg-slate-900/80'
              }`}
            >
              <h4 className="font-extrabold text-sm text-white">{pod.title}</h4>
              <p className="text-[11px] text-sky-200 mt-0.5">
                {pod.host} • المدة: {fmt(pod.durationSec)}
              </p>
            </button>
          ))}
        </div>

        {activePod && (
          <div className="rounded-2xl border border-sky-400/40 bg-slate-900/90 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setPodPlaying((v) => !v)}
                className="px-4 py-2 rounded-xl bg-sky-400 text-slate-950 font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                {podPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{podPlaying ? 'إيقاف مؤقت' : 'تشغيل الحلقة الآن'}</span>
              </button>
              <span className="text-xs font-bold text-cyan-200">
                {fmt(podCurrentSec)} / {fmt(activePod.durationSec)} ({state.settings.podcastSpeed}x)
              </span>
            </div>

            <input
              type="range"
              min={0}
              max={activePod.durationSec}
              value={podCurrentSec}
              onChange={(e) => setPodCurrentSec(Number(e.target.value))}
              className="w-full accent-sky-400"
            />

            <div className="flex flex-wrap gap-1.5">
              {activePod.chapters.map((ch) => (
                <button
                  key={ch.label}
                  type="button"
                  onClick={() => {
                    setPodCurrentSec(ch.timeSec);
                    setPodPlaying(true);
                    onToast(`تم القفز إلى: ${ch.label}`);
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-950 border border-sky-400/35 text-[11px] text-sky-200 hover:bg-sky-500/20 cursor-pointer"
                >
                  ⏱ {fmt(ch.timeSec)} — {ch.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Feature 11: Reading Twin Matcher
  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-display font-black text-base sm:text-lg text-white flex items-center gap-2">
          <HeartHandshake className="w-5 h-5 text-pink-400" />
          توأم القراءة والمطابقة الذكية للأصدقاء
        </h3>
        <p className="text-xs text-slate-300">
          يكتشف أقرب القرّاء إلى ذوقك الأدبي ونوع رواياتك المفضلة من أعضاء المنصة الحقيقيين
        </p>
      </div>

      <SettingsAccordion
        title="مطابقة القراء"
        open={settingsOpen}
        onToggle={() => setSettingsOpen((v) => !v)}
      >
        <div>
          <span className="text-slate-300">الحد الأدنى للتطابق: {state.settings.twinMinScorePct}%</span>
          <input
            type="range"
            min={50}
            max={90}
            step={5}
            value={state.settings.twinMinScorePct}
            onChange={(e) => updateSettings('twinMinScorePct', Number(e.target.value))}
            className="w-full accent-pink-400"
          />
        </div>
        <label className="flex items-center justify-between text-slate-200 cursor-pointer">
          <span>إعطاء الأولوية للمتصلين الآن</span>
          <input
            type="checkbox"
            checked={state.settings.twinPrioritizeActiveOnline}
            onChange={(e) => updateSettings('twinPrioritizeActiveOnline', e.target.checked)}
            className="accent-pink-400"
          />
        </label>
      </SettingsAccordion>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
        {twinMatches.map((m) => {
          const connected = state.connectedTwinIds.includes(m.uid);
          return (
            <div
              key={m.uid}
              className="rounded-2xl border border-pink-400/35 bg-slate-900/90 p-3.5 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <h4 className="font-extrabold text-sm text-white">{m.name}</h4>
                <span className="px-2 py-0.5 rounded-full bg-pink-500/20 text-[11px] font-black text-pink-200">
                  تطابق {m.score}%
                </span>
              </div>
              <p className="text-[11px] text-cyan-200">📚 الذوق المشترك: {m.sharedGenre}</p>
              <p className="text-[10.5px] text-slate-400">
                {m.online ? '🟢 متصل الآن' : '⚪ متصل مؤخراً'}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (!connected) {
                      updateState((p) => ({
                        ...p,
                        connectedTwinIds: [...p.connectedTwinIds, m.uid],
                      }));
                    }
                    if (onOpenChatWithUser && !m.isDemo) {
                      onOpenChatWithUser(m.uid);
                    } else {
                      onToast(`تمت إضافة ${m.name} كتوأم قراءة في قائمتك!`);
                    }
                  }}
                  className="flex-1 py-1.5 rounded-xl bg-gradient-to-r from-pink-400 to-fuchsia-400 text-slate-950 font-black text-xs cursor-pointer"
                >
                  {connected ? (m.isDemo ? 'توأم قراءة محفوظ ✓' : 'محادثة مباشرة') : 'ربط كتوأم قراءة'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
