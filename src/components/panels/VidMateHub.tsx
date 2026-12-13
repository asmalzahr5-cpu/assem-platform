import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clipboard,
  Download,
  ExternalLink,
  Film,
  FolderDown,
  Globe,
  Link2,
  Loader2,
  MessageCircle,
  Play,
  PlusCircle,
  Search,
  Send,
  Sparkles,
  Trash2,
  Users,
  Video,
  Youtube,
} from 'lucide-react';
import type { MediaFileItem, SocialPost } from '../../types';
import { loadLocalMediaUrl, loadLocalVaultFile } from '../../utils/mediaStorage';

type VidMateCategoryTab = 'all' | 'mp4' | 'youtube' | 'platform' | 'downloads';

interface VidMateVideoItem {
  id: string;
  title: string;
  sourceLabel: string;
  sourceType: 'mp4' | 'wikimedia' | 'archive' | 'youtube' | 'youtube_search' | 'platform';
  videoUrl?: string;
  embedUrl?: string;
  thumbnailUrl?: string;
  durationLabel?: string;
  sizeLabel?: string;
  description?: string;
  archiveIdentifier?: string;
  postId?: string;
  vaultBlobKey?: string;
  hasLocalBlob?: boolean;
}

interface DownloadedVideoEntry {
  id: string;
  title: string;
  fileName: string;
  sizeLabel: string;
  downloadedAt: string;
  blobUrl: string;
  file: File;
  savedToVault: boolean;
}

interface VidMateHubProps {
  posts: SocialPost[];
  files: MediaFileItem[];
  variant?: 'cosmic' | 'whatsapp' | 'facebook';
  onSaveToVault?: (file: File) => void | Promise<void>;
  onAttachToPost?: (file: File, caption: string) => void;
  onAttachToChat?: (file: File, caption: string) => void;
  onToast: (msg: string) => void;
}

const CURATED_HD_MP4_VIDEOS: VidMateVideoItem[] = [
  {
    id: 'cur-blazes',
    title: 'مشهد النيران والمؤثرات السينمائية HD',
    sourceLabel: 'مكتبة VidMate المباشرة · MP4',
    sourceType: 'mp4',
    videoUrl:
      'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
    thumbnailUrl:
      'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/images/ForBiggerBlazes.jpg',
    durationLabel: '00:15',
    sizeLabel: '2.4 MB',
    description: 'مقطع عالي الدقة سريع التحميل والتشغيل المباشر.',
  },
  {
    id: 'cur-escapes',
    title: 'رحلة المغامرة والخيال الحضري HD',
    sourceLabel: 'مكتبة VidMate المباشرة · MP4',
    sourceType: 'mp4',
    videoUrl:
      'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
    thumbnailUrl:
      'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/images/ForBiggerEscapes.jpg',
    durationLabel: '00:15',
    sizeLabel: '2.2 MB',
    description: 'مقطع تشويقي بدقة عالية جاهز للمشاهدة والتنزيل.',
  },
  {
    id: 'cur-joyrides',
    title: 'انطلاقة الطاقة والمشاهد المتحركة HD',
    sourceLabel: 'مكتبة VidMate المباشرة · MP4',
    sourceType: 'mp4',
    videoUrl:
      'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoy.mp4',
    thumbnailUrl:
      'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/images/ForBiggerJoy.jpg',
    durationLabel: '00:15',
    sizeLabel: '2.1 MB',
    description: 'فيديو إبداعي قصير مناسب للمشاركة في المنشورات أو الدردشة.',
  },
  {
    id: 'cur-meltdowns',
    title: 'قصة درامية سريعة · ألوان سينمائية',
    sourceLabel: 'مكتبة VidMate المباشرة · MP4',
    sourceType: 'mp4',
    videoUrl:
      'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerMeltdowns.mp4',
    thumbnailUrl:
      'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/images/ForBiggerMeltdowns.jpg',
    durationLabel: '00:15',
    sizeLabel: '2.0 MB',
    description: 'مشهد درامي قابل للتنزيل والحفظ في خزنة المنصة.',
  },
  {
    id: 'cur-bbb',
    title: 'فيلم الفانتازيا والغابة · Big Buck Bunny',
    sourceLabel: 'مكتبة الرسوم المفتوحة · MP4',
    sourceType: 'mp4',
    videoUrl:
      'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
    thumbnailUrl:
      'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/images/BigBuckBunny.jpg',
    durationLabel: '09:56',
    sizeLabel: '158 MB',
    description: 'فيلم رسوم متحركة ثلاثي الأبعاد مفتوح المصدر بجودة عالية.',
  },
  {
    id: 'cur-sintel',
    title: 'فلم التنين والفانتازيا · Sintel',
    sourceLabel: 'استوديو بلندر المفتوح · MP4',
    sourceType: 'mp4',
    videoUrl:
      'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4',
    thumbnailUrl:
      'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/images/Sintel.jpg',
    durationLabel: '14:48',
    sizeLabel: '192 MB',
    description: 'فيلم قصير فانتازي شهير عن رحلة البحث عن تنين مفقود.',
  },
];

