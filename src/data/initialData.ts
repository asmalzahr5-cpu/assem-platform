import type {
  AppMessage,
  AppNotification,
  AppSettings,
  MediaFileItem,
  Novel,
  SocialPost,
} from '../types';

export const INITIAL_NOVELS: Novel[] = [
  {
    id: 'warith-al-anqa',
    title: 'وريث العنقاء',
    author: 'عاصم زاهر',
    gradeLabel: 'الصف الأول • أدب وسرد متسلسل',
    tagline: 'الأدب ليس شيء يُقال',
    coverTheme: 'phoenix',
    chapters: [
      {
        id: 'phoenix-ch-1',
        number: 1,
        title: 'الفصل الأول: رماد المدار السابع',
        readMinutes: 6,
        content: [
          'في الليلة التي اشتعل فيها الأفق فوق أبراج السماء، لم يكن الضوء القادم من الشرق مجرد شفق عابر، بل كان انعكاساً لأول نبضة أيقظت جمر العنقاء الخامد منذ ألف عام.',
          'وقف «ريّان» على حافة الجسر المعلق بين الجزيرتين، يراقب انعكاس النيازك على زجاج المدينة الذهبية. كان يعلم أن الوثيقة المختومة التي ورثها عن جده ليست مجرد مخطوطة أدبية، بل خريطة للعبور نحو العوالم المتصلة.',
          'همس لنفسه وهو يفتح الصفحة الأولى: «الأدب ليس شيء يُقال ليُنسى، بل شعلة تُسلَّم من جيلٍ إلى جيل حين تنطفئ المصابيح». وما إن لامست أصابعه الحبر المذهب حتى ارتفعت خيوط من الشرر الهادئ، كأن الحروف نفسها تتنفس.',
          'في البعيد، بدأت الحلقات المدارية حول الكوكب تدور بسرعة مضاعفة، معلنةً بدء الرحلة التي ستغير ملامح المملكة كلها.'
        ]
      },
      {
        id: 'phoenix-ch-2',
        number: 2,
        title: 'الفصل الثاني: بوابة المكتبة المضيئة',
        readMinutes: 7,
        content: [
          'قادته الخطوات إلى قلب المكتبة العليا، حيث تطفو الكتب المفتوحة فوق منصات من الضوء الأزرق والبنفسجي، وكل كتاب يروي زمناً لم يكتبه المؤرخون بعد.',
          'اقترب أمين المكتبة العجوز بخطى وئيدة، ونظر إلى الختم المتوهج على صدر الشاب قائلاً: «لقد انتظرتك الرفوف طويلاً يا وريث العنقاء. الفصول القادمة لا تُقرأ بالعين وحدها، بل بالثبات عند مواجهة الحقيقة».',
          'فتح ريّان المجلد الثاني، فإذا بصوت الريح يحكي له قصة المدن العائمة، وكيف بنتها العقول الحالمة قبل أن تفرقها العواصف المغناطيسية.'
        ]
      },
      {
        id: 'phoenix-ch-3',
        number: 3,
        title: 'الفصل الثالث: جناح النور والعاصفة',
        readMinutes: 8,
        content: [
          'لم تكن المواجهة عند البرج الشمالي بالسلاح وحده؛ بل كانت اختباراً لذاكرة المدينة بأسرها. كل كلمة تُقرأ بصوت واثق كانت تعيد ترميم جسرٍ منهار أو تضيء منارةً خافتة.',
          'ومع ارتفاع جناحي العنقاء الذهبيين في سماء الليل، أدرك الجميع أن الكلمة الصادقة أقوى من أي درع معدني، وأن الفجر الجديد قد بدأ بالفعل.'
        ]
      }
    ]
  },
  {
    id: 'asrar-al-kawn',
    title: 'أسرار الكون',
    author: 'عاصم زاهر',
    gradeLabel: 'الصف الثاني • خيال علمي وتأمل',
    tagline: 'بين النجوم تسكن الحكايات التي تنتظر من يقرؤها',
    coverTheme: 'cosmos',
    chapters: [
      {
        id: 'cosmos-ch-1',
        number: 1,
        title: 'الفصل الأول: همس المجرة الحلزونية',
        readMinutes: 5,
        content: [
          'حين تتأمل السماء من أعلى مرصد في المدينة الفضائية، تكتشف أن الصمت الكوني ليس فراغاً؛ إنه موسيقى هادئة من الإشارات الضوئية التي عبرت ملايين السنوات الضوئية لتصل إلينا.',
          'بدأت الدكتورة «ليان» تسجيل الترددات البنفسجية القادمة من السديم البعيد، لتكتشف أن النبضات تتكرر بإيقاع يشبه القصائد العربية القديمة.'
        ]
      },
      {
        id: 'cosmos-ch-2',
        number: 2,
        title: 'الفصل الثاني: جسر الضوء الأزرق',
        readMinutes: 6,
        content: [
          'عبرت المركبة المدارية الأولى نطاق الكويكبات المضيئة، حاملةً معها مكتبة رقمية كاملة تحفظ ذاكرة الأرض وأحلام ساكنيها.',
          'وفي لحظة التحام المسارين، انفتح أمامهم أفق لا نهائي من النجوم الزرقاء والذهبية.'
        ]
      }
    ]
  },
  {
    id: 'rihlat-al-amal',
    title: 'رحلة الأمل',
    author: 'عاصم زاهر',
    gradeLabel: 'الصف الثالث • سرد إنساني ملهم',
    tagline: 'كل شجرة عظيمة بدأت ببذرة وثقت بالضوء',
    coverTheme: 'hope',
    chapters: [
      {
        id: 'hope-ch-1',
        number: 1,
        title: 'الفصل الأول: تحت الشجرة الذهبية',
        readMinutes: 5,
        content: [
          'عند سفح الهضبة الخضراء، حيث تلتقي خيوط الشمس بأوراق الشجرة العتيقة، اعتاد أهل القرية أن يجتمعوا في المساء لسماع الحكايات التي تزرع الأمل في القلوب.',
          'كانت «سلمى» تحمل دفترها الصغير، وتدوّن فيه كل جملة تبعث الدفء، لتصنع منه كتاباً يرافق المسافرين في لياليهم الطويلة.'
        ]
      },
      {
        id: 'hope-ch-2',
        number: 2,
        title: 'الفصل الثاني: طريق الغد المزدهر',
        readMinutes: 6,
        content: [
          'بعد سنوات من العمل والمثابرة، أصبحت الحكايات الصغيرة منارةً للجميع، وتأكدت سلمى أن البدايات المتواضعة قادرة دائماً على صنع عالم مزدهر وواسع.'
        ]
      }
    ]
  },
  {
    id: 'haris-al-bawaba',
    title: 'حارس البوابة الزرقاء',
    author: 'عاصم زاهر',
    gradeLabel: 'الصف الرابع • مغامرات ومستقبل',
    tagline: 'ما وراء الأفق المضيء تبدأ القصة الحقيقية',
    coverTheme: 'portal',
    chapters: [
      {
        id: 'portal-ch-1',
        number: 1,
        title: 'الفصل الأول: مفتاح المدار الأعلى',
        readMinutes: 5,
        content: [
          'عند البوابة الزرقاء المطلة على الجزر العائمة، كان الحارس يراقب وصول السفن الضوئية المحملة بالمخطوطات والرسائل القادمة من كل أرجاء العالم المزدهر.'
        ]
      }
    ]
  }
];

