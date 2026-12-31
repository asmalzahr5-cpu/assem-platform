export type PanelId =
  | 'sidebar'
  | 'novels'
  | 'social'
  | 'library'
  | 'photos'
  | 'videos'
  | 'vidmate'
  | 'creative'
  | 'scene3d'
  | 'oasis'
  | 'chat'
  | 'files'
  | 'settings'
  | 'help'
  | 'voice'
  | 'video'
  | 'support'
  | 'notifications'
  | 'messages'
  | 'mega_hub';

export type PostPrivacy = 'public' | 'friends' | 'only_me';

export type InterfaceLayout =
  | 'cosmic'
  | 'facebook'
  | 'whatsapp'
  | 'hex_float'
  | 'orbit_solar'
  | 'bubble_cloud'
  | 'bento_glass'
  | 'radial_fan'
  | 'metro_tiles'
  | 'pyramid_3d'
  | 'cyber_grid'
  | 'wave_ribbon'
  | 'cards_fan'
  | 'spiral_galaxy';

export type NotificationSoundId =
  | 'cosmic-chime'
  | 'crystal-bell'
  | 'aurora-drop'
  | 'neon-pulse'
  | 'royal-harp'
  | 'star-spark'
  | 'cyber-ping'
  | 'soft-whisper'
  | 'emerald-drop'
  | 'phoenix-trill'
  | 'velvet-ding'
  | 'prism-pop'
  | 'oud-pluck'
  | 'nay-breath'
  | 'qanun-flick'
  | 'desert-wind'
  | 'rain-glass'
  | 'zen-bowl'
  | 'silver-flute'
  | 'marimba-tap'
  | 'piano-twinkle'
  | 'synth-blip'
  | 'retro-coin'
  | 'laser-snap'
  | 'bubble-rise'
  | 'double-knock'
  | 'amber-glow'
  | 'moon-echo'
  | 'sonar-ping'
  | 'comet-zip'
  | 'dawn-chime'
  | 'night-owl'
  | 'diamond-note'
  | 'gentle-breeze';

export type CallRingtoneId =
  | 'galactic-symphony'
  | 'royal-horizon'
  | 'neon-orbit'
  | 'golden-harp'
  | 'crystal-cascade'
  | 'classic-ring'
  | 'oriental-oud'
  | 'andalusian-breeze'
  | 'arabian-nights'
  | 'desert-mirage'
  | 'phoenix-rising'
  | 'aurora-waltz'
  | 'velvet-piano'
  | 'midnight-jazz'
  | 'sunrise-bells'
  | 'prism-wave'
  | 'cyber-march'
  | 'retro-phone'
  | 'digital-trill'
  | 'space-odyssey'
  | 'diamond-echo'
  | 'emerald-chimes'
  | 'starlight-dance'
  | 'royal-fanfare'
  | 'ocean-pulse'
  | 'calm-guitar'
  | 'mystic-flute'
  | 'soft-lullaby'
  | 'cosmic-tempo'
  | 'amber-sunrise'
  | 'sapphire-drop'
  | 'grand-finale';

export type ReaderThemeId = 'cosmic' | 'obsidian' | 'parchment' | 'emerald';
export type ReaderFontFamilyId = 'cairo' | 'amiri' | 'tajawal';

export interface PanelRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface Chapter {
  id: string;
  number: number;
  title: string;
  readMinutes: number;
  content: string[];
}

export type CoverTheme = 'phoenix' | 'cosmos' | 'hope' | 'portal';

export interface NovelComment {
  id: string;
  novelId: string;
  authorId: string;
  authorName: string;
  authorPhoto?: string;
  text: string;
  createdAtMs: number;
}

export interface Novel {
  id: string;
  title: string;
  author: string;
  authorId?: string;
  gradeLabel: string;
  tagline: string;
  coverTheme: CoverTheme;
  chapters: Chapter[];
  isCustom?: boolean;
  isPublished?: boolean;
  publishedAtMs?: number;
  commentsCount?: number;
  sourceNovelId?: string;
  isPdf?: boolean;
  pdfBlobKey?: string;
  pdfFileName?: string;
}

