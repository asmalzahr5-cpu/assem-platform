export type UniverseFeatureId =
  | 'branching'
  | 'audio_drama'
  | 'world_wiki'
  | 'coins_vip'
  | 'pk_battles'
  | 'avatar_3d'
  | 'events_tickets'
  | 'highlights_clip'
  | 'guilds'
  | 'podcasts'
  | 'twin_match'
  | 'tournaments'
  | 'offline_sync'
  | 'cover_3d'
  | 'year_review'
  | 'safety_verify'
  | 'virtual_museum'
  | 'time_capsules'
  | 'comic_studio'
  | 'character_court'
  | 'radio_channels'
  | 'reading_garden'
  | 'book_ocr'
  | 'bilingual_reader'
  | 'spatial_audio'
  | 'treasure_hunt';

export interface BranchingChoice {
  id: string;
  label: string;
  nextNodeId: string;
  votes: number;
  consequenceNote: string;
}

export interface BranchingNode {
  id: string;
  title: string;
  prose: string;
  isEnding?: boolean;
  endingBadge?: string;
  choices: BranchingChoice[];
}

export interface InteractiveBranchStory {
  id: string;
  title: string;
  author: string;
  startNodeId: string;
  nodes: Record<string, BranchingNode>;
}

export interface AudioDramaLine {
  id: string;
  speaker: string;
  genderBias: 'male' | 'female' | 'narrator';
  pitch: number;
  rate: number;
  text: string;
}

export interface WorldCharacter {
  id: string;
  name: string;
  role: string;
  powerOrSkill: string;
  faction: string;
  relationSummary: string;
  biography: string;
}

export interface WorldLocation {
  id: string;
  name: string;
  region: string;
  climate: string;
  description: string;
  dangerLevel: number;
}

export interface WorldTimelineEvent {
  id: string;
  era: string;
  title: string;
  summary: string;
}

export interface LiveEventItem {
  id: string;
  title: string;
  host: string;
  category: string;
  startsAt: string;
  seatsTotal: number;
  seatsTaken: number;
  description: string;
}

export interface HighlightClipItem {
  id: string;
  title: string;
  durationSec: number;
  startSec: number;
  endSec: number;
  caption: string;
  style: string;
  createdAt: number;
}

export interface LiteraryGuild {
  id: string;
  name: string;
  motto: string;
  emblem: string;
  membersCount: number;
  weeklyPoints: number;
  weeklyChallenge: string;
  messages: Array<{ id: string; author: string; text: string; time: string }>;
}

export interface PodcastChapter {
  timeSec: number;
  label: string;
}

export interface PodcastEpisode {
  id: string;
  title: string;
  host: string;
  durationSec: number;
  description: string;
  chapters: PodcastChapter[];
  cachedOffline?: boolean;
}

export interface TournamentItem {
  id: string;
  title: string;
  theme: string;
  prizeCoins: number;
  deadlineLabel: string;
  entries: Array<{
    id: string;
    author: string;
    title: string;
    excerpt: string;
    votes: number;
    judgeScore: number;
  }>;
}

export interface TimeCapsuleItem {
  id: string;
  title: string;
  author: string;
  message: string;
  unlockAtMs: number;
  createdAtMs: number;
  privacy: 'public' | 'private';
  revealed?: boolean;
}

export interface ComicPanelDraft {
  id: string;
  sceneTitle: string;
  bgHex: string;
  characterEmoji: string;
  speaker: string;
  bubbleText: string;
  narrationText: string;
  sfxText: string;
}

export interface SavedComicItem {
  id: string;
  title: string;
  layoutCount: 2 | 3 | 4;
  createdAtMs: number;
  panels: ComicPanelDraft[];
}

export interface CourtArgument {
  id: string;
  side: 'prosecution' | 'defense';
  author: string;
  text: string;
  votes: number;
}

export interface CharacterTrialCase {
  id: string;
  characterName: string;
  novelTitle: string;
  charge: string;
  prosecutionCount: number;
  defenseCount: number;
  arguments: CourtArgument[];
}

export interface RadioChatMsg {
  id: string;
  author: string;
  text: string;
  time: string;
}

export interface BilingualFlashcard {
  id: string;
  ar: string;
  translated: string;
  lang: 'en' | 'fr' | 'es';
  phonetic?: string;
  mastered: boolean;
}

export interface TreasureStageItem {
  id: string;
  title: string;
  clue: string;
  cipherPrompt: string;
  hint: string;
  answer: string;
  rewardCoins: number;
  customAuthor?: string;
}