function extractYoutubeId(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const u = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    const host = u.hostname.replace(/^www\./, '');
    if (host === 'youtu.be') {
      const id = u.pathname.split('/').filter(Boolean)[0];
      return id && id.length >= 6 ? id : null;
    }
    if (host.includes('youtube.com')) {
      const vParam = u.searchParams.get('v');
      if (vParam) return vParam;
      const parts = u.pathname.split('/').filter(Boolean);
      if (parts[0] === 'shorts' || parts[0] === 'embed' || parts[0] === 'live') {
        return parts[1] || null;
      }
    }
  } catch {
    // Not a valid URL
  }
  return null;
}

function formatBytesLabel(bytes?: number): string {
  if (!bytes || bytes <= 0) return 'MP4 / WebM';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export const VidMateHub: React.FC<VidMateHubProps> = ({
  posts,
  files,
  variant = 'cosmic',
  onSaveToVault,
  onAttachToPost,
  onAttachToChat,
  onToast,
}) => {
  const isWA = variant === 'whatsapp';
  const isFB = variant === 'facebook';

  const [tab, setTab] = useState<VidMateCategoryTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [directUrlInput, setDirectUrlInput] = useState('');
  const [searching, setSearching] = useState(false);
  const [remoteResults, setRemoteResults] = useState<VidMateVideoItem[]>([]);
  const [youtubeSearchItem, setYoutubeSearchItem] = useState<VidMateVideoItem | null>(
    null
  );

  const [activeVideo, setActiveVideo] = useState<VidMateVideoItem | null>(
    CURATED_HD_MP4_VIDEOS[0]
  );
  const [resolvedPlayerUrl, setResolvedPlayerUrl] = useState<string | null>(
    CURATED_HD_MP4_VIDEOS[0].videoUrl ?? null
  );
  const [resolvingPlayer, setResolvingPlayer] = useState(false);

  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadProgress, setDownloadProgress] = useState<number>(0);
  const [downloads, setDownloads] = useState<DownloadedVideoEntry[]>([]);
  const downloadsRef = useRef<DownloadedVideoEntry[]>([]);
  downloadsRef.current = downloads;

  const tempBlobUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    return () => {
      tempBlobUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
      downloadsRef.current.forEach((d) => URL.revokeObjectURL(d.blobUrl));
    };
  }, []);

  // Platform Community & Vault Videos
  const platformVideos = useMemo<VidMateVideoItem[]>(() => {
    const postItems: VidMateVideoItem[] = posts
      .filter((p) => p.mediaType === 'video')
      .map((p) => ({
        id: `post-${p.id}`,
        postId: p.id,
        hasLocalBlob: p.hasLocalBlob,
        title: p.mediaName || p.content.slice(0, 60) || 'فيديو من المنصة',
        sourceLabel: `منشورات المنصة · ${p.author}`,
        sourceType: 'platform',
        videoUrl: p.mediaUrl,
        thumbnailUrl: p.mediaPosterUrl,
        description: p.content,
      }));

    const vaultItems: VidMateVideoItem[] = files
      .filter((f) => f.type === 'video')
      .map((f) => ({
        id: `vault-${f.id}`,
        vaultBlobKey: f.blobKey,
        title: f.name,
        sourceLabel: `خزنة المنصة · ${f.uploadedAt}`,
        sourceType: 'platform',
        videoUrl: f.mediaUrl,
        sizeLabel: f.sizeLabel,
        description: f.previewText || 'مقطع فيديو محفوظ في خزنة المنصة',
      }));

    return [...postItems, ...vaultItems];
  }, [posts, files]);

  // Resolve real MP4 stream for Archive.org item or local IndexedDB blobs when selected
  const resolvePlayableVideoUrl = async (
    item: VidMateVideoItem
  ): Promise<string | null> => {
    if (item.videoUrl && !item.hasLocalBlob) return item.videoUrl;
    if (item.postId && item.hasLocalBlob) {
      const localUrl = await loadLocalMediaUrl(item.postId);
      if (localUrl) {
        tempBlobUrlsRef.current.push(localUrl);
        return localUrl;
      }
    }
    if (item.vaultBlobKey) {
      const rec = await loadLocalVaultFile(item.vaultBlobKey);
      if (rec?.blob) {
        const url = URL.createObjectURL(rec.blob);
        tempBlobUrlsRef.current.push(url);
        return url;
      }
    }
    if (item.archiveIdentifier) {
      try {
        const res = await fetch(
          `https://archive.org/metadata/${encodeURIComponent(item.archiveIdentifier)}`
        );
        if (res.ok) {
          const meta = (await res.json()) as {
            files?: { name?: string; format?: string }[];
          };
          const mp4File = meta.files?.find(
            (f) =>
              typeof f.name === 'string' &&
              /\.(mp4|webm|m4v)$/i.test(f.name) &&
              !f.name.endsWith('.ia.mp4')
          ) ??
            meta.files?.find(
              (f) => typeof f.name === 'string' && /\.(mp4|webm)$/i.test(f.name)
            );
          if (mp4File?.name) {
            return `https://archive.org/download/${encodeURIComponent(
              item.archiveIdentifier
            )}/${encodeURIComponent(mp4File.name)}`;
          }
        }
      } catch {
        // Fallback below
      }
    }
    return item.videoUrl ?? null;
  };

  const handlePlayItem = async (item: VidMateVideoItem) => {
    setActiveVideo(item);
    if (item.embedUrl) {
      setResolvedPlayerUrl(null);
      return;
    }
    setResolvingPlayer(true);
    try {
      const url = await resolvePlayableVideoUrl(item);
      setResolvedPlayerUrl(url);
      if (!url) {
        onToast('تعذر تحميل مسار الفيديو المباشر لهذا العنصر');
      }
    } finally {
      setResolvingPlayer(false);
    }
  };

  // Search across Wikimedia Commons (CORS MP4/WebM), Internet Archive (Movies), + YouTube Embed Search
  const handleRunSearch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const q = searchQuery.trim();
    if (!q) {
      setRemoteResults([]);
      setYoutubeSearchItem(null);
      return;
    }

    // Check if user pasted a direct link into the search bar
    const ytDirect = extractYoutubeId(q);
    if (ytDirect) {
      const ytItem: VidMateVideoItem = {
        id: `yt-${ytDirect}`,
        title: `فيديو يوتيوب (${ytDirect})`,
        sourceLabel: 'YouTube · تشغيل مباشر',
        sourceType: 'youtube',
        embedUrl: `https://www.youtube-nocookie.com/embed/${ytDirect}?autoplay=1&rel=0`,
      };
      setActiveVideo(ytItem);
      setResolvedPlayerUrl(null);
      return;
    }

    setSearching(true);
    setYoutubeSearchItem({
      id: `yt-search-${Date.now()}`,
      title: `نتائج يوتيوب وقوقل عن: «${q}»`,
      sourceLabel: 'YouTube Search · قائمة تشغيل فورية',
      sourceType: 'youtube_search',
      embedUrl: `https://www.youtube-nocookie.com/embed?listType=search&list=${encodeURIComponent(
        q
      )}`,
      description: 'تشغيل ومشاهدة نتائج البحث من يوتيوب مباشرة داخل VidMate.',
    });

    const collected: VidMateVideoItem[] = [];

    // 1. Wikimedia Commons Video Search (true CORS & direct WebM/MP4 download)
    try {
      const wikiUrl = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(
        `filetype:video ${q}`
      )}&gsrlimit=10&prop=videoinfo|imageinfo&iiprop=url|mime|size|thumburl&iiurlwidth=480&format=json&origin=*`;
      const res = await fetch(wikiUrl);
      if (res.ok) {
        const json = (await res.json()) as {
          query?: {
            pages?: Record<
              string,
              {
                pageid: number;
                title?: string;
                videoinfo?: { url?: string; thumburl?: string; size?: number; mime?: string }[];
                imageinfo?: { url?: string; thumburl?: string; size?: number; mime?: string }[];
              }
            >;
          };
        };
        const pages = Object.values(json.query?.pages ?? {});
        pages.forEach((p) => {
          const info = p.videoinfo?.[0] ?? p.imageinfo?.[0];
          if (!info?.url) return;
          if (info.mime && !info.mime.startsWith('video/')) return;
          const cleanTitle = (p.title ?? 'فيديو')
            .replace(/^File:/i, '')
            .replace(/\.(webm|mp4|ogv|mov)$/i, '');
          collected.push({
            id: `wiki-${p.pageid}`,
            title: cleanTitle,
            sourceLabel: 'Wikimedia Video · WebM/MP4',
            sourceType: 'wikimedia',
            videoUrl: info.url,
            thumbnailUrl: info.thumburl,
            sizeLabel: formatBytesLabel(info.size),
          });
        });
      }
    } catch {
      // Continue cleanly to Archive.org
    }

    // 2. Internet Archive Public Video Search
    try {
      const archUrl = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(
        `(${q}) AND mediatype:(movies)`
      )}&fl[]=identifier,title,description&rows=8&page=1&output=json`;
      const res = await fetch(archUrl);
      if (res.ok) {
        const json = (await res.json()) as {
          response?: {
            docs?: { identifier?: string; title?: string; description?: string }[];
          };
        };
        (json.response?.docs ?? []).forEach((doc) => {
          if (!doc.identifier) return;
          collected.push({
            id: `arch-${doc.identifier}`,
            archiveIdentifier: doc.identifier,
            title: String(doc.title || doc.identifier),
            sourceLabel: 'Internet Archive · فيديو مفتوح',
            sourceType: 'archive',
            thumbnailUrl: `https://archive.org/services/img/${encodeURIComponent(
              doc.identifier
            )}`,
            description:
              typeof doc.description === 'string'
                ? doc.description.slice(0, 120)
                : 'مقطع قابل للتشغيل والتنزيل من الأرشيف العام.',
          });
        });
      }
    } catch {
      // Non-blocking
    }

    setRemoteResults(collected);
    setSearching(false);
    if (collected.length > 0) {
      void handlePlayItem(collected[0]);
    }
  };

  // Load Pasted Direct Video / YouTube Link
  const handleLoadDirectLink = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = directUrlInput.trim();
    if (!raw) return;

    const ytId = extractYoutubeId(raw);
    if (ytId) {
      const ytItem: VidMateVideoItem = {
        id: `yt-${ytId}-${Date.now()}`,
        title: `فيديو يوتيوب من الرابط (${ytId})`,
        sourceLabel: 'YouTube · رابط مباشر',
        sourceType: 'youtube',
        embedUrl: `https://www.youtube-nocookie.com/embed/${ytId}?autoplay=1&rel=0`,
      };
      setActiveVideo(ytItem);
      setResolvedPlayerUrl(null);
      setDirectUrlInput('');
      onToast('تم تشغيل رابط يوتيوب داخل مشغل VidMate');
      return;
    }

    const normalized = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    const directItem: VidMateVideoItem = {
      id: `url-${Date.now()}`,
      title: normalized.split('/').pop()?.split('?')[0] || 'فيديو من رابط مباشر',
      sourceLabel: 'رابط فيديو مباشر · MP4/WebM',
      sourceType: 'mp4',
      videoUrl: normalized,
    };
    setDirectUrlInput('');
    void handlePlayItem(directItem);
    onToast('تم فتح رابط الفيديو في المشغل');
  };

  // Real Blob Download + Add to In-App Downloads Manager
  const handleDownloadVideo = async (
    item: VidMateVideoItem,
    alsoSaveToVault = false
  ) => {
    if (item.sourceType === 'youtube' || item.sourceType === 'youtube_search') {
      onToast(
        'مقاطع يوتيوب تُعرض داخل مشغل VidMate مباشرة؛ لتنزيل ملف MP4 إلى جهازك استخدم مقاطع MP4 المباشرة أو رابط ملف فيديو مباشر'
      );
      return;
    }

    setDownloadingId(item.id);
    setDownloadProgress(12);
    try {
      const targetUrl = await resolvePlayableVideoUrl(item);
      if (!targetUrl) {
        onToast('لم يتم العثور على ملف فيديو قابل للتنزيل');
        return;
      }

      const res = await fetch(targetUrl);
      if (!res.ok) throw new Error('HTTP error');

      const totalHeader = res.headers.get('content-length');
      const totalBytes = totalHeader ? Number(totalHeader) : 0;
      let blob: Blob;

      if (res.body && totalBytes > 0) {
        const reader = res.body.getReader();
        const chunks: BlobPart[] = [];
        let received = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            chunks.push(value);
            received += value.byteLength;
            setDownloadProgress(
              Math.min(99, Math.max(15, Math.round((received / totalBytes) * 100)))
            );
          }
        }
        blob = new Blob(chunks, {
          type: res.headers.get('content-type') || 'video/mp4',
        });
      } else {
        setDownloadProgress(65);
        blob = await res.blob();
      }

      setDownloadProgress(100);
      const ext = blob.type.includes('webm') ? 'webm' : 'mp4';
      const safeTitle = item.title
        .replace(/[^\u0600-\u06FFa-zA-Z0-9_\-\s]/g, '')
        .trim()
        .replace(/\s+/g, '_')
        .slice(0, 48);
      const fileName = `${safeTitle || 'vidmate_video'}.${ext}`;
      const file = new File([blob], fileName, { type: blob.type || 'video/mp4' });
      const localUrl = URL.createObjectURL(blob);

      // Trigger browser save-to-device
      const a = document.createElement('a');
      a.href = localUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      let savedVault = false;
      if (alsoSaveToVault && onSaveToVault) {
        await onSaveToVault(file);
        savedVault = true;
      }

      const entry: DownloadedVideoEntry = {
        id: `dl_${Date.now()}`,
        title: item.title,
        fileName,
        sizeLabel: formatBytesLabel(file.size),
        downloadedAt: new Date().toLocaleTimeString('ar-EG', {
          hour: '2-digit',
          minute: '2-digit',
        }),
        blobUrl: localUrl,
        file,
        savedToVault: savedVault,
      };
      setDownloads((prev) => [entry, ...prev]);
      onToast(
        alsoSaveToVault
          ? `تم تنزيل «${item.title}» وحفظه في خزنة المنصة`
          : `تم تنزيل «${item.title}» إلى جهازك (${entry.sizeLabel})`
      );
    } catch {
      onToast(
        'المصدر يقيّد التحميل البرمجي المباشر — يمكنك المشاهدة هنا أو تجربة مقطع MP4 مباشر آخر'
      );
    } finally {
      setDownloadingId(null);
      setDownloadProgress(0);
    }
  };

  // Helper to obtain a File from active video or downloaded file for sharing to Post / Chat
  const handleShareRemoteOrDownloaded = async (
    item: VidMateVideoItem,
    target: 'post' | 'chat'
  ) => {
    const existingDl = downloads.find((d) => d.title === item.title);
    if (existingDl) {
      if (target === 'post') onAttachToPost?.(existingDl.file, item.title);
      else onAttachToChat?.(existingDl.file, item.title);
      return;
    }
    if (item.sourceType === 'youtube' || item.sourceType === 'youtube_search') {
      const shareUrl = item.embedUrl?.replace('/embed/', '/watch?v=') ?? '';
      try {
        await navigator.clipboard?.writeText(`${item.title}\n${shareUrl}`);
        onToast('تم نسخ رابط الفيديو للصقه في المنشور أو الدردشة');
      } catch {
        onToast('تعذر نسخ الرابط');
      }
      return;
    }

    const url = await resolvePlayableVideoUrl(item);
    if (!url) {
      onToast('اختر فيديو بصيغة MP4 أولاً');
      return;
    }
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error('fetch failed');
      const blob = await res.blob();
      if (blob.size > 12 * 1024 * 1024) {
        onToast('حجم الفيديو كبير جداً للمرفقات المباشرة — نزّله من زر التنزيل');
        return;
      }
      const ext = blob.type.includes('webm') ? 'webm' : 'mp4';
      const file = new File(
        [blob],
        `${item.title.replace(/\s+/g, '_').slice(0, 32)}.${ext}`,
        { type: blob.type || 'video/mp4' }
      );
      if (target === 'post') onAttachToPost?.(file, item.title);
      else onAttachToChat?.(file, item.title);
    } catch {
      onToast('تعذر سحب ملف الفيديو للمرفق — جرّب تنزيله أولاً');
    }
  };

  // Filtered display list
  const qLower = searchQuery.trim().toLowerCase();
  const visibleCatalog = useMemo(() => {
    const curatedFiltered = CURATED_HD_MP4_VIDEOS.filter((v) => {
      if (!qLower) return true;
      return (
        v.title.toLowerCase().includes(qLower) ||
        (v.description ?? '').toLowerCase().includes(qLower)
      );
    });

    if (tab === 'youtube') {
      const list: VidMateVideoItem[] = [];
      if (youtubeSearchItem) list.push(youtubeSearchItem);
      if (activeVideo?.sourceType === 'youtube') list.push(activeVideo);
      return list;
    }
    if (tab === 'platform') {
      return platformVideos.filter((v) =>
        qLower ? v.title.toLowerCase().includes(qLower) : true
      );
    }
    if (tab === 'mp4') {
      return [...remoteResults, ...curatedFiltered];
    }
    // 'all'
    return [
      ...remoteResults,
      ...(youtubeSearchItem ? [youtubeSearchItem] : []),
      ...platformVideos.filter((v) =>
        qLower ? v.title.toLowerCase().includes(qLower) : true
      ),
      ...curatedFiltered,
    ];
  }, [tab, qLower, remoteResults, youtubeSearchItem, platformVideos, activeVideo]);

  const cardSurface = isWA
    ? 'bg-[#202c33] border-[#2a3942]'
    : isFB
    ? 'bg-[#242526] border-[#3e4042]'
    : 'bg-slate-950/85 border-rose-500/35';
  const inputSurface = isWA
    ? 'bg-[#111b21] border-[#2a3942]'
    : isFB
    ? 'bg-[#18191a] border-[#3e4042]'
    : 'bg-slate-900/90 border-white/15';

  return (
    <div dir="rtl" className="max-w-6xl mx-auto space-y-4">
      {/* VidMate Iconic Red Header + Search & URL Paste */}
      <div className="rounded-2xl bg-gradient-to-r from-[#d90429] via-[#e50914] to-[#9b111e] p-4 sm:p-5 text-white shadow-[0_12px_36px_rgba(229,9,20,0.35)] space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-white/15 backdrop-blur-md border border-white/30 flex items-center justify-center shadow-inner shrink-0">
              <Play className="w-6 h-6 text-white fill-white" />
            </div>
            <div>
              <h2 className="font-display font-black text-lg sm:text-xl flex items-center gap-2">
                <span>VidMate · مستعرض وتنزيل الفيديو</span>
              </h2>
              <p className="text-xs text-rose-100/90">
                ابحث في يوتيوب وقوقل ومكتبات MP4 المباشرة، شاهد داخل التطبيق، وحمّل بجودة عالية
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs font-bold">
            <span className="px-3 py-1.5 rounded-full bg-black/25 border border-white/25 tabular-nums">
              التنزيلات المحفوظة: {downloads.length}
            </span>
          </div>
        </div>

        {/* Search & Direct Paste Inputs */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5">
          <form
            onSubmit={(e) => void handleRunSearch(e)}
            className="lg:col-span-7 flex items-center gap-2 bg-black/30 border border-white/25 focus-within:border-white rounded-xl px-3 py-2"
          >
            <Search className="w-4 h-4 text-rose-200 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث عن فيديو (مثال: space, nature, تلاوة، فانتازيا، أو الصق رابط)..."
              className="flex-1 bg-transparent text-xs sm:text-sm text-white placeholder:text-rose-100/75 outline-none min-w-0"
            />
            <button
              type="submit"
              disabled={searching}
              className="px-3.5 py-1.5 rounded-lg bg-white text-[#d90429] hover:bg-rose-50 font-display font-black text-xs flex items-center gap-1 cursor-pointer shrink-0 disabled:opacity-60"
            >
              {searching ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Search className="w-3.5 h-3.5" />
              )}
              <span>بحث</span>
            </button>
          </form>

          <form
            onSubmit={handleLoadDirectLink}
            className="lg:col-span-5 flex items-center gap-2 bg-black/30 border border-white/25 focus-within:border-white rounded-xl px-3 py-2"
          >
            <Link2 className="w-4 h-4 text-amber-200 shrink-0" />
            <input
              type="text"
              value={directUrlInput}
              onChange={(e) => setDirectUrlInput(e.target.value)}
              placeholder="الصق رابط يوتيوب أو رابط MP4 مباشر..."
              className="flex-1 bg-transparent text-xs text-white placeholder:text-rose-100/75 outline-none min-w-0"
              dir="ltr"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-black text-xs cursor-pointer shrink-0"
            >
              فتح
            </button>
          </form>
        </div>

        {/* Category Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {(
            [
              ['all', 'الكل', Globe],
              ['mp4', 'MP4 وأفلام مباشرة', Film],
              ['youtube', 'يوتيوب وقوقل', Youtube],
              ['platform', `فيديوهات المنصة (${platformVideos.length})`, Video],
              ['downloads', `التنزيلات (${downloads.length})`, FolderDown],
            ] as const
          ).map(([id, label, Icon]) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'bg-white text-[#d90429] shadow'
                    : 'bg-black/25 text-white/90 hover:bg-black/40'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Inline Video Player Stage */}
      {activeVideo && tab !== 'downloads' && (
        <div className={`rounded-2xl border overflow-hidden ${cardSurface}`}>
          <div className="aspect-video w-full max-h-[420px] bg-black relative flex items-center justify-center">
            {resolvingPlayer ? (
              <div className="flex flex-col items-center gap-2 text-rose-200">
                <Loader2 className="w-8 h-8 animate-spin" />
                <span className="text-xs font-bold">جاري تجهيز البث المباشر...</span>
              </div>
            ) : activeVideo.embedUrl ? (
              <iframe
                key={activeVideo.embedUrl}
                src={activeVideo.embedUrl}
                title={activeVideo.title}
                className="w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            ) : resolvedPlayerUrl ? (
              <video
                key={resolvedPlayerUrl}
                src={resolvedPlayerUrl}
                poster={activeVideo.thumbnailUrl}
                controls
                playsInline
                className="w-full h-full object-contain bg-black"
              />
            ) : (
              <div className="text-center p-6 space-y-2 text-slate-300">
                <Film className="w-10 h-10 mx-auto text-rose-400" />
                <p className="text-xs">اختر مقطع فيديو من القائمة أدناه لتشغيله هنا.</p>
              </div>
            )}
          </div>

          {/* Player Controls & Download / Share Bar */}
          <div className="p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h3 className="font-display font-extrabold text-sm sm:text-base text-white truncate">
                {activeVideo.title}
              </h3>
              <p className="text-xs text-slate-400 truncate mt-0.5">
                {activeVideo.sourceLabel}
                {activeVideo.sizeLabel ? ` · ${activeVideo.sizeLabel}` : ''}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {activeVideo.sourceType !== 'youtube' &&
                activeVideo.sourceType !== 'youtube_search' && (
                  <>
                    <button
                      type="button"
                      disabled={downloadingId === activeVideo.id}
                      onClick={() => void handleDownloadVideo(activeVideo, false)}
                      className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#d90429] to-[#e50914] hover:brightness-110 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shadow disabled:opacity-60"
                    >
                      {downloadingId === activeVideo.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Download className="w-4 h-4" />
                      )}
                      <span>
                        {downloadingId === activeVideo.id
                          ? `جاري التنزيل ${downloadProgress}%`
                          : 'تنزيل للجهاز'}
                      </span>
                    </button>

                    {onSaveToVault && (
                      <button
                        type="button"
                        disabled={downloadingId === activeVideo.id}
                        onClick={() => void handleDownloadVideo(activeVideo, true)}
                        className="px-3 py-2 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-400/50 text-emerald-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <FolderDown className="w-4 h-4" />
                        <span>حفظ في خزنة المنصة</span>
                      </button>
                    )}
                  </>
                )}

              {onAttachToPost && (
                <button
                  type="button"
                  onClick={() => void handleShareRemoteOrDownloaded(activeVideo, 'post')}
                  className="px-3 py-2 rounded-xl bg-purple-600/20 hover:bg-purple-600/35 border border-purple-400/50 text-purple-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Users className="w-4 h-4" />
                  <span>نشر في المنشورات</span>
                </button>
              )}

              {onAttachToChat && (
                <button
                  type="button"
                  onClick={() => void handleShareRemoteOrDownloaded(activeVideo, 'chat')}
                  className="px-3 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/50 text-cyan-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>إرسال بالدردشة</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Downloads Manager Tab */}
      {tab === 'downloads' ? (
        <div className={`rounded-2xl border p-4 space-y-3 ${cardSurface}`}>
          <div className="flex items-center justify-between">
            <h3 className="font-display font-extrabold text-sm sm:text-base text-white flex items-center gap-2">
              <FolderDown className="w-5 h-5 text-[#e50914]" />
              <span>التنزيلات المحفوظة ({downloads.length})</span>
            </h3>
          </div>

          {downloads.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <Download className="w-10 h-10 text-rose-400/70 mx-auto" />
              <p className="font-display font-bold text-sm text-white">
                لم تقم بتنزيل أي فيديو بعد
              </p>
              <p className="text-xs text-slate-400">
                اضغط على زر «تنزيل للجهاز» في أي فيديو لتحفظه هنا وعلى جهازك فوراً.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {downloads.map((dl) => (
                <div
                  key={dl.id}
                  className={`rounded-xl border p-3 flex flex-wrap items-center justify-between gap-3 ${inputSurface}`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="w-12 h-10 rounded-lg bg-[#e50914]/20 border border-[#e50914]/40 flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-display font-bold text-xs sm:text-sm text-white truncate">
                        {dl.title}
                      </p>
                      <p className="text-[11px] text-slate-400 truncate">
                        {dl.fileName} · {dl.sizeLabel} · {dl.downloadedAt}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setTab('all');
                        setActiveVideo({
                          id: dl.id,
                          title: dl.title,
                          sourceLabel: 'من التنزيلات المحلية',
                          sourceType: 'mp4',
                          videoUrl: dl.blobUrl,
                        });
                        setResolvedPlayerUrl(dl.blobUrl);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#e50914] text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>تشغيل</span>
                    </button>

                    {!dl.savedToVault && onSaveToVault && (
                      <button
                        type="button"
                        onClick={async () => {
                          await onSaveToVault(dl.file);
                          setDownloads((prev) =>
                            prev.map((d) =>
                              d.id === dl.id ? { ...d, savedToVault: true } : d
                            )
                          );
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <PlusCircle className="w-3.5 h-3.5" />
                        <span>للمنصة</span>
                      </button>
                    )}

                    {onAttachToPost && (
                      <button
                        type="button"
                        onClick={() => onAttachToPost(dl.file, dl.title)}
                        className="px-2.5 py-1.5 rounded-lg bg-purple-500/20 border border-purple-400/50 text-purple-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>نشر</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        URL.revokeObjectURL(dl.blobUrl);
                        setDownloads((prev) => prev.filter((d) => d.id !== dl.id));
                      }}
                      aria-label="حذف من قائمة التنزيلات"
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-500/30 text-slate-300 hover:text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* Results Grid */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {visibleCatalog.map((item) => {
            const isSelected = activeVideo?.id === item.id;
            const isDownloading = downloadingId === item.id;
            return (
              <div
                key={item.id}
                className={`rounded-2xl border overflow-hidden flex flex-col justify-between transition-all ${cardSurface} ${
                  isSelected ? 'ring-2 ring-[#e50914] border-[#e50914]' : ''
                }`}
              >
                <div>
                  <button
                    type="button"
                    onClick={() => void handlePlayItem(item)}
                    className="relative w-full aspect-video bg-slate-950 flex items-center justify-center overflow-hidden group cursor-pointer"
                  >
                    {item.thumbnailUrl ? (
                      <img
                        src={item.thumbnailUrl}
                        alt={item.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 opacity-85"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-rose-950/60 via-slate-900 to-slate-950 flex items-center justify-center">
                        {item.sourceType === 'youtube' ||
                        item.sourceType === 'youtube_search' ? (
                          <Youtube className="w-10 h-10 text-[#e50914]" />
                        ) : (
                          <Sparkles className="w-10 h-10 text-rose-300/70" />
                        )}
                      </div>
                    )}
                    <div className="absolute inset-0 bg-black/25 group-hover:bg-black/10 transition-colors flex items-center justify-center">
                      <span className="w-11 h-11 rounded-full bg-[#e50914]/90 text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                        <Play className="w-5 h-5 fill-white" />
                      </span>
                    </div>
                    {item.durationLabel && (
                      <span className="absolute bottom-2 left-2 px-1.5 py-0.5 rounded bg-black/80 text-white text-[10px] font-bold tabular-nums">
                        {item.durationLabel}
                      </span>
                    )}
                    {item.sizeLabel && (
                      <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-black/75 border border-white/15 text-slate-200 text-[10px] font-bold">
                        {item.sizeLabel}
                      </span>
                    )}
                  </button>

                  <div className="p-3 space-y-1">
                    <h4 className="font-display font-bold text-xs sm:text-sm text-white line-clamp-1">
                      {item.title}
                    </h4>
                    <p className="text-[11px] text-rose-300/90 truncate">
                      {item.sourceLabel}
                    </p>
                    {item.description && (
                      <p className="text-[11px] text-slate-400 line-clamp-2">
                        {item.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="px-3 pb-3 pt-1 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handlePlayItem(item)}
                    className={`flex-1 py-1.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1 cursor-pointer ${
                      isSelected
                        ? 'bg-[#e50914] text-white'
                        : 'bg-white/10 hover:bg-white/20 text-white'
                    }`}
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>{isSelected ? 'قيد التشغيل' : 'تشغيل'}</span>
                  </button>

                  {item.sourceType !== 'youtube' &&
                  item.sourceType !== 'youtube_search' ? (
                    <button
                      type="button"
                      disabled={isDownloading}
                      onClick={() => void handleDownloadVideo(item, false)}
                      title="تنزيل الفيديو"
                      className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#d90429] to-[#e50914] hover:brightness-110 text-white text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-60"
                    >
                      {isDownloading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      <span>{isDownloading ? `${downloadProgress}%` : 'تنزيل'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard?.writeText(
                            item.embedUrl ?? item.title
                          );
                          onToast('تم نسخ رابط البحث للمشاركة');
                        } catch {
                          onToast('تعذر نسخ الرابط');
                        }
                      }}
                      title="نسخ الرابط"
                      className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Clipboard className="w-3.5 h-3.5" />
                      <span>نسخ</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {visibleCatalog.length === 0 && (
            <div
              className={`col-span-full rounded-2xl border border-dashed p-10 text-center space-y-2 ${cardSurface}`}
            >
              <ExternalLink className="w-8 h-8 text-rose-400 mx-auto" />
              <p className="font-display font-bold text-sm text-white">
                لا توجد مقاطع مطابقة في هذا التبويب حالياً
              </p>
              <p className="text-xs text-slate-400">
                اكتب أي كلمة في مربع البحث أعلاه للبحث في يوتيوب ومكتبات الفيديو المباشرة، أو الصق رابطاً مباشرة.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