export type PostReactionType = 'like' | 'love' | 'wow' | 'haha' | 'support' | 'inspire';

export interface PostComment {
  id: string;
  authorId?: string;
  author: string;
  authorPhoto?: string;
  verified?: boolean;
  timeLabel: string;
  text: string;
  replyToId?: string;
  replyToAuthor?: string;
  replyToSnippet?: string;
  likesCount?: number;
  likedByIds?: string[];
  pinned?: boolean;
  editedAt?: number;
  createdAtMs?: number;
}

export interface PostPollOption {
  id: string;
  label: string;
  votes: number;
}

export interface PostQuoteSnapshot {
  postId: string;
  author: string;
  content: string;
  category: string;
}

export interface PostCreateExtras {
  postBgTheme?: string;
  feelingMood?: string;
  quotedPost?: PostQuoteSnapshot;
  linkedNovelId?: string;
  linkedNovelTitle?: string;
  audioNoteUrl?: string;
  audioDurationSec?: number;
  hasSpoiler?: boolean;
  threadParts?: string[];
}

export interface SocialPost {
  id: string;
  authorId?: string;
  author: string;
  authorPhoto?: string;
  verified: boolean;
  timestamp: string;
  createdAtMs?: number;
  content: string;
  category: string;
  privacy?: PostPrivacy;
  editedAt?: number;
  sharesCount?: number;
  commentsCount?: number;
  reactionsSummary?: Partial<Record<PostReactionType, number>>;
  myReaction?: PostReactionType | null;
  lastReactionBy?: string;
  lastReactionEmoji?: string;
  lastCommentAuthor?: string;
  lastCommentText?: string;
  lastCommentAt?: number;
  pollOptions?: PostPollOption[];
  pollTotalVotes?: number;
  pollVoters?: Record<string, string>;
  isPinned?: boolean;
  hashtags?: string[];
  mentions?: string[];
  postBgTheme?: string;
  feelingMood?: string;
  quotedPost?: PostQuoteSnapshot;
  linkedNovelId?: string;
  linkedNovelTitle?: string;
  audioNoteUrl?: string;
  audioDurationSec?: number;
  hasSpoiler?: boolean;
  threadParts?: string[];
  mediaType?: 'image' | 'video' | 'pdf';
  mediaUrl?: string;
  mediaPosterUrl?: string;
  mediaName?: string;
  mediaMimeType?: string;
  mediaChunkCount?: number;
  mediaSizeBytes?: number;
  hasLocalBlob?: boolean;
  views: number;
  likes: number;
  likedByMe: boolean;
  comments: PostComment[];
}

export interface MediaFileItem {
  id: string;
  name: string;
  type: 'book' | 'audio' | 'image' | 'video' | 'doc' | 'pdf';
  sizeLabel: string;
  uploadedAt: string;
  previewText?: string;
  mediaUrl?: string;
  mediaPosterUrl?: string;
  pdfBlobKey?: string;
  blobKey?: string;
  mimeType?: string;
}

export interface SavedAccountProfile {
  slotId: string;
  uid: string;
  displayName: string;
  contactType: 'email' | 'phone';
  contactValue: string;
  photoUrl?: string;
  role?: string;
  showCrown?: boolean;
  onlineStatus?: string;
  lastUsedAt: number;
}

export interface AppNotification {
  id: string;
  title: string;
  detail: string;
  time: string;
  read: boolean;
  type?: 'like' | 'reaction' | 'comment' | 'reply' | 'comment_like' | 'share' | 'mention' | 'follow' | 'live' | 'system';
  postId?: string;
  senderId?: string;
  senderName?: string;
  senderPhoto?: string;
  createdAtMs?: number;
}

export interface AppMessage {
  id: string;
  sender: string;
  preview: string;
  time: string;
  unread: boolean;
}

export interface RegisteredUser {
  uid: string;
  displayName: string;
  bio: string;
  role: string;
  favoriteGenre: string;
  photoDataUrl?: string;
  showCrown: boolean;
  onlineStatus: string;
  isOnline: boolean;
  discoverable: boolean;
  allowIncomingCalls: 'all' | 'chats' | 'none';
  readReceiptsEnabled: boolean;
  lastSeenMs?: number;
}