export interface UniverseDetailedSettings {
  // 1. Branching Novels
  branchingAutoSave: boolean;
  branchingShowPercentages: boolean;
  branchingAllowUndo: boolean;
  branchingShowTreeHint: boolean;
  // 2. Audio Drama
  dramaRate: number;
  dramaRainLevel: number;
  dramaFireLevel: number;
  dramaSuspenseLevel: number;
  dramaAutoAdvance: boolean;
  // 3. World Wiki
  wikiSpoilerShield: boolean;
  wikiShowDangerMeters: boolean;
  wikiTimelineOrder: 'asc' | 'desc';
  // 4. Coins & VIP
  coinsDailyNotify: boolean;
  coinsShowVipCrown: boolean;
  coinsGiftAnimIntensity: 'low' | 'high';
  // 5. PK Battles
  pkRoundSeconds: 180 | 300 | 420;
  pkAutoDoublePointsLastMinute: boolean;
  pkFireworksOnLead: boolean;
  pkSpectatorVoting: boolean;
  // 6. 3D Avatar VTuber
  avatarPreset: 'crystal_knight' | 'cosmic_sage' | 'phoenix_bot';
  avatarPrimaryColor: string;
  avatarAccentColor: string;
  avatarMicSensitivity: number;
  avatarHeadBobAmount: number;
  avatarBlinkEnabled: boolean;
  avatarGreenScreen: boolean;
  // 7. Events & Tickets
  eventsRemindMinutes: 15 | 30 | 60;
  eventsAutoCertificate: boolean;
  eventsShowSeatsLeft: boolean;
  // 8. Highlights Clipper
  clipDefaultSec: 15 | 30 | 60;
  clipAutoCaptions: boolean;
  clipWatermark: boolean;
  clipPeakDetect: boolean;
  // 9. Guilds
  guildDailyGoalPts: number;
  guildAlertOnMessage: boolean;
  guildShowBanner: boolean;
  // 10. Podcasts
  podcastSpeed: 1 | 1.25 | 1.5 | 1.75;
  podcastAutoChapterJump: boolean;
  podcastSleepMinutes: 0 | 15 | 30 | 60;
  // 11. Twin Match
  twinMinScorePct: number;
  twinIncludeMoodMatch: boolean;
  twinPrioritizeActiveOnline: boolean;
  // 12. Tournaments
  tournamentJudgeWeight: number;
  tournamentAnonymousVote: boolean;
  tournamentAutoSaveDraft: boolean;
  // 13. Offline Sync
  offlineWifiOnly: boolean;
  offlineMaxCacheMb: number;
  offlineAutoSyncIntervalSec: number;
  // 14. 3D Cover Studio
  coverFoilMetalness: number;
  coverRotationSpeed: number;
  coverSpotlightPower: number;
  coverShowBackSpine: boolean;
  // 15. Year Review Card
  reviewIncludeWords: boolean;
  reviewIncludeTopGenre: boolean;
  reviewIncludeStreak: boolean;
  reviewExportQuality: '1x' | '2x';
  // 16. Safety & Verification
  verifyPublicBadgePreview: boolean;
  chatPinEnabled: boolean;
  chatPinCode: string;
  youthSafeMode: boolean;
  restrictStrangerDms: boolean;
  screenTimeLimitMin: number;
  // 17. Virtual 3D Museum
  museumMoveSpeed: number;
  museumLightingMood: 'royal_gold' | 'cosmic_cyan' | 'emerald_archive';
  museumExhibitCount: 4 | 6 | 8;
  museumAutoTour: boolean;
  // 18. Time Capsules
  capsuleDefaultPrivacy: 'public' | 'private';
  capsuleNotifyOnUnlock: boolean;
  capsuleShowSeconds: boolean;
  // 19. Comic Studio
  comicReadingDir: 'rtl' | 'ltr';
  comicGutterPx: 6 | 12 | 18;
  comicHalftoneDots: boolean;
  comicFontStyle: 'cairo' | 'amiri';
  // 20. Character Court
  courtAnonVote: boolean;
  courtSortByVotes: boolean;
  courtGavelSec: 3 | 5 | 8;
  // 21. Radio Channels
  radioVolume: number;
  radioAutoDuck: boolean;
  radioShowTicker: boolean;
  // 22. Reading Garden
  gardenSessionMinutes: 15 | 25 | 45;
  gardenBiome: 'starlit_oasis' | 'golden_meadow' | 'sakura_moon';
  gardenChimeOnComplete: boolean;
  gardenAutoBreak: boolean;
  // 23. Book OCR
  ocrFixDiacritics: boolean;
  ocrIncludeSummary: boolean;
  ocrAutoSpeak: boolean;
  // 24. Bilingual Reader
  bilingualTargetLang: 'en' | 'fr' | 'es';
  bilingualShowPhonetics: boolean;
  bilingualFontSize: 'sm' | 'md' | 'lg';
  bilingualClickAutoSpeak: boolean;
  // 25. Spatial 3D Audio
  spatialMode: 'night_camp' | 'ancient_hall' | 'cosmic_ship';
  spatialOrbitSpeed: number;
  spatialMasterIntensity: number;
  spatialRoomReverb: boolean;
  // 26. Treasure Hunt
  treasureShowHints: boolean;
  treasureDifficulty: 'explorer' | 'scholar';
  treasureCoinBonus: number;
}

