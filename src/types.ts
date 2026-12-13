export type PanelId =
  | 'sidebar'
  | 'novels'
  | 'social'
  | 'library'
  | 'photos'
  | 'videos'
  | 'vidmate'
  | 'creative'
  | 'chat'
  | 'files'
  | 'settings'
  | 'help'
  | 'voice'
  | 'video'
  | 'support'
  | 'notifications'
  | 'messages';

export type PostPrivacy = 'public' | 'friends' | 'only_me';

export type InterfaceLayout = 'cosmic' | 'whatsapp' | 'facebook';

export type NotificationSoundId =
  | 'cosmic-chime'
  | 'crystal-bell'
  | 'aurora-drop'
  | 'neon-pulse'
  | 'royal-harp'
  | 'star-spark'
  | 'cyber-ping'
  | 'soft-whisper';

export type CallRingtoneId =
  | 'galactic-symphony'
  | 'royal-horizon'
  | 'neon-orbit'
  | 'golden-harp'
  | 'crystal-cascade'
  | 'classic-ring';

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

export interface PostComment {
  id: string;
  author: string;
  verified?: boolean;
  timeLabel: string;
  text: string;
}

export interface SocialPost {
  id: string;
  authorId?: string;
  author: string;
  authorPhoto?: string;
  verified: boolean;
  timestamp: string;
  content: string;
  category: string;
  privacy?: PostPrivacy;
  editedAt?: number;
  sharesCount?: number;
  mediaType?: 'image' | 'video';
  mediaUrl?: string;
  mediaPosterUrl?: string;
  mediaName?: string;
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
}

export type ChatMessageType = 'text' | 'image' | 'audio' | 'video';

export interface CreativeAttachmentPayload {
  id: string;
  file: File;
  kind: 'image' | 'video';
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
  mediaName?: string;
  audioDurationSec?: number;
  replyTo?: DirectChatReplyRef;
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

export interface AppSettings {
  flightSpeed: 'slow' | 'ultra-slow' | 'normal';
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
  // Audio & Video Calls
  videoQuality: 'low' | 'medium' | 'high';
  echoCancellation: boolean;
  noiseSuppression: boolean;
  autoEnableCamera: boolean;
  preferredMicId: string;
  preferredCamId: string;
}