export type MessageStatus = 'sent' | 'delivered' | 'read';

export interface DirectChatThread {
  chatId: string;
  userA: string;
  userB: string;
  userAName: string;
  userBName: string;
  userAPhoto?: string;
  userBPhoto?: string;
  lastMessageText: string;
  lastMessageSenderId: string;
  lastMessageStatus: MessageStatus;
  unreadForA: number;
  unreadForB: number;
  updatedAtMs: number;
  friendRequestStatus?: 'none' | 'pending' | 'accepted' | 'rejected';
  friendRequestSenderId?: string;
  messageRequestStatus?: 'none' | 'pending' | 'accepted' | 'rejected';
  messageRequestSenderId?: string;
  typingBy?: Record<string, { state: 'typing' | 'recording' | 'idle'; atMs: number }>;
  archivedByIds?: string[];
  pinnedByIds?: string[];
  mutedByIds?: string[];
  disappearingHours?: number;
}

export type ChatMessageType = 'text' | 'image' | 'audio' | 'video' | 'poll';

export interface ChatMessagePollData {
  question: string;
  options: string[];
  votes: Record<string, number>;
}

export interface CreativeAttachmentPayload {
  id: string;
  file: File;
  kind: 'image' | 'video' | 'pdf';
  caption: string;
  previewUrl?: string;
  targetPeerId?: string;
}

export interface DirectChatReplyRef {
  messageId: string;
  senderId: string;
  senderName: string;
  text: string;
  messageType?: ChatMessageType;
}

export interface DirectChatMessage {
  id: string;
  chatId: string;
  senderId: string;
  recipientId: string;
  senderName: string;
  text: string;
  messageType?: ChatMessageType;
  mediaDataUrl?: string;
  mediaPosterUrl?: string;
  mediaName?: string;
  mediaMimeType?: string;
  mediaChunkCount?: number;
  mediaSizeBytes?: number;
  audioDurationSec?: number;
  audioTranscript?: string;
  replyTo?: DirectChatReplyRef;
  reactions?: Record<string, string>;
  pinned?: boolean;
  starredByIds?: string[];
  forwardedFromName?: string;
  viewOnce?: boolean;
  viewedByIds?: string[];
  poll?: ChatMessagePollData;
  mentions?: string[];
  scheduledForMs?: number;
  editedAtMs?: number;
  disappearAtMs?: number;
  status: MessageStatus;
  createdAtMs: number;
  deliveredAtMs?: number;
  readAtMs?: number;
}

export type CallType = 'audio' | 'video';
export type CallStatus = 'ringing' | 'active' | 'ended' | 'declined' | 'missed';

export interface CallSession {
  callId: string;
  callerId: string;
  callerName: string;
  callerPhoto?: string;
  calleeId: string;
  calleeName: string;
  calleePhoto?: string;
  callType: CallType;
  status: CallStatus;
  offerType: string;
  offerSdp: string;
  answerType?: string;
  answerSdp?: string;
  createdAtMs: number;
}

export type FriendRequestStatus = 'pending' | 'accepted' | 'declined';

export interface FriendRequest {
  id: string;
  senderId: string;
  senderName: string;
  senderPhoto?: string;
  senderBio?: string;
  recipientId: string;
  status: FriendRequestStatus;
  createdAtMs: number;
  note?: string;
}

export type MessageRequestStatus = 'pending' | 'accepted' | 'declined';

export interface MessageRequest {
  id: string;
  senderId: string;
  senderName: string;
  senderPhoto?: string;
  recipientId: string;
  previewText: string;
  status: MessageRequestStatus;
  createdAtMs: number;
}

export interface BrowserSearchRecord {
  id: string;
  query: string;
  category: string;
  timestampMs: number;
  pinned?: boolean;
  resultCount?: number;
}