export interface UniverseHubState {
  stories: InteractiveBranchStory[];
  dramaLines: AudioDramaLine[];
  characters: WorldCharacter[];
  locations: WorldLocation[];
  timeline: WorldTimelineEvent[];
  coins: number;
  vipTier: 'free' | 'gold' | 'diamond';
  ownedStoreIds: string[];
  claimedDailyIds: string[];
  pkLeftScore: number;
  pkRightScore: number;
  pkOpponentName: string;
  events: LiveEventItem[];
  claimedTicketIds: string[];
  clips: HighlightClipItem[];
  guilds: LiteraryGuild[];
  joinedGuildId: string;
  podcasts: PodcastEpisode[];
  connectedTwinIds: string[];
  tournaments: TournamentItem[];
  votedEntryIds: string[];
  cachedBookTitles: string[];
  pendingSyncOps: Array<{ id: string; label: string; createdAt: number }>;
  coverDraft: {
    title: string;
    author: string;
    subtitle: string;
    bgHex: string;
    accentHex: string;
  };
  verificationStatus: 'none' | 'pending' | 'verified';
  verificationNotes: string;
  // Features 17..26 State
  timeCapsules: TimeCapsuleItem[];
  comicPanelsDraft: ComicPanelDraft[];
  savedComics: SavedComicItem[];
  courtTrials: CharacterTrialCase[];
  votedTrialIds: string[];
  votedArgumentIds: string[];
  radioChatMessages: RadioChatMsg[];
  radioMicQueue: string[];
  gardenTreesCount: number;
  gardenTotalFocusMinutes: number;
  flashcards: BilingualFlashcard[];
  treasureStages: TreasureStageItem[];
  solvedTreasureIds: string[];
  settings: UniverseDetailedSettings;
}

export const DEFAULT_UNIVERSE_SETTINGS: UniverseDetailedSettings = {
  branchingAutoSave: true,
  branchingShowPercentages: true,
  branchingAllowUndo: true,
  branchingShowTreeHint: true,
  dramaRate: 1.0,
  dramaRainLevel: 35,
  dramaFireLevel: 20,
  dramaSuspenseLevel: 25,
  dramaAutoAdvance: true,
  wikiSpoilerShield: false,
  wikiShowDangerMeters: true,
  wikiTimelineOrder: 'asc',
  coinsDailyNotify: true,
  coinsShowVipCrown: true,
  coinsGiftAnimIntensity: 'high',
  pkRoundSeconds: 180,
  pkAutoDoublePointsLastMinute: true,
  pkFireworksOnLead: true,
  pkSpectatorVoting: true,
  avatarPreset: 'crystal_knight',
  avatarPrimaryColor: '#38bdf8',
  avatarAccentColor: '#fbbf24',
  avatarMicSensitivity: 65,
  avatarHeadBobAmount: 60,
  avatarBlinkEnabled: true,
  avatarGreenScreen: false,
  eventsRemindMinutes: 30,
  eventsAutoCertificate: true,
  eventsShowSeatsLeft: true,
  clipDefaultSec: 30,
  clipAutoCaptions: true,
  clipWatermark: true,
  clipPeakDetect: true,
  guildDailyGoalPts: 150,
  guildAlertOnMessage: true,
  guildShowBanner: true,
  podcastSpeed: 1,
  podcastAutoChapterJump: true,
  podcastSleepMinutes: 0,
  twinMinScorePct: 60,
  twinIncludeMoodMatch: true,
  twinPrioritizeActiveOnline: true,
  tournamentJudgeWeight: 40,
  tournamentAnonymousVote: true,
  tournamentAutoSaveDraft: true,
  offlineWifiOnly: false,
  offlineMaxCacheMb: 250,
  offlineAutoSyncIntervalSec: 30,
  coverFoilMetalness: 75,
  coverRotationSpeed: 50,
  coverSpotlightPower: 80,
  coverShowBackSpine: true,
  reviewIncludeWords: true,
  reviewIncludeTopGenre: true,
  reviewIncludeStreak: true,
  reviewExportQuality: '2x',
  verifyPublicBadgePreview: true,
  chatPinEnabled: false,
  chatPinCode: '1234',
  youthSafeMode: false,
  restrictStrangerDms: false,
  screenTimeLimitMin: 120,
  museumMoveSpeed: 65,
  museumLightingMood: 'royal_gold',
  museumExhibitCount: 6,
  museumAutoTour: false,
  capsuleDefaultPrivacy: 'public',
  capsuleNotifyOnUnlock: true,
  capsuleShowSeconds: true,
  comicReadingDir: 'rtl',
  comicGutterPx: 12,
  comicHalftoneDots: true,
  comicFontStyle: 'cairo',
  courtAnonVote: false,
  courtSortByVotes: true,
  courtGavelSec: 5,
  radioVolume: 75,
  radioAutoDuck: true,
  radioShowTicker: true,
  gardenSessionMinutes: 25,
  gardenBiome: 'starlit_oasis',
  gardenChimeOnComplete: true,
  gardenAutoBreak: true,
  ocrFixDiacritics: true,
  ocrIncludeSummary: true,
  ocrAutoSpeak: false,
  bilingualTargetLang: 'en',
  bilingualShowPhonetics: true,
  bilingualFontSize: 'md',
  bilingualClickAutoSpeak: true,
  spatialMode: 'night_camp',
  spatialOrbitSpeed: 40,
  spatialMasterIntensity: 80,
  spatialRoomReverb: true,
  treasureShowHints: true,
  treasureDifficulty: 'explorer',
  treasureCoinBonus: 60,
};