export const INITIAL_POSTS: SocialPost[] = [];

export const INITIAL_FILES: MediaFileItem[] = [];

export const INITIAL_NOTIFICATIONS: AppNotification[] = [];

export const INITIAL_MESSAGES: AppMessage[] = [];

export const INITIAL_FRIEND_REQUESTS: import('../types').FriendRequest[] = [
  {
    id: 'freq-asem-zaher',
    senderId: 'asem-creator-uid',
    senderName: 'عاصم حسن زاهر',
    senderPhoto: '',
    senderBio: 'مؤلف ثلاثية وريث العنقاء ومبتكر منصة عاصم',
    recipientId: '',
    status: 'pending',
    createdAtMs: Date.now() - 3600000 * 2,
    note: 'أهلاً بك في منصتي الخاصة! يسعدني التواصل معك ومشاركة إبداعاتنا.',
  },
  {
    id: 'freq-salma',
    senderId: 'salma-qahtani-uid',
    senderName: 'سلمى القحطاني',
    senderPhoto: '',
    senderBio: 'باحثة وكاتبة في التاريخ والآثار اليمنية والعربية',
    recipientId: '',
    status: 'pending',
    createdAtMs: Date.now() - 3600000 * 5,
    note: 'قرأت مراجعتك للرواية وأتطلع لمتابعة منشوراتك الأدبية.',
  },
  {
    id: 'freq-tariq',
    senderId: 'tariq-mansoori-uid',
    senderName: 'طارق المنصوري',
    senderPhoto: '',
    senderBio: 'كاتب خيال علمي ومحب لأسرار الفلك والمجرات',
    recipientId: '',
    status: 'pending',
    createdAtMs: Date.now() - 3600000 * 24,
    note: 'مرحباً، أود إضافتك لمناقشة أفكار رواية بوابة أندروميدا.',
  },
];