export interface AppSettings {
  flightSpeed: 'turbo' | 'slow' | 'ultra-slow' | 'normal';
  glowIntensity: number;
  starsEnabled: boolean;
  ambientSound: boolean;
  cosmicTheme: 'cosmic-classic' | 'obsidian-pro' | 'royal-gold';
  interfaceLayout: InterfaceLayout;
  towerDensity: 'normal' | 'high';
  readerFontSize: number;
  readerTheme: ReaderThemeId;
  readerLineHeight: number;
  readerFontFamily: ReaderFontFamilyId;
  userName: string;
  onlineStatus: string;
  isAuthenticated?: boolean;
  contactType?: 'email' | 'phone';
  contactValue?: string;
  bio?: string;
  role?: string;
  favoriteGenre?: string;
  showCrown?: boolean;
  photoUrl?: string;
  // Privacy & Presence
  showOnlineStatus: boolean;
  readReceiptsEnabled: boolean;
  allowIncomingCalls: 'all' | 'chats' | 'none';
  discoverableInDirectory: boolean;
  // Notifications & Sounds
  chatNotifications: boolean;
  soundAlerts: boolean;
  communityNotifications: boolean;
  notificationSound: NotificationSoundId;
  communitySound: NotificationSoundId;
  callRingtone: CallRingtoneId;
  alertVolume: number;
  ringtoneLoop: boolean;
  dialToneEnabled: boolean;
  uiSoundsEnabled: boolean;
  enterToSend: boolean;
  chatFontSize: number;
  // Pro Chat Features & Controls
  chatTypingIndicatorEnabled?: boolean;
  chatSwipeToReplyEnabled?: boolean;
  chatAutoTranslateEnabled?: boolean;
  chatDefaultAudioSpeed?: 1 | 1.5 | 2;
  chatAutoTranscribeVoice?: boolean;
  chatDefaultDisappearHours?: 0 | 1 | 24 | 168;
  chatDoubleTapReaction?: string;
  chatShowArchiveFolder?: boolean;
  chatHighlightMentions?: boolean;
  chatSmartSuggestionsEnabled?: boolean;
  chatCompactBubbles?: boolean;
  chatLinkPreviewEnabled?: boolean;
  chatConfirmBeforeViewOnce?: boolean;
  chatAllowForwardedTag?: boolean;
  // Audio & Video Calls
  videoQuality: 'low' | 'medium' | 'high';
  echoCancellation: boolean;
  noiseSuppression: boolean;
  autoEnableCamera: boolean;
  preferredMicId: string;
  preferredCamId: string;
  // Enhanced Calls Settings
  callResolution: '1080p' | '720p' | '480p';
  callFrameRate: '30fps' | '60fps';
  callNoiseCancellationAi: boolean;
  callVirtualBackgroundBlur: boolean;
  callDataSaver: boolean;
  callMicGainBoost: boolean;
  // Enhanced Notifications Settings
  pushNotificationsEnabled: boolean;
  novelUpdatesNotification: boolean;
  friendRequestsNotification: boolean;
  messagePreviewOnLock: boolean;
  vibrationPattern: 'default' | 'subtle' | 'heartbeat' | 'off';
  dndModeEnabled: boolean;
  // Menu Smoothness & Performance Settings
  menuAnimationSpeed: 'fast' | 'smooth' | 'instant';
  menuHardwareAcceleration: boolean;
  menuGlowIntensity: 'subtle' | 'vibrant' | 'neon';
  menuBackdropBlur: 'none' | 'light' | 'deep';
  menuHapticFeedback: boolean;
  menuOpenCloseSound: boolean;
  // App Lock & Biometrics Security Settings
  appLockEnabled: boolean;
  appLockMethod: 'pin' | 'pattern' | 'biometric' | 'face';
  appLockPin: string;
  appLockPattern: number[];
  appLockBiometricsAllowed: boolean;
  appLockAutoTimer: 'immediate' | '1m' | '5m' | '15m' | 'never';
  // Real Biometrics & Face Authentication Settings
  appLockBiometricEnrolled?: boolean;
  appLockBiometricCredId?: string;
  appLockBiometricUserName?: string;
  appLockBiometricCredentials?: Array<{
    id: string;
    rawId: string;
    label: string;
    createdAt: number;
  }>;
  appLockFaceEnrolled?: boolean;
  appLockFaceSnapshot?: string;
  appLockFaceDescriptor?: number[];
  appLockFaceSensitivity?: 'balanced' | 'high' | 'ultra';
  appLockSecurityQuestion?: string;
  appLockSecurityAnswer?: string;
  // Enhanced App Lock Features & Customization
  appLockTheme?:
    | 'aurora'
    | 'obsidian'
    | 'royal-gold'
    | 'emerald'
    | 'crimson'
    | 'midnight-glass'
    | 'cyber-2050';
  appLockGreetingText?: string;
  appLockCustomQuote?: string;
  appLockOwnerNote?: string;
  appLockShowClock?: boolean;
  appLockShowSeconds?: boolean;
  appLockShowDate?: boolean;
  appLockClockStyle?: 'classic' | 'stacked' | 'minimal';
  appLockShowBattery?: boolean;
  appLockHideNotifications?: boolean;
  appLockAutoPromptBiometric?: boolean;
  appLockScrambleKeypad?: boolean;
  appLockShowKeypadLetters?: boolean;
  appLockPinShowDigits?: boolean;
  appLockInvisiblePattern?: boolean;
  appLockPatternArrows?: boolean;
  appLockPatternAutoVerify?: boolean;
  appLockFaceMirror?: boolean;
  appLockAllowSwitchMethod?: boolean;
  appLockWallpaperDim?: number;
  appLockWallpaperBlur?: number;
  appLockSoundEnabled?: boolean;
  appLockHapticEnabled?: boolean;
  appLockMaxAttempts?: number;
  appLockLockoutSeconds?: number;
  appLockIntruderSelfieEnabled?: boolean;
  appLockStealthBlur?: boolean;
  menuPanelsLockedStatic?: boolean;
  // Comprehensive Keyboard & Viewport Settings
  keyboardMode: 'floating-window' | 'native-overlay';
  preventLayoutResizeOnKeyboard: boolean;
  floatingKeyboardSound: boolean;
  floatingKeyboardHaptic: boolean;
  // Comprehensive Assem Browser Settings
  browserDefaultEngine: 'assem-ai' | 'wikipedia' | 'google';
  browserRecordHistory: boolean;
  browserFloatingWindow: boolean;
  browserAutoSummarize: boolean;
  browserSafeSearch: boolean;
  // Comprehensive Social, Friend & Message Requests Settings
  whoCanSendFriendRequests: 'everyone' | 'friends_of_friends' | 'none';
  messageRequestsEnabled: boolean;
  autoAcceptFriendRequests: boolean;
  // Comprehensive Reader & Library Settings
  readerAutoSave: boolean;
  readerNightModeFilter: boolean;
  readerFocusGuide?: boolean;
  readerAutoScrollSpeed?: number; // 0 = off, 1..5
  readerPageTransition?: 'slide' | 'fade' | 'instant';
  readerReadingGoalMinutes?: number;
  // Comprehensive AI & Creative Settings
  aiAutoReply: boolean;
  aiResponseSpeed: 'fast' | 'balanced' | 'creative';
  aiTone: 'literary' | 'friendly' | 'concise';
  aiDefaultModel?: 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite';
  aiDefaultThinking?: 'low' | 'medium' | 'high' | 'xhigh';
  aiAutoWebSearch?: boolean;
  aiAutoSaveSql?: boolean;
  aiDefaultVoice?: string;
  aiDefaultTranslateLang?: string;
  scene3dDefaultMood?: 'cosmic-dawn' | 'royal-gold' | 'deep-indigo';
  scene3dAutoRotate?: boolean;
  // Comprehensive Media & Storage Settings
  autoPlayVideos: boolean;
  mediaUploadCompression: boolean;
  mediaCompressionQuality?: number; // 50..95
  autoSaveCreationsToVault?: boolean;
  // Detailed Appearance & Cosmic 3D Settings
  accentPalette?: 'cyan-gold' | 'emerald-jade' | 'crimson-phoenix' | 'royal-amethyst';
  starSpeedMultiplier?: number; // 0.2..2.0
  glassOpacity?: number; // 65..100
  panelTilt3d?: boolean;
  borderGlowStyle?: 'neon' | 'soft' | 'minimal';
  // Quiet Hours & Time Formatting
  quietHoursEnabled?: boolean;
  quietHoursStart?: string; // HH:MM
  quietHoursEnd?: string; // HH:MM
  timeFormat24h?: boolean;
  // Accessibility & Visual Comfort
  uiScalePercent?: 90 | 100 | 110 | 120;
  highContrastMode?: boolean;
  calmMotionMode?: boolean;
  warmSepiaPercent?: number; // 0..45
  arabicNumerals?: boolean;
  // Multi-Language & Direction Settings
  appLanguage?: string;
  appDirOverride?: 'auto' | 'rtl' | 'ltr';
  // Chats Pro+ Settings
  chatLockedFoldersPin?: string;
  chatQuickTemplatesEnabled?: boolean;
  chatMarkdownEnabled?: boolean;
  chatAutoSaveDrafts?: boolean;
  chatPreventForwardingDefault?: boolean;
  chatDisableReadReceiptsDefault?: boolean;
  chatTaskRemindersEnabled?: boolean;
  chatLiveLocationEnabled?: boolean;
  chatThreadsEnabled?: boolean;
  chatDefaultFolder?: 'all' | 'friends' | 'family' | 'readers' | 'work';
  // Videos & Reels Pro Settings
  videoAdaptiveQuality?: 'auto' | '1080p' | '720p' | '480p' | 'saver';
  videoAutoCaptions?: boolean;
  videoPipEnabled?: boolean;
  videoDoubleTapSeekSec?: 5 | 10 | 15;
  videoGestureControlsEnabled?: boolean;
  videoCleanViewDefault?: boolean;
  videoRememberPosition?: boolean;
  videoHoldTo2xSpeed?: boolean;
  videoAutoPlayNext?: boolean;
  // Audio Pro Settings
  audioNoiseFilterEnabled?: boolean;
  audioVoiceEffect?: 'natural' | 'warm' | 'radio' | 'hall' | 'deep';
  audioSkipSilence?: boolean;
  audioDefaultSleepMinutes?: 0 | 15 | 30 | 60;
  audioMiniPlayerEnabled?: boolean;
  audioPauseResumeRecording?: boolean;
  audioAutoPlayQueue?: boolean;
  audioPitchPreserve?: boolean;
  // Calls Pro Settings
  callGroupLayout?: 'grid' | 'speaker';
  callAutoFallbackAudioOnWeakNet?: boolean;
  callScreenShareEnabled?: boolean;
  callWaitingRoomEnabled?: boolean;
  callRaiseHandEnabled?: boolean;
  callFloatingReactionsEnabled?: boolean;
  callAutoRecordHistory?: boolean;
  callSpeakerTestEnabled?: boolean;
  // Live Streaming Pro Settings
  liveDefaultMode?: 'video' | 'audio' | 'reading';
  liveMaxCoHosts?: 1 | 2 | 3 | 4;
  liveAutoReplaySave?: boolean;
  liveGoalMetric?: 'likes' | 'hearts' | 'stars';
  liveGoalTarget?: number;
  liveDefaultSlowModeSec?: number;
  liveReminderEnabled?: boolean;
  liveModeratorAutoFilter?: boolean;
  // Smoothness & Navigation Pro Settings
  uiSpringPhysicsEnabled?: boolean;
  uiSwipeBackEnabled?: boolean;
  uiLongPressMenusEnabled?: boolean;
  uiSkeletonsEnabled?: boolean;
  uiPreserveScrollEnabled?: boolean;
  uiUltraSmoothLiteMode?: boolean;
  uiCommandPaletteShortcut?: 'ctrl+k' | 'ctrl+p' | 'off';
  uiPinnedNavTabs?: string[];
  appStartPanel?: 'default' | 'novels' | 'social' | 'chat' | 'oasis' | 'mega_hub' | 'library';
  uiIdleDimMinutes?: 0 | 2 | 5 | 15;
}
