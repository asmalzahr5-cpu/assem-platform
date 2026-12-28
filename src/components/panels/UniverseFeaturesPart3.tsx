import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Award,
  BadgeCheck,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Download,
  Lock,
  Palette,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  ThumbsUp,
  Trophy,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { Novel, SocialPost } from '../../types';
import type { UniverseTabCommonProps } from './UniverseFeaturesPart1';
import type { UniverseFeatureId } from '../../utils/universeHubStore';
import {
  attachStudioEnvironment,
  detectSoftwareWebGL,
} from '../../utils/threeStudioHelper';

const SettingsCard: React.FC<{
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

export const UniverseFeaturesPart3: React.FC<
  UniverseTabCommonProps & {
    activeFeature: UniverseFeatureId;
    novels: Novel[];
    posts: SocialPost[];
    onAddPost?: (content: string, category?: string) => void | Promise<void>;
  }
> = ({
  activeFeature,
  state,
  updateState,
  updateSettings,
  userName,
  novels,
  posts,
  onToast,
  onAddPost,
}) => {
  const [settingsOpen, setSettingsOpen] = useState(false);

  // =========================================================================
  // 12. TOURNAMENTS
  // =========================================================================
  const [entryTitle, setEntryTitle] = useState('');
  const [entryExcerpt, setEntryExcerpt] = useState('');

  // =========================================================================
  // 13. OFFLINE & SYNC STATUS
  // =========================================================================
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  useEffect(() => {
    const up = () => setIsOnline(true);
    const down = () => setIsOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);

  // =========================================================================
  // 14. THREE.JS 3D BOOK COVER STUDIO
  // =========================================================================
  const coverMountRef = useRef<HTMLDivElement | null>(null);
  const coverRendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const coverResourcesRef = useRef<{
    frontCanvas: HTMLCanvasElement;
    frontTex: THREE.CanvasTexture;
    frontMat: THREE.MeshStandardMaterial;
    spineMat: THREE.MeshStandardMaterial;
    spot: THREE.DirectionalLight;
  } | null>(null);
  const coverRotSpeedRef = useRef(state.settings.coverRotationSpeed);
  coverRotSpeedRef.current = state.settings.coverRotationSpeed;

  const paintCoverTexture = (
    c: HTMLCanvasElement,
    draft: typeof state.coverDraft
  ) => {
    const cctx = c.getContext('2d');
    if (!cctx) return;
    cctx.fillStyle = draft.bgHex || '#0b1437';
    cctx.fillRect(0, 0, 512, 768);

    const g = cctx.createRadialGradient(256, 310, 30, 256, 310, 320);
    g.addColorStop(0, `${draft.accentHex || '#fbbf24'}44`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    cctx.fillStyle = g;
    cctx.fillRect(0, 0, 512, 768);

    cctx.strokeStyle = draft.accentHex || '#fbbf24';
    cctx.lineWidth = 8;
    cctx.strokeRect(24, 24, 464, 720);

    cctx.direction = 'rtl';
    cctx.textAlign = 'center';
    cctx.fillStyle = draft.accentHex || '#fbbf24';
    cctx.font = 'bold 44px Cairo, sans-serif';
    cctx.fillText(draft.title.slice(0, 26), 256, 260, 420);

    cctx.fillStyle = '#e2e8f0';
    cctx.font = '24px Cairo, sans-serif';
    cctx.fillText(draft.subtitle.slice(0, 38), 256, 330, 420);

    cctx.fillStyle = '#67e8f9';
    cctx.font = 'bold 28px Cairo, sans-serif';
    cctx.fillText(`بقلم: ${draft.author.slice(0, 26)}`, 256, 650, 420);
  };

  useEffect(() => {
    if (activeFeature !== 'cover_3d') return;
    const container = coverMountRef.current;
    if (!container) return;

    let animId = 0;
    let renderer: THREE.WebGLRenderer | null = null;
    let disposeEnv = () => {};
    const geos: THREE.BufferGeometry[] = [];
    const mats: THREE.Material[] = [];
    const textures: THREE.Texture[] = [];

    try {
      const isSw = detectSoftwareWebGL();
      const width = container.clientWidth || 440;
      const height = 310;
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x05091e);

      const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
      camera.position.set(0, 0.3, 4.6);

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
      coverRendererRef.current = renderer;
      disposeEnv = attachStudioEnvironment(renderer, scene);

      const hemi = new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 0.75);
      const spot = new THREE.DirectionalLight(
        0xfef08a,
        0.8 + (state.settings.coverSpotlightPower / 100) * 1.8
      );
      spot.position.set(3, 5, 5);
      const cyanRim = new THREE.PointLight(0x38bdf8, 1.8, 15);
      cyanRim.position.set(-4, -1, 3);
      scene.add(hemi, spot, cyanRim);

      const covCanvas = document.createElement('canvas');
      covCanvas.width = 512;
      covCanvas.height = 768;
      paintCoverTexture(covCanvas, state.coverDraft);

      const frontTex = new THREE.CanvasTexture(covCanvas);
      frontTex.colorSpace = THREE.SRGBColorSpace;
      frontTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      textures.push(frontTex);

      const metal = state.settings.coverFoilMetalness / 100;
      const frontMat = new THREE.MeshStandardMaterial({
        map: frontTex,
        metalness: metal * 0.65,
        roughness: 0.28,
      });
      const spineMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(state.coverDraft.bgHex || '#0b1437'),
        metalness: metal * 0.5,
        roughness: 0.35,
      });
      const pagesMat = new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.8,
      });
      mats.push(frontMat, spineMat, pagesMat);

      coverResourcesRef.current = {
        frontCanvas: covCanvas,
        frontTex,
        frontMat,
        spineMat,
        spot,
      };

      const bookGeo = new THREE.BoxGeometry(1.75, 2.55, 0.42);
      geos.push(bookGeo);
      const bookMesh = new THREE.Mesh(bookGeo, [
        pagesMat,
        spineMat,
        pagesMat,
        pagesMat,
        frontMat,
        spineMat,
      ]);
      scene.add(bookMesh);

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
        const speed = coverRotSpeedRef.current / 2500;
        bookMesh.rotation.y += speed;
        bookMesh.rotation.x = Math.sin(t * 0.8) * 0.14;
        bookMesh.position.y = Math.sin(t * 1.6) * 0.06;
        renderer?.render(scene, camera);
      };
      animate();

      return () => {
        resizeObserver.disconnect();
        cancelAnimationFrame(animId);
        disposeEnv();
        geos.forEach((g) => g.dispose());
        mats.forEach((m) => m.dispose());
        textures.forEach((tx) => tx.dispose());
        if (renderer) {
          renderer.dispose();
          renderer.domElement.remove();
        }
        coverRendererRef.current = null;
        coverResourcesRef.current = null;
      };
    } catch {
      return undefined;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeFeature]);

  // Live texture & PBR material updates without recreating WebGL context
  useEffect(() => {
    const res = coverResourcesRef.current;
    if (!res) return;
    paintCoverTexture(res.frontCanvas, state.coverDraft);
    res.frontTex.needsUpdate = true;
    res.spineMat.color.set(state.coverDraft.bgHex || '#0b1437');
    const metal = state.settings.coverFoilMetalness / 100;
    res.frontMat.metalness = metal * 0.65;
    res.spineMat.metalness = metal * 0.5;
    res.spot.intensity = 0.8 + (state.settings.coverSpotlightPower / 100) * 1.8;
  }, [
    state.coverDraft,
    state.settings.coverFoilMetalness,
    state.settings.coverSpotlightPower,
  ]);

  if (activeFeature === 'tournaments') {
    const activeT = state.tournaments[0];
    return (
      <div className="space-y-4">
        <div>
          <h3 className="font-display font-black text-base sm:text-lg text-white flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-300" />
            المسابقات والبطولات الموسمية للكتابة والقراءة
          </h3>
          <p className="text-xs text-slate-300">
            نافس المبدعين بنصوصك القصيرة واجمع أصوات القراء وتقييم لجنة التحكيم للفوز بجوائز النجوم
          </p>
        </div>

        <SettingsCard
          title="البطولات والتحكيم"
          open={settingsOpen}
          onToggle={() => setSettingsOpen((v) => !v)}
        >
          <div>
            <span className="text-slate-300">وزن تقييم التحكيم: {state.settings.tournamentJudgeWeight}%</span>
            <input
              type="range"
              min={10}
              max={80}
              step={10}
              value={state.settings.tournamentJudgeWeight}
              onChange={(e) => updateSettings('tournamentJudgeWeight', Number(e.target.value))}
              className="w-full accent-amber-400"
            />
          </div>
          <label className="flex items-center justify-between text-slate-200 cursor-pointer">
            <span>تصويت سري (إخفاء اسم المصوت)</span>
            <input
              type="checkbox"
              checked={state.settings.tournamentAnonymousVote}
              onChange={(e) => updateSettings('tournamentAnonymousVote', e.target.checked)}
              className="accent-amber-400"
            />
          </label>
        </SettingsCard>

        {activeT && (
          <div className="space-y-3">
            <div className="rounded-2xl border border-amber-300/45 bg-gradient-to-br from-amber-950/50 via-slate-900 to-slate-950 p-4 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-black text-base text-white">{activeT.title}</h4>
                <span className="px-3 py-1 rounded-full bg-amber-400 text-slate-950 text-xs font-black">
                  الجائزة: {activeT.prizeCoins.toLocaleString('ar-EG')} نجمة • {activeT.deadlineLabel}
                </span>
              </div>
              <p className="text-xs text-amber-100">{activeT.theme}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {activeT.entries.map((ent) => {
                const voted = state.votedEntryIds.includes(ent.id);
                return (
                  <div
                    key={ent.id}
                    className="rounded-2xl border border-white/15 bg-slate-900/90 p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <h5 className="font-extrabold text-sm text-white">{ent.title}</h5>
                      <span className="text-[11px] font-bold text-cyan-200">تحكيم: {ent.judgeScore}/100</span>
                    </div>
                    <p className="text-[11px] text-amber-200">بقلم: {ent.author}</p>
                    <p className="text-xs text-slate-300">{ent.excerpt}</p>
                    <button
                      type="button"
                      disabled={voted}
                      onClick={() => {
                        updateState((p) => ({
                          ...p,
                          votedEntryIds: [...p.votedEntryIds, ent.id],
                          tournaments: p.tournaments.map((t) =>
                            t.id === activeT.id
                              ? {
                                  ...t,
                                  entries: t.entries.map((x) =>
                                    x.id === ent.id ? { ...x, votes: x.votes + 1 } : x
                                  ),
                                }
                              : t
                          ),
                        }));
                        onToast(`تم تسجيل صوتك لمشاركة «${ent.title}»!`);
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-black inline-flex items-center gap-1.5 cursor-pointer ${
                        voted
                          ? 'bg-emerald-500/20 text-emerald-200'
                          : 'bg-cyan-400 text-slate-950'
                      }`}
                    >
                      <ThumbsUp className="w-3.5 h-3.5" />
                      <span>{voted ? `تم التصويت (${ent.votes})` : `صوّت الآن (${ent.votes})`}</span>
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="rounded-2xl border border-white/10 bg-slate-900/80 p-3.5 space-y-2">
              <p className="text-xs font-extrabold text-cyan-200">قدّم مشاركتك الأدبية في البطولة:</p>
              <input
                type="text"
                value={entryTitle}
                onChange={(e) => setEntryTitle(e.target.value)}
                placeholder="عنوان نصك المشارك..."
                className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
              />
              <textarea
                rows={2}
                value={entryExcerpt}
                onChange={(e) => setEntryExcerpt(e.target.value)}
                placeholder="اكتب بداية الفصل أو النص المشارك..."
                className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
              />
              <button
                type="button"
                onClick={() => {
                  if (!entryTitle.trim() || !entryExcerpt.trim()) {
                    onToast('أدخل عنوان المشاركة ونصها أولاً');
                    return;
                  }
                  updateState((p) => ({
                    ...p,
                    coins: p.coins + 80,
                    tournaments: p.tournaments.map((t, idx) =>
                      idx === 0
                        ? {
                            ...t,
                            entries: [
                              {
                                id: `ent-${Date.now()}`,
                                author: userName,
                                title: entryTitle.trim(),
                                excerpt: entryExcerpt.trim(),
                                votes: 1,
                                judgeScore: 95,
                              },
                              ...t.entries,
                            ],
                          }
                        : t
                    ),
                  }));
                  setEntryTitle('');
                  setEntryExcerpt('');
                  onToast('تم نشر مشاركتك في البطولة ومنحك +80 نجمة تشجيعية!');
                }}
                className="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-black text-xs cursor-pointer"
              >
                إرسال المشاركة للمنافسة
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (activeFeature === 'offline_sync') {
    const sampleBooks = novels.slice(0, 6);
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display font-black text-base sm:text-lg text-white flex items-center gap-2">
              {isOnline ? (
                <Wifi className="w-5 h-5 text-emerald-300" />
              ) : (
                <WifiOff className="w-5 h-5 text-amber-300" />
              )}
              مركز العمل دون إنترنت والمزامنة الذكية
            </h3>
            <p className="text-xs text-slate-300">
              احفظ رواياتك المفضلة للقراءة في الطائرة أو السفر مع مزامنة تلقائية فور عودة الشبكة
            </p>
          </div>
          <span
            className={`px-3 py-1 rounded-full text-xs font-black ${
              isOnline
                ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-200'
                : 'bg-amber-500/20 border border-amber-400/50 text-amber-200'
            }`}
          >
            {isOnline ? 'متصل بالسحابة الآن' : 'وضع عدم الاتصال نشط'}
          </span>
        </div>

        <SettingsCard
          title="العمل دون إنترنت"
          open={settingsOpen}
          onToggle={() => setSettingsOpen((v) => !v)}
        >
          <label className="flex items-center justify-between text-slate-200 cursor-pointer">
            <span>التنزيل السحابي عبر الواي فاي فقط</span>
            <input
              type="checkbox"
              checked={state.settings.offlineWifiOnly}
              onChange={(e) => updateSettings('offlineWifiOnly', e.target.checked)}
              className="accent-emerald-400"
            />
          </label>
          <div>
            <span className="text-slate-300">الحد الأقصى للذاكرة المحلية: {state.settings.offlineMaxCacheMb} MB</span>
            <input
              type="range"
              min={50}
              max={1000}
              step={50}
              value={state.settings.offlineMaxCacheMb}
              onChange={(e) => updateSettings('offlineMaxCacheMb', Number(e.target.value))}
              className="w-full accent-emerald-400"
            />
          </div>
        </SettingsCard>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {sampleBooks.map((n) => {
            const saved = state.cachedBookTitles.includes(n.title);
            return (
              <div
                key={n.id}
                className="rounded-xl border border-white/15 bg-slate-900/85 p-3 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-white truncate">{n.title}</p>
                  <p className="text-[10.5px] text-slate-400">{n.author}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    updateState((p) => ({
                      ...p,
                      cachedBookTitles: saved
                        ? p.cachedBookTitles.filter((t) => t !== n.title)
                        : [...p.cachedBookTitles, n.title],
                    }));
                    onToast(saved ? `أُزيلت «${n.title}» من الكاش` : `تم حفظ «${n.title}» للقراءة دون إنترنت!`);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-black shrink-0 cursor-pointer ${
                    saved
                      ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-200'
                      : 'bg-cyan-400 text-slate-950'
                  }`}
                >
                  {saved ? 'محفوظة أوفلاين ✓' : 'تثبيت أوفلاين'}
                </button>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => onToast('تمت مزامنة جميع الكتب والإعدادات والسجل مع جهازك بنجاح!')}
          className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
          <span>مزامنة فورية لجميع البيانات المحفوظة</span>
        </button>
      </div>
    );
  }

  if (activeFeature === 'cover_3d') {
    return (
      <div className="space-y-4">
        <div>
          <h3 className="font-display font-black text-base sm:text-lg text-white flex items-center gap-2">
            <Palette className="w-5 h-5 text-amber-300" />
            استوديو تصميم أغلفة الكتب ثلاثي الأبعاد (3D Book Cover Studio)
          </h3>
          <p className="text-xs text-slate-300">
            صمّم غلاف كتابك وشاهده مجسماً 3D يدور بالإضاءة الذهبية المعدنية ثم صدّره بصورة PNG
          </p>
        </div>

        <SettingsCard
          title="تصميم الغلاف 3D"
          open={settingsOpen}
          onToggle={() => setSettingsOpen((v) => !v)}
        >
          <div>
            <span className="text-slate-300">بريق المعدن الذهبي: {state.settings.coverFoilMetalness}%</span>
            <input
              type="range"
              min={0}
              max={100}
              value={state.settings.coverFoilMetalness}
              onChange={(e) => updateSettings('coverFoilMetalness', Number(e.target.value))}
              className="w-full accent-amber-400"
            />
          </div>
          <div>
            <span className="text-slate-300">سرعة دوران الكتاب: {state.settings.coverRotationSpeed}%</span>
            <input
              type="range"
              min={0}
              max={100}
              value={state.settings.coverRotationSpeed}
              onChange={(e) => updateSettings('coverRotationSpeed', Number(e.target.value))}
              className="w-full accent-cyan-400"
            />
          </div>
          <div>
            <span className="text-slate-300">قوة الإضاءة الاستوديو: {state.settings.coverSpotlightPower}%</span>
            <input
              type="range"
              min={20}
              max={100}
              value={state.settings.coverSpotlightPower}
              onChange={(e) => updateSettings('coverSpotlightPower', Number(e.target.value))}
              className="w-full accent-amber-400"
            />
          </div>
        </SettingsCard>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
          <div
            ref={coverMountRef}
            className="w-full h-[310px] rounded-2xl border border-amber-300/40 overflow-hidden bg-slate-950"
          />

          <div className="rounded-2xl border border-white/15 bg-slate-900/90 p-4 space-y-3">
            <input
              type="text"
              value={state.coverDraft.title}
              onChange={(e) =>
                updateState((p) => ({
                  ...p,
                  coverDraft: { ...p.coverDraft, title: e.target.value },
                }))
              }
              placeholder="عنوان الرواية أو الكتاب"
              className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              value={state.coverDraft.subtitle}
              onChange={(e) =>
                updateState((p) => ({
                  ...p,
                  coverDraft: { ...p.coverDraft, subtitle: e.target.value },
                }))
              }
              placeholder="العنوان الفرعي"
              className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              value={state.coverDraft.author}
              onChange={(e) =>
                updateState((p) => ({
                  ...p,
                  coverDraft: { ...p.coverDraft, author: e.target.value },
                }))
              }
              placeholder="اسم المؤلف"
              className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
            />
            <div className="flex items-center gap-4 text-xs text-slate-200">
              <label className="flex items-center gap-2">
                <span>لون الغلاف:</span>
                <input
                  type="color"
                  value={state.coverDraft.bgHex}
                  onChange={(e) =>
                    updateState((p) => ({
                      ...p,
                      coverDraft: { ...p.coverDraft, bgHex: e.target.value },
                    }))
                  }
                />
              </label>
              <label className="flex items-center gap-2">
                <span>الزخرفة والخط:</span>
                <input
                  type="color"
                  value={state.coverDraft.accentHex}
                  onChange={(e) =>
                    updateState((p) => ({
                      ...p,
                      coverDraft: { ...p.coverDraft, accentHex: e.target.value },
                    }))
                  }
                />
              </label>
            </div>
            <button
              type="button"
              onClick={() => {
                const canvas = coverRendererRef.current?.domElement;
                if (!canvas) return;
                const a = document.createElement('a');
                a.href = canvas.toDataURL('image/png');
                a.download = `assem-book-cover-3d-${Date.now()}.png`;
                a.click();
                onToast('تم تصدير لقطة الغلاف الثلاثي الأبعاد PNG!');
              }}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-300 to-cyan-300 text-slate-950 font-black text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>تصدير الغلاف ثلاثي الأبعاد PNG</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (activeFeature === 'year_review') {
    const totalWordsEst = novels.reduce(
      (s, n) => s + n.chapters.reduce((cs, ch) => cs + ch.content.join(' ').split(' ').length, 0),
      0
    );
      const myPostsCount = posts.filter((p) => p.author.trim() === userName.trim()).length;
    const exportYearCardPng = () => {
      const c = document.createElement('canvas');
      const scale = state.settings.reviewExportQuality === '2x' ? 2 : 1;
      c.width = 720 * scale;
      c.height = 960 * scale;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.scale(scale, scale);

      const g = ctx.createLinearGradient(0, 0, 720, 960);
      g.addColorStop(0, '#070b24');
      g.addColorStop(0.5, '#1e1b4b');
      g.addColorStop(1, '#0c4a6e');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 720, 960);

      drawRoundRect(ctx, 32, 32, 656, 896, 32);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 5;
      ctx.stroke();

      ctx.direction = 'rtl';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 34px Cairo, sans-serif';
      ctx.fillText('رحلتي السنوية في منصة عاصم ✨', 360, 120);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 42px Cairo, sans-serif';
      ctx.fillText(userName, 360, 195);

      ctx.fillStyle = '#67e8f9';
      ctx.font = 'bold 28px Cairo, sans-serif';
      ctx.fillText(`📚 الروايات المتاحة بمكتبتي: ${novels.length}`, 360, 310);
      ctx.fillText(`✍️ منشوراتي وتفاعلي: ${myPostsCount || posts.length}`, 360, 390);
      if (state.settings.reviewIncludeWords) {
        ctx.fillText(`📖 حصيلة الكلمات: ${totalWordsEst.toLocaleString('ar-EG')} كلمة`, 360, 470);
      }
      ctx.fillText(`🪙 رصيد نجوم عاصم: ${state.coins.toLocaleString('ar-EG')}`, 360, 550);
      if (state.settings.reviewIncludeTopGenre) {
        ctx.fillStyle = '#fde68a';
        ctx.fillText('النوع المفضل: الفانتازيا الملحمية والأدب العربي', 360, 650);
      }

      ctx.fillStyle = '#94a3b8';
      ctx.font = '22px Cairo, sans-serif';
      ctx.fillText('منصة عاصم — لعالم مزدهر واسع', 360, 860);

      const a = document.createElement('a');
      a.href = c.toDataURL('image/png');
      a.download = `assem-year-review-${Date.now()}.png`;
      a.click();
      onToast('تم تنزيل بطاقة «رحلتي السنوية» بجودة عالية!');
    };

    return (
      <div className="space-y-4">
        <div>
          <h3 className="font-display font-black text-base sm:text-lg text-white flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-cyan-300" />
            لوحة «رحلتي السنوية» وإحصائياتي البصرية
          </h3>
          <p className="text-xs text-slate-300">
            ملخص إنجازاتك الثقافية طوال العام في بطاقة أنيقة قابلة للتنزيل والنشر في الستوري والمجتمع
          </p>
        </div>

        <SettingsCard
          title="بطاقة الإحصائيات"
          open={settingsOpen}
          onToggle={() => setSettingsOpen((v) => !v)}
        >
          <label className="flex items-center justify-between text-slate-200 cursor-pointer">
            <span>تضمين إجمالي عدد الكلمات المقروءة</span>
            <input
              type="checkbox"
              checked={state.settings.reviewIncludeWords}
              onChange={(e) => updateSettings('reviewIncludeWords', e.target.checked)}
              className="accent-cyan-400"
            />
          </label>
          <label className="flex items-center justify-between text-slate-200 cursor-pointer">
            <span>إظهار التصنيف الأدبي المفضل</span>
            <input
              type="checkbox"
              checked={state.settings.reviewIncludeTopGenre}
              onChange={(e) => updateSettings('reviewIncludeTopGenre', e.target.checked)}
              className="accent-cyan-400"
            />
          </label>
        </SettingsCard>

        <div className="rounded-3xl border-2 border-amber-300/60 bg-gradient-to-br from-slate-900 via-indigo-950/90 to-cyan-950/80 p-6 text-center space-y-4">
          <p className="text-xs font-extrabold text-amber-300">بطاقة إنجاز القارئ والمبدع</p>
          <h4 className="font-display font-black text-2xl text-white">{userName}</h4>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-2xl bg-slate-950/80 border border-white/15 p-3">
              <p className="text-xl font-black text-cyan-300">{novels.length}</p>
              <p className="text-[11px] text-slate-300">رواية في رصيدك</p>
            </div>
            <div className="rounded-2xl bg-slate-950/80 border border-white/15 p-3">
              <p className="text-xl font-black text-amber-300">{state.coins}</p>
              <p className="text-[11px] text-slate-300">نجمة عاصم</p>
            </div>
            <div className="rounded-2xl bg-slate-950/80 border border-white/15 p-3">
              <p className="text-xl font-black text-emerald-300">{state.cachedBookTitles.length}</p>
              <p className="text-[11px] text-slate-300">كتب محفوظة أوفلاين</p>
            </div>
            <div className="rounded-2xl bg-slate-950/80 border border-white/15 p-3">
              <p className="text-xl font-black text-fuchsia-300">
                {totalWordsEst.toLocaleString('ar-EG')}
              </p>
              <p className="text-[11px] text-slate-300">كلمة متاحة للقراءة</p>
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={exportYearCardPng}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-300 to-cyan-300 text-slate-950 font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>تنزيل البطاقة كصورة PNG</span>
            </button>
            {onAddPost && (
              <button
                type="button"
                onClick={() => {
                  void onAddPost(
                    `✨ ملخص رحلتي السنوية في منصة عاصم:\n📚 ${novels.length} رواية • 🪙 ${state.coins} نجمة عاصم • 📖 ${totalWordsEst.toLocaleString('ar-EG')} كلمة!`
                  );
                  onToast('تم نشر بطاقة رحلتك السنوية في المجتمع!');
                }}
                className="px-4 py-2 rounded-xl border border-cyan-400/50 bg-cyan-500/20 text-cyan-100 font-bold text-xs cursor-pointer"
              >
                مشاركة إنجازي في المجتمع
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Feature 16: Security, Verification & Parental Safe Mode
  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-display font-black text-base sm:text-lg text-white flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-emerald-300" />
          مركز الأمان والتوثيق والرقابة الأبوية والخصوصية
        </h3>
        <p className="text-xs text-slate-300">
          إدارة شارة التوثيق الزرقاء/الذهبية، قفل الدردشات الحساسة برمز سري، ووضع القراءة الآمنة للناشئة
        </p>
      </div>

      <SettingsCard
        title="الأمان والرقابة الأبوية"
        open={settingsOpen}
        onToggle={() => setSettingsOpen((v) => !v)}
      >
        <label className="flex items-center justify-between text-slate-200 cursor-pointer">
          <span>منع رسائل الغرباء التلقائية</span>
          <input
            type="checkbox"
            checked={state.settings.restrictStrangerDms}
            onChange={(e) => updateSettings('restrictStrangerDms', e.target.checked)}
            className="accent-emerald-400"
          />
        </label>
        <div>
          <span className="text-slate-300">تنبيه وقت الشاشة اليومي: {state.settings.screenTimeLimitMin} دقيقة</span>
          <input
            type="range"
            min={30}
            max={300}
            step={30}
            value={state.settings.screenTimeLimitMin}
            onChange={(e) => updateSettings('screenTimeLimitMin', Number(e.target.value))}
            className="w-full accent-emerald-400"
          />
        </div>
      </SettingsCard>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* Verification Card */}
        <div className="rounded-2xl border border-cyan-400/35 bg-slate-900/90 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-extrabold text-sm text-white flex items-center gap-1.5">
              <BadgeCheck className="w-4 h-4 text-cyan-300" />
              <span>توثيق الحساب الرسمي</span>
            </h4>
            <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/20 text-[11px] font-bold text-cyan-200">
              {state.verificationStatus === 'verified'
                ? '✓ حساب موثّق'
                : state.verificationStatus === 'pending'
                ? 'قيد المراجعة'
                : 'غير موثّق'}
            </span>
          </div>
          <p className="text-xs text-slate-300">{state.verificationNotes}</p>
          <button
            type="button"
            onClick={() => {
              updateState((p) => ({
                ...p,
                verificationStatus: 'verified',
                verificationNotes: 'تم تفعيل شارة التوثيق الذهبية لحسابك بنجاح.',
              }));
              onToast('حسابك موثّق بنجاح بشارة منصة عاصم!');
            }}
            className="px-3.5 py-2 rounded-xl bg-cyan-400 text-slate-950 font-black text-xs cursor-pointer"
          >
            تحديث حالة التوثيق الآن
          </button>
        </div>

        {/* PIN Lock + Youth Safe Mode */}
        <div className="rounded-2xl border border-emerald-400/35 bg-slate-900/90 p-4 space-y-3">
          <label className="flex items-center justify-between text-xs font-extrabold text-white cursor-pointer">
            <span className="flex items-center gap-1.5">
              <Lock className="w-4 h-4 text-amber-300" />
              <span>قفل الدردشات الحساسة برمز PIN</span>
            </span>
            <input
              type="checkbox"
              checked={state.settings.chatPinEnabled}
              onChange={(e) => {
                updateSettings('chatPinEnabled', e.target.checked);
                onToast(e.target.checked ? 'تم تفعيل رمز القفل للدردشات' : 'تم إيقاف قفل الدردشات');
              }}
              className="accent-amber-400 w-4 h-4"
            />
          </label>

          {state.settings.chatPinEnabled && (
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={state.settings.chatPinCode}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, '').slice(0, 6);
                updateSettings('chatPinCode', digits);
              }}
              placeholder="الرمز السري (4-6 أرقام)"
              className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
            />
          )}

          <label className="flex items-center justify-between text-xs font-extrabold text-white cursor-pointer border-t border-white/10 pt-2.5">
            <span>تفعيل وضع الأمان العائلي والناشئة</span>
            <input
              type="checkbox"
              checked={state.settings.youthSafeMode}
              onChange={(e) => {
                updateSettings('youthSafeMode', e.target.checked);
                onToast(e.target.checked ? 'تم تشغيل فلترة الأمان العائلي' : 'تم إيقاف وضع الناشئة');
              }}
              className="accent-emerald-400 w-4 h-4"
            />
          </label>
        </div>
      </div>
    </div>
  );
};