export const INITIAL_UNIVERSE_STATE: UniverseHubState = {
  stories: [
    {
      id: 'story-phoenix-gate',
      title: 'بوابة العنقاء: الاختبار الأول',
      author: 'عاصم زاهر',
      startNodeId: 'n1',
      nodes: {
        n1: {
          id: 'n1',
          title: 'مفترق الأسوار القديمة',
          prose:
            'تقف عند مدخل قلعة سبأ المعلقة تحت قمر قرمزي، وبين يديك خريطتان: إحداهما تقود إلى مكتبة المخطوطات المسحورة والأخرى إلى برج العاصفة.',
          choices: [
            {
              id: 'c1',
              label: 'دخول مكتبة المخطوطات المسحورة',
              nextNodeId: 'n2a',
              votes: 64,
              consequenceNote: 'مسار الحكمة والأسرار',
            },
            {
              id: 'c2',
              label: 'صعود برج العاصفة ومواجهة الحارس',
              nextNodeId: 'n2b',
              votes: 36,
              consequenceNote: 'مسار الشجاعة والمغامرة',
            },
          ],
        },
        n2a: {
          id: 'n2a',
          title: 'قاعة الكتب المتكلمة',
          prose:
            'تنبض المخطوطات بضوء ذهبي دافئ، ويفتح كتاب قديم صفحته الأخيرة ليكشف سر التاج الضائع دون إراقة دماء.',
          choices: [
            {
              id: 'c3',
              label: 'قراءة التعويذة واستعادة النور',
              nextNodeId: 'end_sage',
              votes: 78,
              consequenceNote: 'نهاية الحكيم',
            },
            {
              id: 'c4',
              label: 'حمل الكتاب والمغادرة بصمت',
              nextNodeId: 'end_wanderer',
              votes: 22,
              consequenceNote: 'نهاية الرحّال',
            },
          ],
        },
        n2b: {
          id: 'n2b',
          title: 'قمة البرج والريح العاتية',
          prose:
            'تتطاير الشرر الذهبية حول سيفك، فيتراجع حارس البرج احتراماً لجرأتك ويمنحك ختم التحالف الأبدي.',
          choices: [
            {
              id: 'c5',
              label: 'إعلان السلام وتوحيد الممالك',
              nextNodeId: 'end_king',
              votes: 85,
              consequenceNote: 'نهاية الملك العادل',
            },
          ],
        },
        end_sage: {
          id: 'end_sage',
          title: 'النهاية الذهبية: حارس الحكمة',
          prose: 'أعدتَ النور إلى أرشيف المعرفة الأبدي، وسُجّل اسمك في ديوان الخالدين.',
          isEnding: true,
          endingBadge: 'نهاية نادرة 1/3',
          choices: [],
        },
        end_wanderer: {
          id: 'end_wanderer',
          title: 'النهاية المفتوحة: مسافر النجوم',
          prose: 'غادرتَ حاملاً سر المخطوطة نحو قارة مجهولة بانتظار الجزء الثاني.',
          isEnding: true,
          endingBadge: 'نهاية غامضة 2/3',
          choices: [],
        },
        end_king: {
          id: 'end_king',
          title: 'النهاية الملحمية: وريث العنقاء',
          prose: 'بشجاعتك وختم التحالف، فتحتَ عهداً جديداً من الازدهار والسلام.',
          isEnding: true,
          endingBadge: 'نهاية أسطورية 3/3',
          choices: [],
        },
      },
    },
  ],
  dramaLines: [
    {
      id: 'dl1',
      speaker: 'الراوي',
      genderBias: 'narrator',
      pitch: 0.92,
      rate: 0.95,
      text: 'في تلك الليلة المطيرة، كانت أضواء القلعة ترتجف كأنها تنتظر خبراً مصيرياً.',
    },
    {
      id: 'dl2',
      speaker: 'آسر',
      genderBias: 'male',
      pitch: 0.82,
      rate: 1.0,
      text: 'لن نعود قبل أن نفتح البوابة الثالثة مهما اشتدّت العاصفة يا ليان.',
    },
    {
      id: 'dl3',
      speaker: 'ليان',
      genderBias: 'female',
      pitch: 1.24,
      rate: 1.05,
      text: 'انظر إلى الأفق! النجم الذهبي يشتعل فوق السحاب، لقد اقتربنا من الحقيقة.',
    },
  ],
  characters: [
    {
      id: 'ch1',
      name: 'آسر بن زاهر',
      role: 'بطل الملحمة وحامل الرمح',
      powerOrSkill: 'السيطرة على شعلات العنقاء وقراءة المخطوطات الأثرية',
      faction: 'تحالف النور',
      relationSummary: 'حليف مقرب لـ ليان ومنافس لقائد الظل',
      biography: 'شاب شجاع نشأ في المرتفعات الشمالية وحمل إرث العهد القديم للدفاع عن الممالك.',
    },
    {
      id: 'ch2',
      name: 'ليان السبئية',
      role: 'مؤرخة وفكّاكه الشيفرات',
      powerOrSkill: 'قراءة الخرائط النجمية واللغات المنسية',
      faction: 'أكاديمية الحكمة',
      relationSummary: 'مرشدة الرحلة وصاحبة مفتاح البوابة',
      biography: 'باحثة ذكية اكتشفت الترابط بين مواقع النجوم وممرات السرداب الملكي.',
    },
    {
      id: 'ch3',
      name: 'راكان الصامت',
      role: 'حارس الأبراج السبعة',
      powerOrSkill: 'سحر الرياح والاختفاء في العواصف الرملية',
      faction: 'حرّاس الحدود',
      relationSummary: 'حليف غامض يختبر وفاء الأبطال',
      biography: 'مقاتل مخضرم أقسم ألا يفتح البوابة إلا لمن يملك الحكمة والشجاعة معاً.',
    },
  ],
  locations: [
    {
      id: 'loc1',
      name: 'جبال العقيق المعلقة',
      region: 'الإقليم الغربي',
      climate: 'ضبابي وبارد مع شفق ذهبي',
      description: 'قمم شاهقة تتوسطها جسور حجرية معلقة تقود إلى المكتبة السماوية.',
      dangerLevel: 72,
    },
    {
      id: 'loc2',
      name: 'واحة السديم',
      region: 'الصحراء الشرقية',
      climate: 'معتدل ليلاً مع نجوم كثيفة',
      description: 'محطة القوافل والعلماء حيث تتعافى الأرواح وتُروى القصص حول النار.',
      dangerLevel: 28,
    },
  ],
  timeline: [
    { id: 'ev1', era: 'العام ١٠٢ قبل التحالف', title: 'انطفاء المنارة الكبرى', summary: 'بداية رحلة البحث عن الشعلات السبع.' },
    { id: 'ev2', era: 'العام الأول للنهضة', title: 'اكتشاف مخطوطة العنقاء', summary: 'التقاء آسر وليان في أرشيف القلعة.' },
  ],
  coins: 1250,
  vipTier: 'gold',
  ownedStoreIds: ['frame-aurora'],
  claimedDailyIds: [],
  pkLeftScore: 420,
  pkRightScore: 385,
  pkOpponentName: 'نادي المبدعين الأدبي',
  events: [
    {
      id: 'evt1',
      title: 'أمسية إطلاق رواية «وريث العنقاء: الفصل الذهبي»',
      host: 'عاصم زاهر',
      category: 'حفل توقيع وبث مسرحي',
      startsAt: 'غداً — 9:00 مساءً بتوقيت مكة',
      seatsTotal: 500,
      seatsTaken: 412,
      description: 'لقاء مباشر وقراءة تمثيلية للفصل الجديد مع سحب تذاكر VIP وجوائز عملات عاصم.',
    },
    {
      id: 'evt2',
      title: 'مهرجان الشعر والفانتازيا العربية الكبرى',
      host: 'أبو سفير آل زاهر',
      category: 'مناظرة ومسابقات',
      startsAt: 'الجمعة — 8:30 مساءً',
      seatsTotal: 800,
      seatsTaken: 645,
      description: 'مشاركات حية من أفضل المؤلفين والشعراء في المنصة مع شهادات حضور رقمية.',
    },
  ],
  claimedTicketIds: [],
  clips: [
    {
      id: 'clip1',
      title: 'لحظة انتصار تحدي المعرفة في البث المباشر',
      durationSec: 28,
      startSec: 120,
      endSec: 148,
      caption: 'أجمل نقاش أدبي في سهرة الخميس!',
      style: 'سينمائي مع ترجمة تلقائية',
      createdAt: Date.now() - 86400000,
    },
  ],
  guilds: [
    {
      id: 'g-phoenix',
      name: 'قبيلة فرسان العنقاء',
      motto: 'نقرأ لنرتقي، ونكتب لنصنع أثراً لا يزول',
      emblem: '🦅',
      membersCount: 148,
      weeklyPoints: 9420,
      weeklyChallenge: 'إكمال 50 فصل قراءة وتبادل 20 اقتباساً',
      messages: [
        { id: 'gm1', author: 'عاصم زاهر', text: 'أهلاً بجميع الأبطال في تحدي الأسبوع الجديد!', time: 'منذ ساعة' },
        { id: 'gm2', author: 'سارة النجدي', text: 'أنهيتُ قراءة الفصل السادس للتو، مذهل!', time: 'منذ 25 دقيقة' },
      ],
    },
    {
      id: 'g-astronomers',
      name: 'عائلة مبدعي الخيال العلمي',
      motto: 'حدودنا ما بعد المجرات',
      emblem: '🪐',
      membersCount: 96,
      weeklyPoints: 7850,
      weeklyChallenge: 'كتابة 15 مراجعة وتصور عالم مستقبلي',
      messages: [
        { id: 'gm3', author: 'طارق الشهاب', text: 'شاركوا أفكاركم حول السفر عبر الزمن في المسابقة!', time: 'منذ ساعتين' },
      ],
    },
  ],
  joinedGuildId: 'g-phoenix',
  podcasts: [
    {
      id: 'pod1',
      title: 'أسرار بناء العوالم الخيالية في الرواية العربية',
      host: 'عاصم زاهر',
      durationSec: 1840,
      description: 'حلقة متكاملة حول رسم الخرائط وبناء القواعد الفيزيائية والاجتماعية للروايات.',
      cachedOffline: true,
      chapters: [
        { timeSec: 0, label: 'مقدمة الحلقة وفكرة العالم' },
        { timeSec: 320, label: 'تصميم الخرائط والجغرافيا' },
        { timeSec: 890, label: 'بناء دوافع الشخصيات واللغة' },
        { timeSec: 1420, label: 'أسئلة الجمهور والختام' },
      ],
    },
    {
      id: 'pod2',
      title: 'ليلة الفلسفة وعلم النفس في السرد الحديث',
      host: 'د. فيصل المرزوقي',
      durationSec: 1420,
      description: 'كيف تحول الصراع الداخلي للبطل إلى مشاهد درامية لا تُنسى.',
      cachedOffline: false,
      chapters: [
        { timeSec: 0, label: 'تمهيد: الصراع الداخلي' },
        { timeSec: 460, label: 'نماذج كلاسيكية ومعاصرة' },
        { timeSec: 980, label: 'تمارين تطبيقية للكتّاب' },
      ],
    },
  ],
  connectedTwinIds: [],
  tournaments: [
    {
      id: 't1',
      title: 'بطولة الربيع للخيال العلمي والملحمة',
      theme: 'اكتب بداية فصلٍ تدور أحداثه حول اكتشاف بوابة تحت البحر',
      prizeCoins: 5000,
      deadlineLabel: 'ينتهي بعد 6 أيام',
      entries: [
        {
          id: 'e1',
          author: 'سارة النجدي',
          title: 'أنوار الأعماق السبعة',
          excerpt: 'لم يكن الصدى تحت المرجان صوت تيارٍ مائي، بل نبض مدينةٍ ترفض الغرق...',
          votes: 42,
          judgeScore: 94,
        },
        {
          id: 'e2',
          author: 'ليث العتيبي',
          title: 'غواصة الميثاق الأول',
          excerpt: 'أضاءت المصابيح الكشافة بوابةً نحاسية منقوشة بحروفٍ أقدم من التاريخ...',
          votes: 35,
          judgeScore: 90,
        },
      ],
    },
  ],
  votedEntryIds: [],
  cachedBookTitles: [],
  pendingSyncOps: [],
  coverDraft: {
    title: 'عنوان كتابك',
    author: 'اسم الكاتب',
    subtitle: 'وصف مختصر',
    bgHex: '#0b1437',
    accentHex: '#fbbf24',
  },
  verificationStatus: 'verified',
  verificationNotes: 'حساب موثّق بنجمة منصة عاصم',
  timeCapsules: [
    {
      id: 'cap-1',
      title: 'رسالتي لنفسي بعد إنجاز 50 كتاباً',
      author: 'عاصم زاهر',
      message: 'لا تتوقف عن الشغف؛ كل صفحة تقرؤها تبني عالماً كاملاً من الإلهام والوعي.',
      unlockAtMs: Date.now() - 10000,
      createdAtMs: Date.now() - 86400000 * 30,
      privacy: 'public',
      revealed: false,
    },
    {
      id: 'cap-2',
      title: 'وعد القراءة لعام 2027',
      author: 'نادي قراء النجوم',
      message: 'ميثاق أدبي لإنهاء ثلاثية الفانتازيا العربية وكتابة مراجعة شاملة لكل فصل.',
      unlockAtMs: Date.now() + 86400000 * 14,
      createdAtMs: Date.now() - 86400000,
      privacy: 'public',
      revealed: false,
    },
  ],
  comicPanelsDraft: [
    {
      id: 'cp1',
      sceneTitle: 'بوابة القلعة',
      bgHex: '#0f172a',
      characterEmoji: '⚔️',
      speaker: 'آسر',
      bubbleText: 'هل هذه حقاً مخطوطة العنقاء الضائعة؟',
      narrationText: 'عند غروب الشمس القرمزي فوق الأسوار...',
      sfxText: 'ووش!',
    },
    {
      id: 'cp2',
      sceneTitle: 'اكتشاف السر',
      bgHex: '#1e1b4b',
      characterEmoji: '🔮',
      speaker: 'ليان',
      bubbleText: 'نعم! والحروف تتوهج كلما اقتربنا من النجم!',
      narrationText: 'تتفتح البوابة بنور ذهبي ساحر...',
      sfxText: 'بريق ✨',
    },
    {
      id: 'cp3',
      sceneTitle: 'التحالف',
      bgHex: '#042f2e',
      characterEmoji: '🦅',
      speaker: 'حارس النور',
      bubbleText: 'أهلاً بأبطال الحكمة في الأرشيف الأبدي.',
      narrationText: 'بداية الفصل الجديد للمملكة.',
      sfxText: 'رعد!',
    },
    {
      id: 'cp4',
      sceneTitle: 'الانطلاق',
      bgHex: '#3b0764',
      characterEmoji: '🚀',
      speaker: 'الجميع',
      bubbleText: 'لنكتب أسطورتنا بأيدينا الآن!',
      narrationText: 'يتبع في العدد القادم...',
      sfxText: 'انطلاق!',
    },
  ],
  savedComics: [],
  courtTrials: [
    {
      id: 'trial-1',
      characterName: 'آسر بن زاهر',
      novelTitle: 'وريث العنقاء: رمح الثأر',
      charge: 'إخفاء سر الخريطة النجمية عن مجلس الحكماء لثلاثة أيام',
      prosecutionCount: 38,
      defenseCount: 64,
      arguments: [
        {
          id: 'arg-1',
          side: 'defense',
          author: 'سارة النجدي',
          text: 'فعل ذلك لحماية الأكاديمية من الجواسيس حتى فك الشيفرة بأمان.',
          votes: 19,
        },
        {
          id: 'arg-2',
          side: 'prosecution',
          author: 'طارق الشهاب',
          text: 'الميثاق يُلزم كل فارس بإبلاغ المجلس فوراً بأي مخطوطة أثرية.',
          votes: 11,
        },
      ],
    },
    {
      id: 'trial-2',
      characterName: 'راكان الصامت',
      novelTitle: 'أسرار الأبراج السبعة',
      charge: 'ترك بوابة الرياح مفتوحة لعبور القوافل التائهة',
      prosecutionCount: 22,
      defenseCount: 51,
      arguments: [
        {
          id: 'arg-3',
          side: 'defense',
          author: 'د. فيصل المرزوقي',
          text: 'إنقاذ الأرواح في العاصفة الرملية أسمى من القواعد الشكلية.',
          votes: 24,
        },
      ],
    },
  ],
  votedTrialIds: [],
  votedArgumentIds: [],
  radioChatMessages: [
    { id: 'rc1', author: 'عاصم زاهر', text: 'مرحباً بكم في إذاعة منصة عاصم الأدبية على مدار الساعة!', time: 'الآن' },
    { id: 'rc2', author: 'ليان القحطاني', text: 'الأجواء الصوتية في قناة سكون الليل تساعد جداً على القراءة.', time: 'منذ دقيقتين' },
  ],
  radioMicQueue: ['سارة النجدي', 'ليث العتيبي'],
  gardenTreesCount: 3,
  gardenTotalFocusMinutes: 75,
  flashcards: [
    { id: 'fc1', ar: 'المخطوطة الأثرية', translated: 'Ancient Manuscript', lang: 'en', phonetic: 'أينشنت مانيوسكربت', mastered: false },
    { id: 'fc2', ar: 'نجم الفجر', translated: 'Dawn Star', lang: 'en', phonetic: 'دون ستار', mastered: true },
    { id: 'fc3', ar: 'مملكة الحكمة', translated: 'Royaume de la Sagesse', lang: 'fr', phonetic: 'روايوم دو لا ساجيس', mastered: false },
  ],
  treasureStages: [
    {
      id: 'tr1',
      title: 'المرحلة 1: سر القيصر الأدبي',
      clue: 'اقرأ بداية الكلمة المخفية: كل حرف تم تقديمه خطوة واحدة للأمام في الترتيب الألفبائي... أو أجب عن اللغز الكلاسيكي:',
      cipherPrompt: 'أنا شيء يحتوي على مدن بلا بيوت، وغابات بلا أشجار، وبحار بلا ماء، وتأخذني في حقيبة الكتب... فمن أنا؟',
      hint: 'تُفتح قبل بداية كل رواية فانتازيا لمعرفة القارات والأقاليم (كلمة من 5 حروف تبدأ بحرف خ).',
      answer: 'خريطة',
      rewardCoins: 60,
    },
    {
      id: 'tr2',
      title: 'المرحلة 2: شيفرة المكتبة المعلقة',
      clue: 'فكّ الشيفرة المعكوسة التالية لتكتشف الكنز:',
      cipherPrompt: 'اقلب حروف الكلمة: «ة ـ و ـ ط ـ خ ـ م» لتصل إلى أقدم وثيقة في القلعة.',
      hint: 'مكتوبة بخط اليد في العصور القديمة (6 أحرف: مـ...).',
      answer: 'مخطوطة',
      rewardCoins: 80,
    },
    {
      id: 'tr3',
      title: 'المرحلة 3: نجمة السماء السابعة',
      clue: 'لغز طائر الأسطورة الذي يرمز لتجدد المعرفة في المنصة:',
      cipherPrompt: 'طائر خرافي يبعث من الرماد الذهبي ويحمل اسمه أعظم روايات عاصم...',
      hint: 'الاسم الكامل للطائر الأسطوري: الـ...',
      answer: 'عنقاء',
      rewardCoins: 100,
    },
    {
      id: 'tr4',
      title: 'المرحلة 4: مفتاح الأرشيف الأعظم',
      clue: 'أكمل المقولة الشهيرة في منصة عاصم:',
      cipherPrompt: 'أفضل صديق لا يخونك، يأخذك إلى ألف عالم وأنت في مكانك... ما هو؟',
      hint: 'كلمة من 4 حروف: كـ...',
      answer: 'كتاب',
      rewardCoins: 120,
    },
  ],
  solvedTreasureIds: [],
  settings: DEFAULT_UNIVERSE_SETTINGS,
};

