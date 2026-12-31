import React, { useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Headphones,
  Link2,
  Phone,
  Plus,
  Radio,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Video,
  Volume2,
  Zap,
} from 'lucide-react';
import type { AppSettings } from '../../types';
import {
  AUDIO_VOICE_EFFECT_META,
  clearCallHistory,
  generateCallInviteLink,
  loadCallHistory,
  loadScheduledCalls,
  loadVideoPlaylists,
  saveScheduledCalls,
  type AudioVoiceEffectId,
  type CallLogEntry,
  type ScheduledCallItem,
} from '../../utils/superSuiteStore';

interface SectionProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onToast: (msg: string) => void;
}

const SwitchRow: React.FC<{
  title: string;
  desc: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}> = ({ title, desc, checked, onChange }) => (
  <label className="flex items-start justify-between gap-3 rounded-xl bg-slate-900/75 border border-white/10 px-3.5 py-2.5 cursor-pointer hover:border-cyan-400/35 transition-colors">
    <div className="min-w-0">
      <p className="text-xs font-extrabold text-white">{title}</p>
      <p className="text-[11px] text-slate-300/85 mt-0.5 leading-relaxed">{desc}</p>
    </div>
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      className="mt-0.5 w-4 h-4 accent-cyan-400 shrink-0 cursor-pointer"
    />
  </label>
);

export const ChatsPlusSettingsCard: React.FC<SectionProps> = ({
  settings,
  onUpdateSettings,
  onToast,
}) => (
  <div className="rounded-2xl bg-slate-950/80 border border-amber-400/35 p-4 space-y-3">
    <div className="flex items-center justify-between border-b border-white/10 pb-2">
      <h4 className="font-display font-extrabold text-sm text-amber-200 flex items-center gap-1.5">
        <Shield className="w-4 h-4" />
        <span>إعدادات المحادثات الاحترافية (المجلدات والقفل والمهام)</span>
      </h4>
      <span className="text-[11px] font-bold text-cyan-300">10 خيارات</span>
    </div>

    <div className="grid sm:grid-cols-2 gap-3">
      <label className="space-y-1 block">
        <span className="text-xs text-sky-200 font-bold">رمز قفل مجلد المحادثات المقفلة</span>
        <input
          type="password"
          inputMode="numeric"
          maxLength={8}
          value={settings.chatLockedFoldersPin ?? '1234'}
          onChange={(e) => onUpdateSettings({ chatLockedFoldersPin: e.target.value.replace(/\D/g, '').slice(0, 8) || '1234' })}
          className="w-full bg-slate-900 border border-white/15 rounded-xl px-3 py-2 text-xs text-white tracking-widest outline-none focus:border-amber-400"
        />
      </label>

      <label className="space-y-1 block">
        <span className="text-xs text-sky-200 font-bold">المجلد الافتراضي عند فتح المحادثات</span>
        <select
          value={settings.chatDefaultFolder ?? 'all'}
          onChange={(e) =>
            onUpdateSettings({
              chatDefaultFolder: e.target.value as AppSettings['chatDefaultFolder'],
            })
          }
          className="w-full bg-slate-900 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
        >
          <option value="all">الكل</option>
          <option value="friends">الأصدقاء</option>
          <option value="family">العائلة</option>
          <option value="readers">القرّاء</option>
          <option value="work">العمل</option>
        </select>
      </label>
    </div>

    <div className="grid sm:grid-cols-2 gap-2">
      <SwitchRow
        title="الردود السريعة بالاختصار (/)"
        desc="إدراج ردود محفوظة عند كتابة / داخل صندوق الرسائل"
        checked={settings.chatQuickTemplatesEnabled !== false}
        onChange={(v) => onUpdateSettings({ chatQuickTemplatesEnabled: v })}
      />
      <SwitchRow
        title="تنسيق النص الغني (Markdown)"
        desc="دعم *عريض* و _مائل_ و `كود` داخل الرسائل"
        checked={settings.chatMarkdownEnabled !== false}
        onChange={(v) => onUpdateSettings({ chatMarkdownEnabled: v })}
      />
      <SwitchRow
        title="حفظ المسودة تلقائياً لكل محادثة"
        desc="العودة للنص غير المرسل عند الرجوع إلى المحادثة"
        checked={settings.chatAutoSaveDrafts !== false}
        onChange={(v) => onUpdateSettings({ chatAutoSaveDrafts: v })}
      />
      <SwitchRow
        title="الردود المتسلسلة المنظمة (Threads)"
        desc="فتح سلسلة نقاش فرعية أسفل أي رسالة دون تشتيت المحادثة"
        checked={settings.chatThreadsEnabled !== false}
        onChange={(v) => onUpdateSettings({ chatThreadsEnabled: v })}
      />
      <SwitchRow
        title="تحويل الرسائل إلى مهام وتذكيرات"
        desc="إظهار زر حفظ أي رسالة في قائمة مهامك"
        checked={settings.chatTaskRemindersEnabled !== false}
        onChange={(v) => onUpdateSettings({ chatTaskRemindersEnabled: v })}
      />
      <SwitchRow
        title="مشاركة الموقع الجغرافي الحي"
        desc="السماح بإرسال رابط موقعك الحالي داخل الدردشة"
        checked={settings.chatLiveLocationEnabled !== false}
        onChange={(v) => onUpdateSettings({ chatLiveLocationEnabled: v })}
      />
      <SwitchRow
        title="منع إعادة توجيه رسائلي افتراضياً"
        desc="تعزيز الخصوصية بمنع إعادة إرسال المحتوى لآخرين"
        checked={settings.chatPreventForwardingDefault === true}
        onChange={(v) => {
          onUpdateSettings({ chatPreventForwardingDefault: v });
          onToast(v ? 'تم تفعيل حماية منع إعادة التوجيه' : 'تم السماح بإعادة التوجيه');
        }}
      />
      <SwitchRow
        title="إخفاء مؤشرات القراءة افتراضياً"
        desc="عدم إرسال علامة قراءة الرسالة عند فتح المحادثات"
        checked={settings.chatDisableReadReceiptsDefault === true}
        onChange={(v) => onUpdateSettings({ chatDisableReadReceiptsDefault: v })}
      />
    </div>
  </div>
);