export const INITIAL_MESSAGE_REQUESTS: import('../types').MessageRequest[] = [
  {
    id: 'mreq-nour',
    senderId: 'nour-damascus-uid',
    senderName: 'نور الهدى الدمشقي',
    senderPhoto: '',
    recipientId: '',
    previewText: 'السلام عليكم ورحمة الله، هل يمكنني استشارتك حول تصميم غلاف الرواية الجديدة؟',
    status: 'pending',
    createdAtMs: Date.now() - 3600000 * 3,
  },
  {
    id: 'mreq-marwan',
    senderId: 'marwan-yamani-uid',
    senderName: 'مروان اليماني',
    senderPhoto: '',
    recipientId: '',
    previewText: 'مرحباً أخي الكريم، أعجبني منشورك الأخير عن جبال حجة وأود التعاون معك.',
    status: 'pending',
    createdAtMs: Date.now() - 3600000 * 12,
  },
];

export const DEFAULT_SETTINGS: AppSettings = {
  flightSpeed: 'slow',
  glowIntensity: 94,
  starsEnabled: true,
  ambientSound: false,
  cosmicTheme: 'cosmic-classic',
  interfaceLayout: 'cosmic',
  towerDensity: 'high',
  readerFontSize: 19,
  readerTheme: 'cosmic',
  readerLineHeight: 1.9,
  readerFontFamily: 'cairo',
  userName: 'عاصم',
  onlineStatus: 'متصل الآن',
  isAuthenticated: false,
  contactType: 'email',
  contactValue: '',
  bio: 'قارئ ومبدع في عالم السرد',
  role: 'قارئ وكاتب',
  favoriteGenre: 'الخيال والفانتازيا',
  showCrown: true,
  showOnlineStatus: true,
  readReceiptsEnabled: true,
  allowIncomingCalls: 'all',
  discoverableInDirectory: true,
  chatNotifications: true,
  soundAlerts: true,
  communityNotifications: true,
  notificationSound: 'cosmic-chime',
  communitySound: 'aurora-drop',
  callRingtone: 'galactic-symphony',
  alertVolume: 80,
  ringtoneLoop: true,
  dialToneEnabled: true,
  uiSoundsEnabled: false,
  enterToSend: true,
  chatFontSize: 14,
  videoQuality: 'high',
  echoCancellation: true,
  noiseSuppression: true,
  autoEnableCamera: true,
  preferredMicId: '',
  preferredCamId: '',
  // Enhanced Calls Settings
  callResolution: '1080p',
  callFrameRate: '60fps',
  callNoiseCancellationAi: true,
  callVirtualBackgroundBlur: false,
  callDataSaver: false,
  callMicGainBoost: true,
  // Enhanced Notifications Settings
  pushNotificationsEnabled: true,
  novelUpdatesNotification: true,
  friendRequestsNotification: true,
  messagePreviewOnLock: true,
  vibrationPattern: 'default',
  dndModeEnabled: false,
  // Menu Smoothness & Performance Settings
  menuAnimationSpeed: 'fast',
  menuHardwareAcceleration: true,
  menuGlowIntensity: 'vibrant',
  menuBackdropBlur: 'light',
  menuHapticFeedback: true,
  menuOpenCloseSound: true,
  // App Lock & Biometrics Security Settings
  appLockEnabled: false,
  appLockMethod: 'pin',
  appLockPin: '1234',
  appLockPattern: [0, 1, 2, 4, 6, 7, 8],
  appLockBiometricsAllowed: true,
  appLockAutoTimer: 'immediate',
  appLockBiometricEnrolled: false,
  appLockFaceEnrolled: false,
  appLockFaceSensitivity: 'balanced',
  appLockSecurityQuestion: 'ما اسم مدينتك المفضلة؟',
  appLockSecurityAnswer: 'القدس',
  appLockTheme: 'aurora',
  appLockGreetingText: 'أهلاً بك يا عاصم',
  appLockCustomQuote: 'الأدب ليس شيء يُقال، بل شعلة تُسلَّم من جيلٍ إلى جيل.',
  appLockShowClock: true,
  appLockAutoPromptBiometric: true,
  appLockScrambleKeypad: false,
  appLockInvisiblePattern: false,
  appLockSoundEnabled: true,
  appLockHapticEnabled: true,
  appLockMaxAttempts: 5,
  appLockLockoutSeconds: 30,
  appLockIntruderSelfieEnabled: false,
  appLockStealthBlur: true,
  menuPanelsLockedStatic: true,
  // Comprehensive Keyboard & Viewport Settings
  keyboardMode: 'floating-window',
  preventLayoutResizeOnKeyboard: true,
  floatingKeyboardSound: true,
  floatingKeyboardHaptic: true,
  // Comprehensive Assem Browser Settings
  browserDefaultEngine: 'assem-ai',
  browserRecordHistory: true,
  browserFloatingWindow: false,
  browserAutoSummarize: true,
  browserSafeSearch: true,
  // Comprehensive Social, Friend & Message Requests Settings
  whoCanSendFriendRequests: 'everyone',
  messageRequestsEnabled: true,
  autoAcceptFriendRequests: false,
  // Comprehensive Reader & Library Settings
  readerAutoSave: true,
  readerNightModeFilter: false,
  readerFocusGuide: false,
  readerAutoScrollSpeed: 0,
  readerPageTransition: 'fade',
  readerReadingGoalMinutes: 30,
  // Comprehensive AI & Creative Settings
  aiAutoReply: false,
  aiResponseSpeed: 'fast',
  aiTone: 'literary',
  aiDefaultModel: 'gemini-4-hydrogen',
  aiDefaultThinking: 'medium',
  aiAutoWebSearch: true,
  aiAutoSaveSql: false,
  aiDefaultVoice: 'Zephyr',
  aiDefaultTranslateLang: 'en',
  scene3dDefaultMood: 'cosmic-dawn',
  scene3dAutoRotate: true,
  // Comprehensive Media & Storage Settings
  autoPlayVideos: true,
  mediaUploadCompression: true,
  mediaCompressionQuality: 84,
  autoSaveCreationsToVault: false,
  // Detailed Appearance & Cosmic 3D Settings
  accentPalette: 'cyan-gold',
  starSpeedMultiplier: 1.0,
  glassOpacity: 95,
  panelTilt3d: true,
  borderGlowStyle: 'neon',
  // Quiet Hours & Time Formatting
  quietHoursEnabled: false,
  quietHoursStart: '23:00',
  quietHoursEnd: '07:00',
  timeFormat24h: false,
  // Accessibility & Visual Comfort
  uiScalePercent: 100,
  highContrastMode: false,
  calmMotionMode: false,
  warmSepiaPercent: 0,
  arabicNumerals: false,
};