const STORAGE_KEY = 'assem_universe_hub_v1';

export function loadUniverseHubState(): UniverseHubState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_UNIVERSE_STATE;
    const parsed = JSON.parse(raw) as Partial<UniverseHubState>;
    return {
      ...INITIAL_UNIVERSE_STATE,
      ...parsed,
      timeCapsules: Array.isArray(parsed.timeCapsules) ? parsed.timeCapsules : INITIAL_UNIVERSE_STATE.timeCapsules,
      comicPanelsDraft: Array.isArray(parsed.comicPanelsDraft) && parsed.comicPanelsDraft.length > 0
        ? parsed.comicPanelsDraft
        : INITIAL_UNIVERSE_STATE.comicPanelsDraft,
      savedComics: Array.isArray(parsed.savedComics) ? parsed.savedComics : INITIAL_UNIVERSE_STATE.savedComics,
      courtTrials: Array.isArray(parsed.courtTrials) && parsed.courtTrials.length > 0
        ? parsed.courtTrials
        : INITIAL_UNIVERSE_STATE.courtTrials,
      votedTrialIds: Array.isArray(parsed.votedTrialIds) ? parsed.votedTrialIds : [],
      votedArgumentIds: Array.isArray(parsed.votedArgumentIds) ? parsed.votedArgumentIds : [],
      radioChatMessages: Array.isArray(parsed.radioChatMessages) ? parsed.radioChatMessages : INITIAL_UNIVERSE_STATE.radioChatMessages,
      radioMicQueue: Array.isArray(parsed.radioMicQueue) ? parsed.radioMicQueue : INITIAL_UNIVERSE_STATE.radioMicQueue,
      gardenTreesCount: typeof parsed.gardenTreesCount === 'number' ? parsed.gardenTreesCount : INITIAL_UNIVERSE_STATE.gardenTreesCount,
      gardenTotalFocusMinutes: typeof parsed.gardenTotalFocusMinutes === 'number' ? parsed.gardenTotalFocusMinutes : INITIAL_UNIVERSE_STATE.gardenTotalFocusMinutes,
      flashcards: Array.isArray(parsed.flashcards) ? parsed.flashcards : INITIAL_UNIVERSE_STATE.flashcards,
      treasureStages: Array.isArray(parsed.treasureStages) && parsed.treasureStages.length > 0
        ? parsed.treasureStages
        : INITIAL_UNIVERSE_STATE.treasureStages,
      solvedTreasureIds: Array.isArray(parsed.solvedTreasureIds) ? parsed.solvedTreasureIds : [],
      settings: {
        ...DEFAULT_UNIVERSE_SETTINGS,
        ...(parsed.settings || {}),
      },
    };
  } catch {
    return INITIAL_UNIVERSE_STATE;
  }
}

export function saveUniverseHubState(state: UniverseHubState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota overflow
  }
}