export const VideosAndAudioProSettingsCards: React.FC<SectionProps> = ({
  settings,
  onUpdateSettings,
  onToast,
}) => {
  const playlistsCount = loadVideoPlaylists().length;
  const savedVideosCount = loadVideoPlaylists().reduce((acc, p) => acc + p.videoKeys.length, 0);

  return (
    <div className="space-y-4">
      {/* Videos & Reels Pro */}
      <div className="rounded-2xl bg-slate-950/80 border border-cyan-400/35 p-4 space-y-3">
        <div className="flex items-center justify-between border-b border-white/10 pb-2">
          <h4 className="font-display font-extrabold text-sm text-cyan-200 flex items-center gap-1.5">
            <Video className="w-4 h-4" />
            <span>إعدادات الفيديوهات والريلز المتقدمة</span>
          </h4>
          <span className="text-[11px] font-bold text-amber-300 tabular-nums">
            {playlistsCount} قائمة · {savedVideosCount} محفوظ
          </span>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <label className="space-y-1 block">
            <span className="text-xs text-sky-200 font-bold">جودة التشغيل المتكيفة (Adaptive Quality)</span>
            <select
              value={settings.videoAdaptiveQuality ?? 'auto'}
              onChange={(e) =>
                onUpdateSettings({
                  videoAdaptiveQuality: e.target.value as AppSettings['videoAdaptiveQuality'],
                })
              }
              className="w-full bg-slate-900 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
            >
              <option value="auto">تلقائي حسب سرعة الإنترنت</option>
              <option value="1080p">1080p Full HD</option>
              <option value="720p">720p HD متوازن</option>
              <option value="480p">480p خفيف</option>
              <option value="saver">توفير البيانات القصوى</option>
            </select>
          </label>

          <label className="space-y-1 block">
            <span className="text-xs text-sky-200 font-bold">مدة التقديم/الترجيع بالنقر المزدوج</span>
            <select
              value={settings.videoDoubleTapSeekSec ?? 10}
              onChange={(e) =>
                onUpdateSettings({
                  videoDoubleTapSeekSec: Number(e.target.value) as 5 | 10 | 15,
                })
              }
              className="w-full bg-slate-900 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
            >
              <option value={5}>5 ثوانٍ</option>
              <option value={10}>10 ثوانٍ</option>
              <option value={15}>15 ثانية</option>
            </select>
          </label>
        </div>

        <div className="grid sm:grid-cols-2 gap-2">
          <SwitchRow
            title="إيماءات المشغّل السريعة"
            desc="نقر مزدوج يميناً/يساراً للتقديم والترجيع والسحب السلس"
            checked={settings.videoGestureControlsEnabled !== false}
            onChange={(v) => onUpdateSettings({ videoGestureControlsEnabled: v })}
          />
          <SwitchRow
            title="الضغط المطوّل لتسريع 2x مؤقتاً"
            desc="اضغط باستمرار على الفيديو لتشغيله بسرعة مضاعفة مؤقتاً"
            checked={settings.videoHoldTo2xSpeed !== false}
            onChange={(v) => onUpdateSettings({ videoHoldTo2xSpeed: v })}
          />
          <SwitchRow
            title="صورة داخل صورة (Picture-in-Picture)"
            desc="إظهار زر تصغير الفيديو إلى نافذة عائمة أثناء التصفح"
            checked={settings.videoPipEnabled !== false}
            onChange={(v) => onUpdateSettings({ videoPipEnabled: v })}
          />
          <SwitchRow
            title="المشاهدة الصافية (Clean View) افتراضياً"
            desc="إخفاء الأزرار والواجهات فوق الفيديو للتركيز الكامل"
            checked={settings.videoCleanViewDefault === true}
            onChange={(v) => onUpdateSettings({ videoCleanViewDefault: v })}
          />
          <SwitchRow
            title="الترجمة النصية التلقائية (Captions)"
            desc="إظهار طبقة الترجمة عند توفرها في المقاطع"
            checked={settings.videoAutoCaptions !== false}
            onChange={(v) => onUpdateSettings({ videoAutoCaptions: v })}
          />
          <SwitchRow
            title="تذكر موضع التوقف واستكمال المشاهدة"
            desc="استئناف الفيديو من آخر ثانية توقفت عندها"
            checked={settings.videoRememberPosition !== false}
            onChange={(v) => onUpdateSettings({ videoRememberPosition: v })}
          />
          <SwitchRow
            title="التشغيل التلقائي للمقطع التالي"
            desc="الانتقال التلقائي في قوائم التشغيل والريلز"
            checked={settings.videoAutoPlayNext !== false}
            onChange={(v) => onUpdateSettings({ videoAutoPlayNext: v })}
          />
        </div>
      </div>

      {/* Audio Pro */}
      <div className="rounded-2xl bg-slate-950/80 border border-purple-400/35 p-4 space-y-3">
        <div className="flex items-center justify-between border-b border-white/10 pb-2">
          <h4 className="font-display font-extrabold text-sm text-purple-200 flex items-center gap-1.5">
            <Headphones className="w-4 h-4" />
            <span>إعدادات الصوت المتقدمة والمشغّل المصغّر</span>
          </h4>
          <span className="text-[11px] font-bold text-emerald-300">8 خيارات</span>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <label className="space-y-1 block">
            <span className="text-xs text-sky-200 font-bold">نبرة الصوت الافتراضية (Voice Effect)</span>
            <select
              value={settings.audioVoiceEffect ?? 'natural'}
              onChange={(e) => {
                const eff = e.target.value as AudioVoiceEffectId;
                onUpdateSettings({ audioVoiceEffect: eff });
                onToast(`تم اختيار نبرة الصوت: ${AUDIO_VOICE_EFFECT_META[eff].label}`);
              }}
              className="w-full bg-slate-900 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-purple-400"
            >
              {(Object.keys(AUDIO_VOICE_EFFECT_META) as AudioVoiceEffectId[]).map((k) => (
                <option key={k} value={k}>
                  {AUDIO_VOICE_EFFECT_META[k].label} — {AUDIO_VOICE_EFFECT_META[k].desc}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 block">
            <span className="text-xs text-sky-200 font-bold">مؤقت النوم الافتراضي للصوتيات</span>
            <select
              value={settings.audioDefaultSleepMinutes ?? 0}
              onChange={(e) =>
                onUpdateSettings({
                  audioDefaultSleepMinutes: Number(e.target.value) as 0 | 15 | 30 | 60,
                })
              }
              className="w-full bg-slate-900 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-purple-400"
            >
              <option value={0}>بدون مؤقت</option>
              <option value={15}>15 دقيقة</option>
              <option value={30}>30 دقيقة</option>
              <option value={60}>60 دقيقة</option>
            </select>
          </label>
        </div>

        <div className="grid sm:grid-cols-2 gap-2">
          <SwitchRow
            title="المشغّل الصوتي العالمي المصغّر"
            desc="استمرار تشغيل الصوتيات أثناء التنقل بين أقسام التطبيق"
            checked={settings.audioMiniPlayerEnabled !== false}
            onChange={(v) => onUpdateSettings({ audioMiniPlayerEnabled: v })}
          />
          <SwitchRow
            title="عزل الضوضاء أثناء التسجيل الصوتي"
            desc="تصفية تلقائية لصوت الخلفية والصدى قبل إرسال الصوت"
            checked={settings.audioNoiseFilterEnabled !== false}
            onChange={(v) => onUpdateSettings({ audioNoiseFilterEnabled: v })}
          />
          <SwitchRow
            title="إيقاف مؤقت واستكمال التسجيل الصوتي"
            desc="إمكانية التوقف المؤقت أثناء تسجيل رسالة صوتية ثم إكمالها"
            checked={settings.audioPauseResumeRecording !== false}
            onChange={(v) => onUpdateSettings({ audioPauseResumeRecording: v })}
          />
          <SwitchRow
            title="تخطي الصمت الطويل في الصوتيات"
            desc="اختصار الوقفات الطويلة عند الاستماع للمقاطع الصوتية"
            checked={settings.audioSkipSilence === true}
            onChange={(v) => onUpdateSettings({ audioSkipSilence: v })}
          />
          <SwitchRow
            title="الحفاظ على طبيعة النبرة عند تغيير السرعة"
            desc="منع تشويه الصوت عند تسريعه حتى 2.5x"
            checked={settings.audioPitchPreserve !== false}
            onChange={(v) => onUpdateSettings({ audioPitchPreserve: v })}
          />
          <SwitchRow
            title="تشغيل قائمة الصوتيات بالتتابع"
            desc="الانتقال للمقطع التالي تلقائياً عند انتهاء المقطع الحالي"
            checked={settings.audioAutoPlayQueue !== false}
            onChange={(v) => onUpdateSettings({ audioAutoPlayQueue: v })}
          />
        </div>
      </div>
    </div>
  );
};

export const CallsAndLiveProSettingsCards: React.FC<SectionProps> = ({
  settings,
  onUpdateSettings,
  onToast,
}) => {
  const [history, setHistory] = useState<CallLogEntry[]>(() => loadCallHistory());
  const [scheduled, setScheduled] = useState<ScheduledCallItem[]>(() => loadScheduledCalls());
  const [newTitle, setNewTitle] = useState('');
  const [newPeer, setNewPeer] = useState('');
  const [newWhen, setNewWhen] = useState('');
  const [inviteLink, setInviteLink] = useState(() => generateCallInviteLink());

  const playSpeakerTest = () => {
    try {
      const ctx = new AudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, ctx.currentTime);
      osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.16);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.46);
      onToast('تم تشغيل نغمة اختبار السماعة بنجاح');
    } catch {
      onToast('تعذر تشغيل صوت اختبار السماعة');
    }
  };

  return (
    <div className="space-y-4">
      {/* Calls Pro */}
      <div className="rounded-2xl bg-slate-950/80 border border-emerald-400/35 p-4 space-y-3">
        <div className="flex items-center justify-between border-b border-white/10 pb-2">
          <h4 className="font-display font-extrabold text-sm text-emerald-200 flex items-center gap-1.5">
            <Phone className="w-4 h-4" />
            <span>ميزات المكالمات الجماعية والروابط والجدولة</span>
          </h4>
          <button
            type="button"
            onClick={playSpeakerTest}
            className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-100 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>اختبار السماعة</span>
          </button>
        </div>

        <div className="grid sm:grid-cols-2 gap-2">
          <SwitchRow
            title="التحويل التلقائي لصوت عند ضعف الإنترنت"
            desc="إيقاف الفيديو مؤقتاً لحماية استقرار المكالمة عند هبوط الشبكة"
            checked={settings.callAutoFallbackAudioOnWeakNet !== false}
            onChange={(v) => onUpdateSettings({ callAutoFallbackAudioOnWeakNet: v })}
          />
          <SwitchRow
            title="مشاركة الشاشة أثناء المكالمات"
            desc="إظهار خيار مشاركة شاشة الهاتف أو الكتاب في المكالمة"
            checked={settings.callScreenShareEnabled !== false}
            onChange={(v) => onUpdateSettings({ callScreenShareEnabled: v })}
          />
          <SwitchRow
            title="غرفة انتظار قبل دخول المكالمة"
            desc="الموافقة يدوياً على انضمام المدعوين عبر رابط المكالمة"
            checked={settings.callWaitingRoomEnabled === true}
            onChange={(v) => onUpdateSettings({ callWaitingRoomEnabled: v })}
          />
          <SwitchRow
            title="رفع اليد والتفاعلات العائمة"
            desc="تنظيم الحديث داخل المكالمات الجماعية دون مقاطعة"
            checked={settings.callRaiseHandEnabled !== false}
            onChange={(v) => onUpdateSettings({ callRaiseHandEnabled: v })}
          />
          <SwitchRow
            title="حفظ سجل المكالمات المفصّل"
            desc="توثيق المكالمات الصادرة والواردة والفائتة ومدتها"
            checked={settings.callAutoRecordHistory !== false}
            onChange={(v) => onUpdateSettings({ callAutoRecordHistory: v })}
          />
        </div>

        <label className="space-y-1 block">
          <span className="text-xs text-sky-200 font-bold">تخطيط المكالمة الجماعية</span>
          <select
            value={settings.callGroupLayout ?? 'grid'}
            onChange={(e) =>
              onUpdateSettings({ callGroupLayout: e.target.value as 'grid' | 'speaker' })
            }
            className="w-full bg-slate-900 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-emerald-400"
          >
            <option value="grid">شبكة متساوية لكل المشاركين</option>
            <option value="speaker">إبراز المتحدث النشط</option>
          </select>
        </label>

        {/* Invite Link Generator */}
        <div className="rounded-xl bg-slate-900/80 border border-white/10 p-3 space-y-2">
          <p className="text-xs font-bold text-cyan-200 flex items-center gap-1.5">
            <Link2 className="w-3.5 h-3.5" />
            <span>رابط دعوة مباشر لمكالمة</span>
          </p>
          <div className="flex gap-2">
            <input
              readOnly
              value={inviteLink}
              className="flex-1 rounded-lg bg-slate-950 border border-white/15 px-2.5 py-1.5 text-[11px] text-cyan-100 outline-none"
            />
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(inviteLink);
                onToast('تم نسخ رابط الدعوة للمكالمة');
              }}
              className="px-2.5 py-1.5 rounded-lg bg-cyan-500 text-slate-950 text-[11px] font-extrabold flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Copy className="w-3 h-3" />
              <span>نسخ</span>
            </button>
            <button
              type="button"
              onClick={() => setInviteLink(generateCallInviteLink())}
              className="px-2.5 py-1.5 rounded-lg bg-white/10 text-white text-[11px] font-bold cursor-pointer shrink-0"
            >
              جديد
            </button>
          </div>
        </div>

        {/* Call Scheduler */}
        <div className="rounded-xl bg-slate-900/80 border border-white/10 p-3 space-y-2">
          <p className="text-xs font-bold text-amber-200">جدولة مكالمة قادمة</p>
          <div className="grid sm:grid-cols-3 gap-2">
            <input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="عنوان المكالمة"
              className="rounded-lg bg-slate-950 border border-white/15 px-2.5 py-1.5 text-[11px] text-white outline-none"
            />
            <input
              value={newPeer}
              onChange={(e) => setNewPeer(e.target.value)}
              placeholder="مع من؟"
              className="rounded-lg bg-slate-950 border border-white/15 px-2.5 py-1.5 text-[11px] text-white outline-none"
            />
            <div className="flex gap-1.5">
              <input
                type="datetime-local"
                value={newWhen}
                onChange={(e) => setNewWhen(e.target.value)}
                className="flex-1 min-w-0 rounded-lg bg-slate-950 border border-white/15 px-2 py-1.5 text-[10px] text-white outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newTitle.trim() || !newWhen) return;
                  const item: ScheduledCallItem = {
                    id: `sc_${Date.now()}`,
                    title: newTitle.trim(),
                    peerName: newPeer.trim() || 'دعوة مفتوحة',
                    callType: 'video',
                    scheduledAtMs: new Date(newWhen).getTime(),
                    inviteCode: Math.random().toString(36).slice(2, 7).toUpperCase(),
                  };
                  const next = [item, ...scheduled];
                  setScheduled(next);
                  saveScheduledCalls(next);
                  setNewTitle('');
                  setNewPeer('');
                  setNewWhen('');
                  onToast('تمت جدولة المكالمة وحفظها');
                }}
                className="px-2.5 rounded-lg bg-amber-400 text-slate-950 font-extrabold cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          {scheduled.length > 0 && (
            <div className="space-y-1 pt-1">
              {scheduled.slice(0, 4).map((sc) => (
                <div key={sc.id} className="flex items-center justify-between text-[11px] bg-slate-950/70 rounded-lg px-2.5 py-1.5">
                  <span className="text-white font-bold truncate">
                    {sc.title} — {sc.peerName} ({new Date(sc.scheduledAtMs).toLocaleString('ar-EG', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const next = scheduled.filter((x) => x.id !== sc.id);
                      setScheduled(next);
                      saveScheduledCalls(next);
                    }}
                    className="text-rose-300 cursor-pointer shrink-0 mr-2"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Call History */}
        <div className="rounded-xl bg-slate-900/80 border border-white/10 p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-200">سجل المكالمات ({history.length})</span>
            {history.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  clearCallHistory();
                  setHistory([]);
                  onToast('تم مسح سجل المكالمات');
                }}
                className="text-[11px] text-rose-300 hover:underline cursor-pointer"
              >
                مسح السجل
              </button>
            )}
          </div>
          {history.length === 0 ? (
            <p className="text-[11px] text-slate-400">سيظهر هنا سجل مكالماتك الصوتية والمرئية تلقائياً.</p>
          ) : (
            <div className="space-y-1 max-h-32 overflow-y-auto cosmic-scroll">
              {history.slice(0, 8).map((c) => (
                <div key={c.id} className="flex items-center justify-between text-[11px] bg-slate-950/60 rounded-lg px-2.5 py-1.5">
                  <span className="text-white font-bold">{c.peerName} · {c.callType === 'video' ? 'فيديو' : 'صوت'}</span>
                  <span className="text-slate-400 tabular-nums">{c.durationSec}ث</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Live Streaming Pro */}
      <div className="rounded-2xl bg-slate-950/80 border border-rose-400/35 p-4 space-y-3">
        <div className="flex items-center justify-between border-b border-white/10 pb-2">
          <h4 className="font-display font-extrabold text-sm text-rose-200 flex items-center gap-1.5">
            <Radio className="w-4 h-4" />
            <span>إعدادات البث المباشر المتقدمة</span>
          </h4>
          <span className="text-[11px] font-bold text-amber-300">8 خيارات</span>
        </div>

        <div className="grid sm:grid-cols-3 gap-2.5">
          <label className="space-y-1 block">
            <span className="text-xs text-sky-200 font-bold">وضع البث الافتراضي</span>
            <select
              value={settings.liveDefaultMode ?? 'video'}
              onChange={(e) =>
                onUpdateSettings({ liveDefaultMode: e.target.value as 'video' | 'audio' | 'reading' })
              }
              className="w-full bg-slate-900 border border-white/15 rounded-xl px-2.5 py-2 text-xs text-white outline-none"
            >
              <option value="video">بث فيديو</option>
              <option value="audio">مساحة صوتية</option>
              <option value="reading">قراءة تفاعلية</option>
            </select>
          </label>
          <label className="space-y-1 block">
            <span className="text-xs text-sky-200 font-bold">أقصى عدد للضيوف</span>
            <select
              value={settings.liveMaxCoHosts ?? 4}
              onChange={(e) =>
                onUpdateSettings({ liveMaxCoHosts: Number(e.target.value) as 1 | 2 | 3 | 4 })
              }
              className="w-full bg-slate-900 border border-white/15 rounded-xl px-2.5 py-2 text-xs text-white outline-none"
            >
              <option value={1}>ضيف واحد</option>
              <option value={2}>ضيفان</option>
              <option value={3}>3 ضيوف</option>
              <option value={4}>4 ضيوف</option>
            </select>
          </label>
          <label className="space-y-1 block">
            <span className="text-xs text-sky-200 font-bold">هدف البث المباشر</span>
            <input
              type="number"
              min={10}
              max={10000}
              value={settings.liveGoalTarget ?? 100}
              onChange={(e) => onUpdateSettings({ liveGoalTarget: Math.max(10, Number(e.target.value) || 100) })}
              className="w-full bg-slate-900 border border-white/15 rounded-xl px-2.5 py-2 text-xs text-white outline-none tabular-nums"
            />
          </label>
        </div>

        <div className="grid sm:grid-cols-2 gap-2">
          <SwitchRow
            title="حفظ البث تلقائياً كإعادة (Replay)"
            desc="إتاحة ملخص البث وإعادته للمشاهدين بعد الانتهاء"
            checked={settings.liveAutoReplaySave !== false}
            onChange={(v) => onUpdateSettings({ liveAutoReplaySave: v })}
          />
          <SwitchRow
            title="تفعيل تذكير البث القادم (ذكّرني)"
            desc="السماح للجمهور بحجز تذكير فوري قبل بدء البث"
            checked={settings.liveReminderEnabled !== false}
            onChange={(v) => onUpdateSettings({ liveReminderEnabled: v })}
          />
          <SwitchRow
            title="إشراف تلقائي على التعليقات المسيئة"
            desc="فلترة الكلمات المحظورة وتفعيل الوضع البطيء عند الحاجة"
            checked={settings.liveModeratorAutoFilter !== false}
            onChange={(v) => onUpdateSettings({ liveModeratorAutoFilter: v })}
          />
        </div>
      </div>
    </div>
  );
};

const NAV_TAB_CHOICES: Array<{ id: string; label: string }> = [
  { id: 'novels', label: 'الروايات' },
  { id: 'social', label: 'المجتمع' },
  { id: 'chat', label: 'المحادثات' },
  { id: 'mega_hub', label: 'مركز الميزات' },
  { id: 'media', label: 'الوسائط' },
  { id: 'creative', label: 'الأدوات الذكية' },
  { id: 'oasis', label: 'الواحة' },
  { id: 'browser', label: 'المتصفح' },
];

export const SmoothnessProSettingsCard: React.FC<SectionProps> = ({
  settings,
  onUpdateSettings,
  onToast,
}) => {
  const pinned = settings.uiPinnedNavTabs ?? ['novels', 'social', 'chat', 'mega_hub', 'media'];

  const toggleTab = (id: string) => {
    const exists = pinned.includes(id);
    if (exists && pinned.length <= 2) {
      onToast('أبقِ على تبويبين مثبّتين على الأقل');
      return;
    }
    const next = exists ? pinned.filter((x) => x !== id) : [...pinned, id].slice(0, 6);
    onUpdateSettings({ uiPinnedNavTabs: next });
  };

  return (
    <div className="rounded-2xl bg-slate-950/80 border border-cyan-400/35 p-4 space-y-3">
      <div className="flex items-center justify-between border-b border-white/10 pb-2">
        <h4 className="font-display font-extrabold text-sm text-cyan-200 flex items-center gap-1.5">
          <Zap className="w-4 h-4" />
          <span>سلاسة القوائم، الإيماءات، وتخصيص التنقل</span>
        </h4>
        <span className="text-[11px] font-bold text-emerald-300">8 خيارات</span>
      </div>

      <div className="grid sm:grid-cols-2 gap-2">
        <SwitchRow
          title="الانتقالات الفيزيائية السريعة (Spring Animations)"
          desc="حركة مرنة وسريعة عند فتح القوائم والتبويبات والنوافذ"
          checked={settings.uiSpringPhysicsEnabled !== false}
          onChange={(v) => onUpdateSettings({ uiSpringPhysicsEnabled: v })}
        />
        <SwitchRow
          title="إيماءة السحب للرجوع والتنقل"
          desc="السحب من حافة الشاشة أو التمرير السلس بين الأقسام"
          checked={settings.uiSwipeBackEnabled !== false}
          onChange={(v) => onUpdateSettings({ uiSwipeBackEnabled: v })}
        />
        <SwitchRow
          title="قوائم الإجراءات السريعة بالضغط المطوّل"
          desc="فتح خيارات سريعة عند الضغط المطوّل على العناصر"
          checked={settings.uiLongPressMenusEnabled !== false}
          onChange={(v) => onUpdateSettings({ uiLongPressMenusEnabled: v })}
        />
        <SwitchRow
          title="هياكل انتظار أنيقة (Skeleton Loaders)"
          desc="عرض خطوط تلميع لطيفة بدلاً من الفراغ أثناء التحميل"
          checked={settings.uiSkeletonsEnabled !== false}
          onChange={(v) => onUpdateSettings({ uiSkeletonsEnabled: v })}
        />
        <SwitchRow
          title="حفظ موضع التمرير تلقائياً"
          desc="العودة لنفس مكان القراءة والتصفح عند التنقل بين الأقسام"
          checked={settings.uiPreserveScrollEnabled !== false}
          onChange={(v) => onUpdateSettings({ uiPreserveScrollEnabled: v })}
        />
        <SwitchRow
          title="وضع الأداء الفائق الخفيف (Ultra-Smooth Lite)"
          desc="تخفيف الظلال والمؤثرات الثقيلة لأقصى سلاسة وتوفير البطارية"
          checked={settings.uiUltraSmoothLiteMode === true}
          onChange={(v) => {
            onUpdateSettings({ uiUltraSmoothLiteMode: v });
            onToast(v ? 'تم تفعيل وضع الأداء الفائق الخفيف' : 'تمت العودة للوضع الرسومي الكامل');
          }}
        />
      </div>

      <label className="space-y-1 block">
        <span className="text-xs text-sky-200 font-bold flex items-center gap-1.5">
          <SlidersHorizontal className="w-3.5 h-3.5 text-amber-300" />
          <span>اختصار شريط الأوامر والبحث الشامل (Command Palette)</span>
        </span>
        <select
          value={settings.uiCommandPaletteShortcut ?? 'ctrl+k'}
          onChange={(e) =>
            onUpdateSettings({
              uiCommandPaletteShortcut: e.target.value as 'ctrl+k' | 'ctrl+p' | 'off',
            })
          }
          className="w-full bg-slate-900 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
        >
          <option value="ctrl+k">Ctrl + K (أو Cmd + K)</option>
          <option value="ctrl+p">Ctrl + P (أو Cmd + P)</option>
          <option value="off">معطّل</option>
        </select>
      </label>

      <div className="space-y-2 pt-1">
        <p className="text-xs font-bold text-amber-200 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5" />
          <span>تخصيص التبويبات المثبتة في شريط التنقل (حتى 6)</span>
        </p>
        <div className="flex flex-wrap gap-1.5">
          {NAV_TAB_CHOICES.map((tab) => {
            const active = pinned.includes(tab.id);
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => toggleTab(tab.id)}
                className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1 cursor-pointer transition-all ${
                  active
                    ? 'bg-cyan-500/25 border-cyan-300 text-white'
                    : 'bg-slate-900 border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                {active && <CheckCircle2 className="w-3 h-3 text-emerald-300" />}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
