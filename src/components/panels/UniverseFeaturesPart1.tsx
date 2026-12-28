import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Coins,
  Crown,
  Flame,
  GitBranch,
  MapPin,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  InteractiveBranchStory,
  UniverseDetailedSettings,
  UniverseFeatureId,
  UniverseHubState,
} from '../../utils/universeHubStore';

export interface UniverseTabCommonProps {
  state: UniverseHubState;
  updateState: (updater: (prev: UniverseHubState) => UniverseHubState) => void;
  updateSettings: <K extends keyof UniverseDetailedSettings>(
    key: K,
    val: UniverseDetailedSettings[K]
  ) => void;
  userName: string;
  onToast: (msg: string) => void;
}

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

export const UniverseFeaturesPart1: React.FC<
  UniverseTabCommonProps & { activeFeature: UniverseFeatureId; onOpenLiveStream?: () => void }
> = ({ activeFeature, state, updateState, updateSettings, onToast, onOpenLiveStream }) => {
  const [settingsOpen, setSettingsOpen] = useState(false);

  // =========================================================================
  // 1. BRANCHING CYOA NOVELS
  // =========================================================================
  const [activeStoryId, setActiveStoryId] = useState(state.stories[0]?.id || 'story-phoenix-gate');
  const activeStory =
    state.stories.find((s) => s.id === activeStoryId) || state.stories[0];
  const [nodeHistory, setNodeHistory] = useState<string[]>([activeStory?.startNodeId || 'n1']);
  const currentNodeId = nodeHistory[nodeHistory.length - 1] || activeStory?.startNodeId || 'n1';
  const currentNode = activeStory?.nodes[currentNodeId];

  const [newStoryTitle, setNewStoryTitle] = useState('');
  const [newStoryIntro, setNewStoryIntro] = useState('');
  const [newChoiceA, setNewChoiceA] = useState('');
  const [newChoiceB, setNewChoiceB] = useState('');

  useEffect(() => {
    if (activeStory) setNodeHistory([activeStory.startNodeId]);
  }, [activeStoryId, activeStory?.startNodeId]);

  const handleChooseBranch = (choiceId: string, nextNodeId: string) => {
    updateState((prev) => ({
      ...prev,
      stories: prev.stories.map((st) => {
        if (st.id !== activeStory.id) return st;
        const n = st.nodes[currentNodeId];
        if (!n) return st;
        return {
          ...st,
          nodes: {
            ...st.nodes,
            [currentNodeId]: {
              ...n,
              choices: n.choices.map((c) =>
                c.id === choiceId ? { ...c, votes: c.votes + 1 } : c
              ),
            },
          },
        };
      }),
    }));
    setNodeHistory((prev) => [...prev, nextNodeId]);
  };

  const handleCreateBranchStory = () => {
    const t = newStoryTitle.trim();
    const intro = newStoryIntro.trim();
    if (!t || !intro) {
      onToast('أدخل عنوان القصة ونص المشهد الافتتاحي');
      return;
    }
    const created: InteractiveBranchStory = {
      id: `story-${Date.now()}`,
      title: t,
      author: 'تأليفك التفاعلي',
      startNodeId: 's1',
      nodes: {
        s1: {
          id: 's1',
          title: 'المشهد الافتتاحي',
          prose: intro,
          choices: [
            {
              id: 'ca',
              label: newChoiceA.trim() || 'المسار الجريء والمواجهة',
              nextNodeId: 'e1',
              votes: 1,
              consequenceNote: 'نهاية الشجاعة',
            },
            {
              id: 'cb',
              label: newChoiceB.trim() || 'مسار التحقيق والبحث الهادئ',
              nextNodeId: 'e2',
              votes: 1,
              consequenceNote: 'نهاية الحكمة',
            },
          ],
        },
        e1: {
          id: 'e1',
          title: 'النهاية الأولى: شجاعة البطل',
          prose: 'واجهت المصير بقلبٍ ثابت وحققت انتصاراً ملهماً في المشهد الختامي.',
          isEnding: true,
          endingBadge: 'نهاية 1/2',
          choices: [],
        },
        e2: {
          id: 'e2',
          title: 'النهاية الثانية: كشف الحقيقة',
          prose: 'بالحكمة والصبر اكتشفت السر المدفون دون خسائر.',
          isEnding: true,
          endingBadge: 'نهاية 2/2',
          choices: [],
        },
      },
    };
    updateState((prev) => ({ ...prev, stories: [created, ...prev.stories] }));
    setActiveStoryId(created.id);
    setNewStoryTitle('');
    setNewStoryIntro('');
    setNewChoiceA('');
    setNewChoiceB('');
    onToast('تم إنشاء الرواية التفاعلية الجديدة بنجاح!');
  };

  // =========================================================================
  // 2. AUDIO DRAMA & AMBIENT SOUND STUDIO
  // =========================================================================
  const [playingDrama, setPlayingDrama] = useState(false);
  const [activeLineIdx, setActiveLineIdx] = useState<number>(0);
  const [ambientOn, setAmbientOn] = useState(false);
  const [newSpeaker, setNewSpeaker] = useState('الراوي');
  const [newDramaText, setNewDramaText] = useState('');
  const [newDramaPitch, setNewDramaPitch] = useState(1.0);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainNodesRef = useRef<{ rain?: GainNode; fire?: GainNode; drone?: GainNode }>({});
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      try {
        window.speechSynthesis?.cancel();
      } catch {
        // ignore
      }
      try {
        void audioCtxRef.current?.close();
      } catch {
        // ignore
      }
    };
  }, []);

  useEffect(() => {
    if (activeFeature !== 'audio_drama') {
      try {
        window.speechSynthesis?.cancel();
      } catch {
        // ignore
      }
      setPlayingDrama(false);
    }
  }, [activeFeature]);

  useEffect(() => {
    const g = gainNodesRef.current;
    if (g.rain) g.rain.gain.value = (state.settings.dramaRainLevel / 100) * 0.16;
    if (g.fire) g.fire.gain.value = (state.settings.dramaFireLevel / 100) * 0.14;
    if (g.drone) g.drone.gain.value = (state.settings.dramaSuspenseLevel / 100) * 0.08;
  }, [
    state.settings.dramaRainLevel,
    state.settings.dramaFireLevel,
    state.settings.dramaSuspenseLevel,
  ]);

  const toggleAmbientMixer = () => {
    if (ambientOn) {
      try {
        void audioCtxRef.current?.close();
      } catch {}
      audioCtxRef.current = null;
      gainNodesRef.current = {};
      setAmbientOn(false);
      return;
    }
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      audioCtxRef.current = ctx;

      // White noise buffer for rain & fire
      const bufSize = ctx.sampleRate * 2;
      const noiseBuf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;

      const rainSrc = ctx.createBufferSource();
      rainSrc.buffer = noiseBuf;
      rainSrc.loop = true;
      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = 1100;
      const rainGain = ctx.createGain();
      rainGain.gain.value = (state.settings.dramaRainLevel / 100) * 0.16;
      rainSrc.connect(rainFilter).connect(rainGain).connect(ctx.destination);
      rainSrc.start();

      const fireSrc = ctx.createBufferSource();
      fireSrc.buffer = noiseBuf;
      fireSrc.loop = true;
      const fireFilter = ctx.createBiquadFilter();
      fireFilter.type = 'lowpass';
      fireFilter.frequency.value = 340;
      const fireGain = ctx.createGain();
      fireGain.gain.value = (state.settings.dramaFireLevel / 100) * 0.14;
      fireSrc.connect(fireFilter).connect(fireGain).connect(ctx.destination);
      fireSrc.start();

      const droneOsc = ctx.createOscillator();
      droneOsc.type = 'sine';
      droneOsc.frequency.value = 68;
      const droneGain = ctx.createGain();
      droneGain.gain.value = (state.settings.dramaSuspenseLevel / 100) * 0.08;
      droneOsc.connect(droneGain).connect(ctx.destination);
      droneOsc.start();

      gainNodesRef.current = { rain: rainGain, fire: fireGain, drone: droneGain };
      setAmbientOn(true);
      onToast('تم تشغيل مازج المؤثرات الصوتية السينمائي!');
    } catch {
      onToast('المتصفح لا يدعم تشغيل WebAudio الآن');
    }
  };

  const speakDramaAt = (idx: number) => {
    const line = state.dramaLines[idx];
    if (!line || !('speechSynthesis' in window)) {
      setPlayingDrama(false);
      return;
    }
    window.speechSynthesis.cancel();
    setActiveLineIdx(idx);
    const u = new SpeechSynthesisUtterance(line.text);
    u.lang = 'ar-SA';
    u.pitch = line.pitch;
    u.rate = Math.max(0.6, Math.min(1.6, line.rate * state.settings.dramaRate));
    u.onend = () => {
      if (!isMountedRef.current) return;
      if (state.settings.dramaAutoAdvance && idx + 1 < state.dramaLines.length) {
        speakDramaAt(idx + 1);
      } else {
        setPlayingDrama(false);
      }
    };
    u.onerror = () => {
      if (isMountedRef.current) setPlayingDrama(false);
    };
    setPlayingDrama(true);
    window.speechSynthesis.speak(u);
  };

  // =========================================================================
  // 3. WORLD BUILDING WIKI
  // =========================================================================
  const [wikiTab, setWikiTab] = useState<'chars' | 'locs' | 'timeline'>('chars');
  const [newCharName, setNewCharName] = useState('');
  const [newCharRole, setNewCharRole] = useState('');
  const [newCharBio, setNewCharBio] = useState('');

  // =========================================================================
  // 5. PK BATTLE ARENA
  // =========================================================================
  const [pkActive, setPkActive] = useState(false);
  const [pkSecondsLeft, setPkSecondsLeft] = useState<number>(state.settings.pkRoundSeconds);
  const pkLeftScoreRef = useRef(state.pkLeftScore);
  const pkRightScoreRef = useRef(state.pkRightScore);
  const onToastRef = useRef(onToast);
  const updateStateRef = useRef(updateState);
  pkLeftScoreRef.current = state.pkLeftScore;
  pkRightScoreRef.current = state.pkRightScore;
  onToastRef.current = onToast;
  updateStateRef.current = updateState;

  useEffect(() => {
    if (!pkActive) {
      setPkSecondsLeft(state.settings.pkRoundSeconds);
    }
  }, [state.settings.pkRoundSeconds, pkActive]);

  useEffect(() => {
    if (!pkActive) return;
    const timer = window.setInterval(() => {
      setPkSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [pkActive]);

  useEffect(() => {
    if (!pkActive) return;
    if (pkSecondsLeft === 0) {
      setPkActive(false);
      onToastRef.current(
        pkLeftScoreRef.current >= pkRightScoreRef.current
          ? 'انتهت جولة التحدي! مبروك الفوز الساحق!'
          : 'انتهت جولة التحدي — حظاً أوفر في الجولة القادمة!'
      );
      return;
    }
    if (pkSecondsLeft > 0 && pkSecondsLeft < state.settings.pkRoundSeconds && pkSecondsLeft % 5 === 0) {
      updateStateRef.current((p) => ({ ...p, pkRightScore: p.pkRightScore + 15 }));
    }
  }, [pkSecondsLeft, pkActive, state.settings.pkRoundSeconds]);

  const sendPkGift = (points: number, cost: number, giftLabel: string) => {
    if (state.coins < cost) {
      onToast('رصيد عملات عاصم غير كافٍ، اجمع عملات مجانية من المهام اليومية!');
      return;
    }
    const mult =
      state.settings.pkAutoDoublePointsLastMinute && pkSecondsLeft <= 60 ? 2 : 1;
    updateState((prev) => ({
      ...prev,
      coins: prev.coins - cost,
      pkLeftScore: prev.pkLeftScore + points * mult,
    }));
    onToast(`أرسلت ${giftLabel} (+${points * mult} نقطة${mult === 2 ? ' ⚡ مضاعفة!' : ''})`);
  };

  if (activeFeature === 'branching') {
    const totalVotes = (currentNode?.choices || []).reduce((s, c) => s + c.votes, 0) || 1;
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display font-black text-base sm:text-lg text-white flex items-center gap-2">
              <GitBranch className="w-5 h-5 text-cyan-300" />
              الروايات التفاعلية متعددة النهايات
            </h3>
            <p className="text-xs text-slate-300">
              أنت من يقرر مصير البطل في كل مفترق طرق وتقود القصة إلى نهايات مختلفة
            </p>
          </div>
          <select
            value={activeStory?.id}
            onChange={(e) => setActiveStoryId(e.target.value)}
            className="rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-xs text-white"
          >
            {state.stories.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>
        </div>

        <FeatureSettingsShell
          title="الروايات التفاعلية"
          open={settingsOpen}
          onToggle={() => setSettingsOpen((v) => !v)}
        >
          <label className="flex items-center justify-between text-slate-200 cursor-pointer">
            <span>حفظ المسار تلقائياً عند كل اختيار</span>
            <input
              type="checkbox"
              checked={state.settings.branchingAutoSave}
              onChange={(e) => updateSettings('branchingAutoSave', e.target.checked)}
              className="accent-cyan-400"
            />
          </label>
          <label className="flex items-center justify-between text-slate-200 cursor-pointer">
            <span>إظهار نسب تصويت القراء الحقيقية</span>
            <input
              type="checkbox"
              checked={state.settings.branchingShowPercentages}
              onChange={(e) => updateSettings('branchingShowPercentages', e.target.checked)}
              className="accent-cyan-400"
            />
          </label>
          <label className="flex items-center justify-between text-slate-200 cursor-pointer">
            <span>السماح بالتراجع للخيار السابق</span>
            <input
              type="checkbox"
              checked={state.settings.branchingAllowUndo}
              onChange={(e) => updateSettings('branchingAllowUndo', e.target.checked)}
              className="accent-cyan-400"
            />
          </label>
          <label className="flex items-center justify-between text-slate-200 cursor-pointer">
            <span>عرض تلميح المسار (الحكمة / الشجاعة)</span>
            <input
              type="checkbox"
              checked={state.settings.branchingShowTreeHint}
              onChange={(e) => updateSettings('branchingShowTreeHint', e.target.checked)}
              className="accent-cyan-400"
            />
          </label>
        </FeatureSettingsShell>

        {currentNode && (
          <div className="rounded-2xl border border-amber-300/35 bg-gradient-to-br from-slate-900/95 via-indigo-950/75 to-slate-950 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="px-2.5 py-1 rounded-lg bg-amber-400/20 border border-amber-300/40 text-xs font-extrabold text-amber-200">
                {currentNode.title}
              </span>
              <div className="flex items-center gap-2">
                {state.settings.branchingAllowUndo && nodeHistory.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setNodeHistory((h) => h.slice(0, -1))}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 text-xs text-slate-200 cursor-pointer"
                  >
                    تراجع خطوة
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setNodeHistory([activeStory.startNodeId])}
                  className="px-2.5 py-1 rounded-lg bg-cyan-500/20 border border-cyan-400/35 text-xs text-cyan-200 inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>بداية جديدة</span>
                </button>
              </div>
            </div>

            <p className="text-sm sm:text-base text-slate-100 leading-relaxed">
              {currentNode.prose}
            </p>

            {currentNode.isEnding ? (
              <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/15 p-3.5 flex items-center justify-between">
                <span className="text-xs font-extrabold text-emerald-200">
                  🏆 {currentNode.endingBadge || 'اكتملت هذا المسار بنجاح!'}
                </span>
                <button
                  type="button"
                  onClick={() => setNodeHistory([activeStory.startNodeId])}
                  className="px-3 py-1.5 rounded-lg bg-emerald-400 text-slate-950 text-xs font-black cursor-pointer"
                >
                  جرب مساراً آخر
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-xs font-bold text-cyan-200">اختر قرارك للمشهد التالي:</p>
                {currentNode.choices.map((ch) => {
                  const pct = Math.round((ch.votes / totalVotes) * 100);
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => handleChooseBranch(ch.id, ch.nextNodeId)}
                      className="w-full text-right p-3.5 rounded-xl border border-cyan-400/35 bg-slate-950/85 hover:bg-cyan-500/20 transition-all cursor-pointer space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs sm:text-sm font-extrabold text-white">
                          ← {ch.label}
                        </span>
                        {state.settings.branchingShowPercentages && (
                          <span className="text-[11px] font-bold text-amber-200">{pct}% من القراء</span>
                        )}
                      </div>
                      {state.settings.branchingShowTreeHint && (
                        <p className="text-[11px] text-slate-400">{ch.consequenceNote}</p>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Quick Author Builder */}
        <div className="rounded-2xl border border-white/10 bg-slate-900/75 p-4 space-y-2.5">
          <h4 className="text-xs font-extrabold text-amber-200 flex items-center gap-1.5">
            <Plus className="w-4 h-4" />
            <span>أنشئ روايتك التفاعلية الخاصة بنهايتين</span>
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={newStoryTitle}
              onChange={(e) => setNewStoryTitle(e.target.value)}
              placeholder="عنوان الرواية التفاعلية..."
              className="rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              value={newChoiceA}
              onChange={(e) => setNewChoiceA(e.target.value)}
              placeholder="الخيار الأول (مثلاً: فتح الباب السري)"
              className="rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              value={newStoryIntro}
              onChange={(e) => setNewStoryIntro(e.target.value)}
              placeholder="نص المشهد الافتتاحي..."
              className="rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white sm:col-span-2"
            />
            <input
              type="text"
              value={newChoiceB}
              onChange={(e) => setNewChoiceB(e.target.value)}
              placeholder="الخيار الثاني (مثلاً: الهروب عبر النافذة)"
              className="rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
            />
            <button
              type="button"
              onClick={handleCreateBranchStory}
              className="rounded-xl bg-gradient-to-r from-cyan-400 to-sky-400 text-slate-950 font-black text-xs py-2 cursor-pointer"
            >
              نشر القصة التفاعلية فوراً
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (activeFeature === 'audio_drama') {
    return (
      <div className="space-y-4">
        <div>
          <h3 className="font-display font-black text-base sm:text-lg text-white flex items-center gap-2">
            <Volume2 className="w-5 h-5 text-fuchsia-300" />
            استوديو المشاهد الصوتية التمثيلية والدراما الحية
          </h3>
          <p className="text-xs text-slate-300">
            تمثيل حواري متعدد الأصوات مع مازج أصوات بيئية (مطر، نار، توتر درامي) بالـ WebAudio
          </p>
        </div>

        <FeatureSettingsShell
          title="الدراما الصوتية والمؤثرات"
          open={settingsOpen}
          onToggle={() => setSettingsOpen((v) => !v)}
        >
          <div>
            <span className="text-slate-300">سرعة الأداء: {state.settings.dramaRate.toFixed(1)}x</span>
            <input
              type="range"
              min={0.7}
              max={1.5}
              step={0.1}
              value={state.settings.dramaRate}
              onChange={(e) => updateSettings('dramaRate', Number(e.target.value))}
              className="w-full accent-fuchsia-400"
            />
          </div>
          <div>
            <span className="text-slate-300">شدة المطر: {state.settings.dramaRainLevel}%</span>
            <input
              type="range"
              min={0}
              max={100}
              value={state.settings.dramaRainLevel}
              onChange={(e) => updateSettings('dramaRainLevel', Number(e.target.value))}
              className="w-full accent-cyan-400"
            />
          </div>
          <div>
            <span className="text-slate-300">طقطقة النار: {state.settings.dramaFireLevel}%</span>
            <input
              type="range"
              min={0}
              max={100}
              value={state.settings.dramaFireLevel}
              onChange={(e) => updateSettings('dramaFireLevel', Number(e.target.value))}
              className="w-full accent-amber-400"
            />
          </div>
          <div>
            <span className="text-slate-300">عمق التشويق والغموض: {state.settings.dramaSuspenseLevel}%</span>
            <input
              type="range"
              min={0}
              max={100}
              value={state.settings.dramaSuspenseLevel}
              onChange={(e) => updateSettings('dramaSuspenseLevel', Number(e.target.value))}
              className="w-full accent-purple-400"
            />
          </div>
          <label className="flex items-center justify-between text-slate-200 cursor-pointer">
            <span>انتقال تلقائي بين الممثلين</span>
            <input
              type="checkbox"
              checked={state.settings.dramaAutoAdvance}
              onChange={(e) => updateSettings('dramaAutoAdvance', e.target.checked)}
              className="accent-cyan-400"
            />
          </label>
        </FeatureSettingsShell>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              if (playingDrama) {
                window.speechSynthesis?.cancel();
                setPlayingDrama(false);
              } else {
                speakDramaAt(0);
              }
            }}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-fuchsia-400 to-cyan-400 text-slate-950 font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            {playingDrama ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            <span>{playingDrama ? 'إيقاف المشهد' : 'تشغيل المسرحية الصوتية كاملة'}</span>
          </button>

          <button
            type="button"
            onClick={toggleAmbientMixer}
            className={`px-4 py-2 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer ${
              ambientOn
                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                : 'bg-slate-900 border-white/15 text-slate-200'
            }`}
          >
            {ambientOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            <span>{ambientOn ? 'إيقاف الأجواء الصوتية' : 'تشغيل جو المطر والنار والغموض'}</span>
          </button>
        </div>

        <div className="space-y-2">
          {state.dramaLines.map((line, i) => (
            <div
              key={line.id}
              className={`rounded-xl border p-3 flex items-start justify-between gap-3 ${
                playingDrama && activeLineIdx === i
                  ? 'border-amber-300 bg-amber-500/15'
                  : 'border-white/10 bg-slate-900/80'
              }`}
            >
              <div>
                <span className="text-[11px] font-extrabold text-cyan-300">{line.speaker}</span>
                <p className="text-xs sm:text-sm text-white mt-0.5">{line.text}</p>
              </div>
              <button
                type="button"
                onClick={() => speakDramaAt(i)}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-cyan-500/25 text-xs text-cyan-200 cursor-pointer shrink-0"
              >
                نطق
              </button>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3 grid grid-cols-1 sm:grid-cols-4 gap-2">
          <input
            type="text"
            value={newSpeaker}
            onChange={(e) => setNewSpeaker(e.target.value)}
            placeholder="اسم الشخصية"
            className="rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
          />
          <input
            type="text"
            value={newDramaText}
            onChange={(e) => setNewDramaText(e.target.value)}
            placeholder="اكتب الحوار التمثيلي..."
            className="rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1.5 text-xs text-white sm:col-span-2"
          />
          <div className="flex items-center gap-2">
            <select
              value={String(newDramaPitch)}
              onChange={(e) => setNewDramaPitch(Number(e.target.value))}
              className="rounded-lg border border-white/15 bg-slate-950 px-2 py-1.5 text-xs text-white"
            >
              <option value="0.8">صوت عميق</option>
              <option value="1">صوت متزن</option>
              <option value="1.25">صوت حاد</option>
            </select>
            <button
              type="button"
              onClick={() => {
                if (!newDramaText.trim()) return;
                updateState((p) => ({
                  ...p,
                  dramaLines: [
                    ...p.dramaLines,
                    {
                      id: `dl-${Date.now()}`,
                      speaker: newSpeaker.trim() || 'شخصية',
                      genderBias: 'narrator',
                      pitch: newDramaPitch,
                      rate: 1.0,
                      text: newDramaText.trim(),
                    },
                  ],
                }));
                setNewDramaText('');
                onToast('تمت إضافة سطر حواري جديد');
              }}
              className="px-3 py-1.5 rounded-lg bg-cyan-400 text-slate-950 text-xs font-black cursor-pointer"
            >
              إضافة
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (activeFeature === 'world_wiki') {
    const timelineList =
      state.settings.wikiTimelineOrder === 'desc'
        ? [...state.timeline].reverse()
        : state.timeline;
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display font-black text-base sm:text-lg text-white flex items-center gap-2">
              <MapPin className="w-5 h-5 text-emerald-300" />
              موسوعة وخريطة عوالم الروايات والشخصيات
            </h3>
            <p className="text-xs text-slate-300">
              ملفات الشخصيات وعلاقاتها، المدن والخط الزمني التفاعلي لبناء عالم روايتك
            </p>
          </div>
          <div className="flex gap-1.5">
            {(
              [
                ['chars', 'الشخصيات والعلاقات'],
                ['locs', 'المواقع والخريطة'],
                ['timeline', 'الخط الزمني'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setWikiTab(k)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                  wikiTab === k
                    ? 'bg-emerald-400 text-slate-950'
                    : 'bg-slate-900 border border-white/15 text-slate-200'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <FeatureSettingsShell
          title="بناء العالم"
          open={settingsOpen}
          onToggle={() => setSettingsOpen((v) => !v)}
        >
          <label className="flex items-center justify-between text-slate-200 cursor-pointer">
            <span>درع إخفاء الحرق (Spoiler Shield)</span>
            <input
              type="checkbox"
              checked={state.settings.wikiSpoilerShield}
              onChange={(e) => updateSettings('wikiSpoilerShield', e.target.checked)}
              className="accent-emerald-400"
            />
          </label>
          <label className="flex items-center justify-between text-slate-200 cursor-pointer">
            <span>عرض مؤشر خطورة الأقاليم</span>
            <input
              type="checkbox"
              checked={state.settings.wikiShowDangerMeters}
              onChange={(e) => updateSettings('wikiShowDangerMeters', e.target.checked)}
              className="accent-emerald-400"
            />
          </label>
          <div>
            <span className="text-slate-300">ترتيب الخط الزمني: </span>
            <select
              value={state.settings.wikiTimelineOrder}
              onChange={(e) =>
                updateSettings('wikiTimelineOrder', e.target.value as 'asc' | 'desc')
              }
              className="rounded-lg border border-white/15 bg-slate-950 px-2 py-1 text-white"
            >
              <option value="asc">من الأقدم للأحدث</option>
              <option value="desc">من الأحدث للأقدم</option>
            </select>
          </div>
        </FeatureSettingsShell>

        {wikiTab === 'chars' && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {state.characters.map((ch) => (
                <div
                  key={ch.id}
                  className="rounded-2xl border border-emerald-400/30 bg-slate-900/90 p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <h4 className="font-extrabold text-sm text-white">{ch.name}</h4>
                    <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-[10px] text-emerald-200">
                      {ch.faction}
                    </span>
                  </div>
                  <p className="text-[11px] font-bold text-amber-200">{ch.role}</p>
                  <p className="text-xs text-slate-300">
                    {state.settings.wikiSpoilerShield
                      ? 'تم تفعيل درع الحرق — أوقف الدرع من الإعدادات لقراءة السيرة الكاملة.'
                      : ch.biography}
                  </p>
                  <p className="text-[11px] text-cyan-200 border-t border-white/10 pt-1.5">
                    🔗 {ch.relationSummary}
                  </p>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-white/10 bg-slate-900/75 p-3 grid grid-cols-1 sm:grid-cols-4 gap-2">
              <input
                type="text"
                value={newCharName}
                onChange={(e) => setNewCharName(e.target.value)}
                placeholder="اسم الشخصية الجديدة"
                className="rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
              />
              <input
                type="text"
                value={newCharRole}
                onChange={(e) => setNewCharRole(e.target.value)}
                placeholder="الدور أو القوة"
                className="rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
              />
              <input
                type="text"
                value={newCharBio}
                onChange={(e) => setNewCharBio(e.target.value)}
                placeholder="نبذة عن الشخصية وعلاقتها"
                className="rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newCharName.trim()) return;
                  updateState((p) => ({
                    ...p,
                    characters: [
                      ...p.characters,
                      {
                        id: `ch-${Date.now()}`,
                        name: newCharName.trim(),
                        role: newCharRole.trim() || 'بطل جديد',
                        powerOrSkill: newCharRole.trim() || 'مهارة خاصة',
                        faction: 'إبداعك الخاص',
                        relationSummary: 'مضاف لخريطة العالم',
                        biography: newCharBio.trim() || 'شخصية مضافة حديثاً للموسوعة.',
                      },
                    ],
                  }));
                  setNewCharName('');
                  setNewCharRole('');
                  setNewCharBio('');
                  onToast('تمت إضافة الشخصية إلى موسوعة العالم!');
                }}
                className="rounded-lg bg-emerald-400 text-slate-950 font-black text-xs py-1.5 cursor-pointer"
              >
                + إضافة شخصية
              </button>
            </div>
          </div>
        )}

        {wikiTab === 'locs' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {state.locations.map((loc) => (
              <div
                key={loc.id}
                className="rounded-2xl border border-cyan-400/30 bg-slate-900/90 p-4 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <h4 className="font-extrabold text-sm text-white">{loc.name}</h4>
                  <span className="text-[11px] text-cyan-200">{loc.region}</span>
                </div>
                <p className="text-xs text-slate-300">{loc.description}</p>
                {state.settings.wikiShowDangerMeters && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-amber-200">
                      <span>مؤشر الخطورة والمغامرة</span>
                      <span>{loc.dangerLevel}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-emerald-400 via-amber-400 to-rose-500"
                        style={{ width: `${loc.dangerLevel}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {wikiTab === 'timeline' && (
          <div className="space-y-2">
            {timelineList.map((ev) => (
              <div
                key={ev.id}
                className="rounded-xl border border-amber-300/30 bg-slate-900/85 p-3.5 flex items-start gap-3"
              >
                <span className="px-2.5 py-1 rounded-lg bg-amber-400/20 text-[11px] font-extrabold text-amber-200 shrink-0">
                  {ev.era}
                </span>
                <div>
                  <h4 className="font-bold text-sm text-white">{ev.title}</h4>
                  <p className="text-xs text-slate-300 mt-0.5">{ev.summary}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (activeFeature === 'coins_vip') {
    const storeItems = [
      { id: 'vip-gold', name: 'عضوية VIP الذهبية', cost: 600, desc: 'فتح الفصول المبكرة + شارة ذهبية فاخرة' },
      { id: 'vip-diamond', name: 'عضوية VIP الماسية', cost: 1400, desc: 'تأثيرات نادرة + هدايا مجانية يومية بالبث' },
      { id: 'frame-phoenix', name: 'إطار العنقاء المشتعل للبروفايل', cost: 350, desc: 'إطار ثلاثي الأبعاد حول صورتك' },
      { id: 'gift-crown', name: 'باقة تاج الملك للبثوث المباشرة', cost: 250, desc: 'تعزز نقاط تحدي PK بمقدار 300 نقطة' },
    ];
    const dailyTasks = [
      { id: 'dt-read', label: 'اقرأ فصلاً واحداً أو افتح مكتبة عاصم', reward: 120 },
      { id: 'dt-share', label: 'اكتب منشوراً أو اقتباساً للمجتمع', reward: 150 },
      { id: 'dt-streak', label: 'مكافأة الحضور اليومي المتواصل', reward: 200 },
    ];
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display font-black text-base sm:text-lg text-white flex items-center gap-2">
              <Coins className="w-5 h-5 text-amber-300" />
              متجر عاصم الرقمي وعملات النجوم والـ VIP
            </h3>
            <p className="text-xs text-slate-300">
              اكسب العملات من القراءة والتفاعل وافتح عضويات VIP وإطارات وهدايا البثوث
            </p>
          </div>
          <div className="px-4 py-2 rounded-2xl border border-amber-300/60 bg-amber-500/20 flex items-center gap-2">
            <Coins className="w-4 h-4 text-amber-300" />
            <span className="font-black text-sm text-amber-100">
              {state.coins.toLocaleString('ar-EG')} نجمة عاصم
            </span>
            <span className="px-2 py-0.5 rounded bg-slate-950 text-[10px] text-cyan-200 font-bold">
              {state.vipTier === 'diamond' ? 'VIP ماسي' : state.vipTier === 'gold' ? 'VIP ذهبي' : 'مجاني'}
            </span>
          </div>
        </div>

        <FeatureSettingsShell
          title="المحفظة والـ VIP"
          open={settingsOpen}
          onToggle={() => setSettingsOpen((v) => !v)}
        >
          <label className="flex items-center justify-between text-slate-200 cursor-pointer">
            <span>إشعارات المهام اليومية المجانية</span>
            <input
              type="checkbox"
              checked={state.settings.coinsDailyNotify}
              onChange={(e) => updateSettings('coinsDailyNotify', e.target.checked)}
              className="accent-amber-400"
            />
          </label>
          <label className="flex items-center justify-between text-slate-200 cursor-pointer">
            <span>إظهار تاج الـ VIP بجانب اسمك</span>
            <input
              type="checkbox"
              checked={state.settings.coinsShowVipCrown}
              onChange={(e) => updateSettings('coinsShowVipCrown', e.target.checked)}
              className="accent-amber-400"
            />
          </label>
        </FeatureSettingsShell>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {dailyTasks.map((t) => {
            const done = state.claimedDailyIds.includes(t.id);
            return (
              <div key={t.id} className="rounded-xl border border-white/15 bg-slate-900/85 p-3 space-y-2">
                <p className="text-xs font-bold text-white">{t.label}</p>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-amber-300">+{t.reward} نجمة</span>
                  <button
                    type="button"
                    disabled={done}
                    onClick={() => {
                      updateState((p) => ({
                        ...p,
                        coins: p.coins + t.reward,
                        claimedDailyIds: [...p.claimedDailyIds, t.id],
                      }));
                      onToast(`حصلت على +${t.reward} نجمة عاصم!`);
                    }}
                    className={`px-3 py-1 rounded-lg text-xs font-black cursor-pointer ${
                      done
                        ? 'bg-emerald-500/20 text-emerald-200 cursor-default'
                        : 'bg-amber-400 text-slate-950'
                    }`}
                  >
                    {done ? 'تم الاستلام ✓' : 'استلام المكافأة'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {storeItems.map((item) => {
            const owned = state.ownedStoreIds.includes(item.id);
            return (
              <div
                key={item.id}
                className="rounded-2xl border border-amber-300/30 bg-slate-900/90 p-4 flex items-center justify-between gap-3"
              >
                <div>
                  <h4 className="font-extrabold text-sm text-white flex items-center gap-1.5">
                    <Crown className="w-4 h-4 text-amber-300" />
                    <span>{item.name}</span>
                  </h4>
                  <p className="text-xs text-slate-300 mt-1">{item.desc}</p>
                </div>
                <button
                  type="button"
                  disabled={owned}
                  onClick={() => {
                    if (state.coins < item.cost) {
                      onToast('الرصيد غير كافٍ، استلم مكافآت المهام اليومية أعلاه!');
                      return;
                    }
                    updateState((p) => ({
                      ...p,
                      coins: p.coins - item.cost,
                      ownedStoreIds: [...p.ownedStoreIds, item.id],
                      vipTier:
                        item.id === 'vip-diamond'
                          ? 'diamond'
                          : item.id === 'vip-gold' && p.vipTier !== 'diamond'
                          ? 'gold'
                          : p.vipTier,
                    }));
                    onToast(`تم تفعيل ${item.name} بنجاح!`);
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black shrink-0 cursor-pointer ${
                    owned
                      ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-200'
                      : 'bg-gradient-to-r from-amber-300 to-yellow-400 text-slate-950'
                  }`}
                >
                  {owned ? 'مُقتنى ✓' : `${item.cost} نجمة`}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // Feature 5: PK Battles
  const totalPk = Math.max(1, state.pkLeftScore + state.pkRightScore);
  const leftPct = Math.round((state.pkLeftScore / totalPk) * 100);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display font-black text-base sm:text-lg text-white flex items-center gap-2">
            <Swords className="w-5 h-5 text-rose-400" />
            تحديات البث الثنائية والرباعية (PK Arena)
          </h3>
          <p className="text-xs text-slate-300">
            منافسة مباشرة بالهدايا وتصويت الجمهور مع وقت تنازلي ومضاعفة نقاط الدقيقة الأخيرة
          </p>
        </div>
        {onOpenLiveStream && (
          <button
            type="button"
            onClick={onOpenLiveStream}
            className="px-3.5 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-extrabold text-xs cursor-pointer"
          >
            فتح استوديو البث المباشر الفعلي
          </button>
        )}
      </div>

      <FeatureSettingsShell
        title="تحديات PK"
        open={settingsOpen}
        onToggle={() => setSettingsOpen((v) => !v)}
      >
        <div>
          <span className="text-slate-300">مدة الجولة: </span>
          <select
            value={state.settings.pkRoundSeconds}
            onChange={(e) => updateSettings('pkRoundSeconds', Number(e.target.value) as 180 | 300 | 420)}
            className="rounded-lg border border-white/15 bg-slate-950 px-2 py-1 text-white"
          >
            <option value={180}>3 دقائق (180 ث)</option>
            <option value={300}>5 دقائق (300 ث)</option>
            <option value={420}>7 دقائق (420 ث)</option>
          </select>
        </div>
        <label className="flex items-center justify-between text-slate-200 cursor-pointer">
          <span>مضاعفة النقاط ×2 في آخر 60 ثانية</span>
          <input
            type="checkbox"
            checked={state.settings.pkAutoDoublePointsLastMinute}
            onChange={(e) => updateSettings('pkAutoDoublePointsLastMinute', e.target.checked)}
            className="accent-rose-400"
          />
        </label>
        <label className="flex items-center justify-between text-slate-200 cursor-pointer">
          <span>السماح بتصويت الجمهور المجاني</span>
          <input
            type="checkbox"
            checked={state.settings.pkSpectatorVoting}
            onChange={(e) => updateSettings('pkSpectatorVoting', e.target.checked)}
            className="accent-rose-400"
          />
        </label>
      </FeatureSettingsShell>

      <div className="rounded-2xl border border-rose-400/40 bg-gradient-to-br from-rose-950/60 via-slate-900 to-cyan-950/60 p-4 space-y-4">
        <div className="flex items-center justify-between">
          <div className="text-center">
            <p className="text-xs font-extrabold text-cyan-200">فريقك المباشر</p>
            <p className="text-2xl font-black text-white">{state.pkLeftScore}</p>
          </div>

          <div className="text-center space-y-1">
            <span className="px-3 py-1 rounded-full bg-rose-500/25 border border-rose-400/50 text-xs font-black text-rose-100">
              VS • {Math.floor(pkSecondsLeft / 60)}:{String(pkSecondsLeft % 60).padStart(2, '0')}
            </span>
            {state.settings.pkAutoDoublePointsLastMinute && pkSecondsLeft <= 60 && pkActive && (
              <p className="text-[10px] font-black text-amber-300 animate-pulse">⚡ ×2 مضاعفة النقاط!</p>
            )}
          </div>

          <div className="text-center">
            <p className="text-xs font-extrabold text-rose-200">{state.pkOpponentName}</p>
            <p className="text-2xl font-black text-white">{state.pkRightScore}</p>
          </div>
        </div>

        <div className="h-4 rounded-full bg-rose-500/60 overflow-hidden border border-white/15 flex">
          <div
            className="h-full bg-gradient-to-r from-cyan-400 to-sky-400 transition-all duration-300"
            style={{ width: `${leftPct}%` }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (!pkActive && pkSecondsLeft === 0) {
                setPkSecondsLeft(state.settings.pkRoundSeconds);
              }
              setPkActive((a) => !a);
            }}
            className="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-black text-xs cursor-pointer"
          >
            {pkActive
              ? 'إيقاف الجولة مؤقتاً'
              : pkSecondsLeft > 0 && pkSecondsLeft < state.settings.pkRoundSeconds
              ? 'استئناف الجولة'
              : 'بدء تحدي PK الآن'}
          </button>
          <button
            type="button"
            onClick={() => {
              setPkActive(false);
              setPkSecondsLeft(state.settings.pkRoundSeconds);
              updateState((p) => ({ ...p, pkLeftScore: 0, pkRightScore: 0 }));
              onToast('تمت إعادة ضبط الجولة والنقاط');
            }}
            className="px-3 py-2 rounded-xl bg-slate-800 border border-white/15 text-xs font-bold text-slate-200 cursor-pointer"
          >
            إعادة الجولة
          </button>
          <button
            type="button"
            onClick={() => sendPkGift(50, 10, '🔥 شعلة تشجيع')}
            className="px-3 py-2 rounded-xl bg-slate-900 border border-cyan-400/40 text-xs font-bold text-cyan-200 cursor-pointer"
          >
            <Flame className="w-3.5 h-3.5 inline ml-1 text-amber-300" />
            شعلة (+50 نقطة / 10 نجوم)
          </button>
          <button
            type="button"
            onClick={() => sendPkGift(250, 45, '🏆 كأس الملحمة')}
            className="px-3 py-2 rounded-xl bg-slate-900 border border-amber-300/45 text-xs font-bold text-amber-200 cursor-pointer"
          >
            <Trophy className="w-3.5 h-3.5 inline ml-1 text-amber-300" />
            كأس (+250 نقطة / 45 نجمة)
          </button>
          {state.settings.pkSpectatorVoting && (
            <button
              type="button"
              onClick={() => {
                updateState((p) => ({ ...p, pkLeftScore: p.pkLeftScore + 10 }));
                onToast('تم احتساب تصويتك المجاني (+10 نقاط)!');
              }}
              className="px-3 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-xs font-bold text-emerald-200 cursor-pointer"
            >
              <Users className="w-3.5 h-3.5 inline ml-1" />
              تصويت مجاني (+10)
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
