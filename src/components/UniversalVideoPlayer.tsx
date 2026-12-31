import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  Camera,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  Film,
  Loader2,
  Maximize2,
  Pause,
  PictureInPicture2,
  Play,
  Repeat,
  RotateCcw,
  SkipBack,
  SkipForward,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  MAX_CLOUD_VIDEO_BYTES,
  dataUrlToBlob,
  fetchLatestPostVideoMeta,
  getVideoResumeTime,
  isLikelyVideoFile,
  isRemoteHttpVideoUrl,
  isVideoCachedLocally,
  loadFallbackVideoDataUrl,
  loadVideoPrefs,
  repairPostVideoUpload,
  resolveSharedVideoBlob,
  saveVideoPrefs,
  saveVideoResumeTime,
} from '../utils/cloudVideoSync';
import { loadLocalMediaBlob } from '../utils/mediaStorage';
import { loadVideoPlaylists, toggleVideoInPlaylist } from '../utils/superSuiteStore';

const SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;

function formatClock(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const total = Math.floor(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatSize(bytes?: number): string {
  if (!bytes) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface UniversalVideoPlayerProps {
  /** Unique IndexedDB cache key (postId for posts, messageId for chat). */
  cacheKey: string;
  /** Optional Firestore chunk subcollection path segments (e.g. ['posts', id, 'media_chunks']). */
  chunkCollectionPath?: string[];
  /** Number of chunks stored in Firestore if uploaded via cloudVideoSync. */
  chunkCount?: number;
  /** Direct URL (http/https remote stream OR legacy inline data: URL OR transient blob: URL). */
  srcUrl?: string;
  /** Optional thumbnail poster shown instantaneously while video loads. */
  posterUrl?: string;
  /** File name hint used for MIME inference & downloads. */
  fileName?: string;
  /** Known MIME type hint (e.g. 'video/mp4'). */
  mimeType?: string;
  /** Known raw byte size (used for smart auto-load vs tap-to-load). */
  sizeBytes?: number;
  /** Render compact muted preview without controls (for thumbnails/grids). */
  compact?: boolean;
  /** Override loop preference (used e.g. by Reels). */
  defaultLoop?: boolean;
  /** Override mute preference (used e.g. by Reels). */
  defaultMuted?: boolean;
  /** True when the current signed-in user owns this post and may repair a missing video in place. */
  canRepair?: boolean;
  /** Optional post privacy hint for direct Firestore meta refresh. */
  postPrivacy?: 'public' | 'friends' | 'only_me';
  /** Optional post authorId hint for direct Firestore meta refresh. */
  postAuthorId?: string;
  /** Additional className for the <video> element. */
  className?: string;
  /** Optional Reels / Cinema external controls */
  externalMuted?: boolean;
  externalLoop?: boolean;
  externalPlaybackRate?: number;
  externalVolume?: number; // 0..1
  videoFilterCss?: string;
  objectFit?: 'contain' | 'cover';
  hideBuiltInControls?: boolean;
  autoPlayOnReady?: boolean;
  onPlaybackEnded?: () => void;
  onProgressChange?: (current: number, total: number, playing: boolean) => void;
  onTogglePlayClick?: () => void;
  externalControlRef?: React.MutableRefObject<{
    togglePlay: () => void;
    seekTo: (sec: number) => void;
    captureSnapshot: () => void;
    triggerPiP: () => Promise<void>;
    openTheater: () => void;
    download: () => Promise<void>;
  } | null>;
}

export const UniversalVideoPlayer: React.FC<UniversalVideoPlayerProps> = ({
  cacheKey,
  chunkCollectionPath,
  chunkCount,
  srcUrl,
  posterUrl,
  fileName,
  mimeType,
  sizeBytes,
  compact = false,
  defaultLoop,
  defaultMuted,
  canRepair = false,
  postPrivacy,
  postAuthorId,
  className = '',
  externalMuted,
  externalLoop,
  externalPlaybackRate,
  externalVolume,
  videoFilterCss,
  objectFit = 'contain',
  hideBuiltInControls = false,
  autoPlayOnReady = false,
  onPlaybackEnded,
  onProgressChange,
  externalControlRef,
}) => {
  const chunkPathKey = (chunkCollectionPath ?? []).join('/');

  const [playbackUrl, setPlaybackUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [awaitingTap, setAwaitingTap] = useState(false);
  const [errorState, setErrorState] = useState(false);
  const [missingOnDevice, setMissingOnDevice] = useState(false);
  const [checkedCloudEmpty, setCheckedCloudEmpty] = useState(false);
  const [repairing, setRepairing] = useState(false);
  const [repairProgress, setRepairProgress] = useState(0);
  const [repairError, setRepairError] = useState<string | null>(null);
  const [cachedOffline, setCachedOffline] = useState(false);
  const repairInputRef = useRef<HTMLInputElement | null>(null);

  // Rich player state
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [dimensions, setDimensions] = useState<{ w: number; h: number } | null>(null);
  const [muted, setMuted] = useState<boolean>(() =>
    defaultMuted !== undefined ? defaultMuted : loadVideoPrefs().muted
  );
  const [loop, setLoop] = useState<boolean>(() =>
    defaultLoop !== undefined ? defaultLoop : loadVideoPrefs().loop
  );
  const [speed, setSpeed] = useState<number>(() => loadVideoPrefs().playbackRate);
  const [theaterOpen, setTheaterOpen] = useState(false);
  const [snapshotNotice, setSnapshotNotice] = useState(false);
  const [resumePromptSec, setResumePromptSec] = useState(0);
  const [cleanView, setCleanView] = useState(false);
  const [hold2x, setHold2x] = useState(false);
  const [seekBadge, setSeekBadge] = useState<string | null>(null);
  const [qualityMode, setQualityMode] = useState<'تلقائي' | '1080p' | '720p' | '480p' | 'توفير'>('تلقائي');
  const [inWatchLater, setInWatchLater] = useState<boolean>(() =>
    loadVideoPlaylists().some((p) => p.id === 'watch_later' && p.videoKeys.includes(cacheKey))
  );

  const objectUrlRef = useRef<string | null>(null);
  const triedDataUrlFallbackRef = useRef(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const theaterVideoRef = useRef<HTMLVideoElement | null>(null);
  const shouldAutoPlayAfterLoadRef = useRef(false);
  const appliedInitialResumeRef = useRef(false);
  const holdTimerRef = useRef<number | null>(null);
  const preHoldSpeedRef = useRef<number>(1);
  const lastTapRef = useRef<{ time: number; side: 'left' | 'right' }>({ time: 0, side: 'right' });

  const revokeOwnedObjectUrl = useCallback(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  }, []);

  const applyBlob = useCallback(
    (blob: Blob) => {
      revokeOwnedObjectUrl();
      const url = URL.createObjectURL(blob);
      objectUrlRef.current = url;
      setPlaybackUrl(url);
      setCachedOffline(true);
      setErrorState(false);
      setMissingOnDevice(false);
      setAwaitingTap(false);
    },
    [revokeOwnedObjectUrl]
  );

  const loadVideo = useCallback(
    async (autoPlayAfter = false, forceRefresh = false) => {
      if (loading && !forceRefresh) return;
      shouldAutoPlayAfterLoadRef.current = autoPlayAfter;
      setErrorState(false);
      setMissingOnDevice(false);
      setAwaitingTap(false);
      triedDataUrlFallbackRef.current = false;

      // Case 1: Remote HTTP(S) URL streams natively with range requests
      if (isRemoteHttpVideoUrl(srcUrl) && !forceRefresh) {
        revokeOwnedObjectUrl();
        setPlaybackUrl(srcUrl!);
        return;
      }

      // Case 2: Already a fresh local blob: URL (e.g. instant preview right after picking)
      if (srcUrl && srcUrl.startsWith('blob:') && !chunkCount && !forceRefresh) {
        setPlaybackUrl(srcUrl);
        return;
      }

      setLoading(true);
      setProgress(5);
      setCheckedCloudEmpty(false);
      setRepairError(null);
      try {
        let effectiveChunks = chunkCount;
        let effectiveSrc = srcUrl;
        let effectiveMime = mimeType;

        // On explicit cloud refresh, query the latest Firestore post document too (catches newly repaired/uploaded posts)
        if (forceRefresh && chunkCollectionPath && (chunkCollectionPath[0] === 'posts' || chunkCollectionPath[2] === 'private_posts')) {
          const latest = await fetchLatestPostVideoMeta(cacheKey, postPrivacy, postAuthorId);
          if (latest) {
            if (typeof latest.mediaChunkCount === 'number' && latest.mediaChunkCount > 0) {
              effectiveChunks = latest.mediaChunkCount;
            }
            if (latest.mediaUrl) effectiveSrc = latest.mediaUrl;
            if (latest.mediaMimeType) effectiveMime = latest.mediaMimeType;
          }
        }

        if (isRemoteHttpVideoUrl(effectiveSrc)) {
          revokeOwnedObjectUrl();
          setPlaybackUrl(effectiveSrc!);
          return;
        }

        const blob = await resolveSharedVideoBlob({
          cacheKey,
          collectionSegments:
            chunkCollectionPath && chunkCollectionPath.length >= 2
              ? chunkCollectionPath
              : undefined,
          inlineDataUrl: effectiveSrc && effectiveSrc.startsWith('data:') ? effectiveSrc : undefined,
          fileName,
          mimeType: effectiveMime,
          expectedChunks: effectiveChunks && effectiveChunks > 0 ? effectiveChunks : undefined,
          forceRefresh,
          onProgress: (p) => setProgress(p),
        });
        if (blob) {
          applyBlob(blob);
        } else if (effectiveSrc && effectiveSrc.startsWith('data:') && !forceRefresh) {
          const directBlob = dataUrlToBlob(effectiveSrc, effectiveMime || 'video/mp4');
          if (directBlob) applyBlob(directBlob);
          else setPlaybackUrl(effectiveSrc);
        } else {
          setMissingOnDevice(true);
          if (forceRefresh) setCheckedCloudEmpty(true);
        }
      } catch {
        setErrorState(true);
      } finally {
        setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cacheKey, chunkPathKey, chunkCount, srcUrl, fileName, mimeType, postPrivacy, postAuthorId, applyBlob, revokeOwnedObjectUrl]
  );

  const handleRepairPickFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !postAuthorId) return;
    if (!isLikelyVideoFile(file)) {
      setRepairError('يرجى اختيار ملف فيديو صالح.');
      return;
    }
    if (file.size > MAX_CLOUD_VIDEO_BYTES) {
      setRepairError('حجم الفيديو يتجاوز 40 ميجابايت — يرجى تقصيره أو ضغطه.');
      return;
    }
    setRepairing(true);
    setRepairProgress(4);
    setRepairError(null);
    try {
      await repairPostVideoUpload({
        postId: cacheKey,
        authorId: postAuthorId,
        privacy: postPrivacy,
        file,
        onProgress: (p) => setRepairProgress(p),
      });
      await loadVideo(true, false);
    } catch {
      setRepairError('تعذر رفع الفيديو للسحابة — تأكد من الاتصال بالإنترنت.');
    } finally {
      setRepairing(false);
    }
  };

  useEffect(() => {
    let active = true;
    revokeOwnedObjectUrl();
    setPlaybackUrl(null);
    setErrorState(false);
    setMissingOnDevice(false);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setDimensions(null);
    setCachedOffline(false);
    triedDataUrlFallbackRef.current = false;
    shouldAutoPlayAfterLoadRef.current = autoPlayOnReady;
    appliedInitialResumeRef.current = false;

    const savedPos = getVideoResumeTime(cacheKey);
    setResumePromptSec(savedPos);

    const init = async () => {
      if (isRemoteHttpVideoUrl(srcUrl)) {
        if (active) setPlaybackUrl(srcUrl!);
        return;
      }

      // Check local IndexedDB cache first for instant 0ms offline replay
      const cached = await isVideoCachedLocally(cacheKey);
      if (!active) return;

      if (cached) {
        setCachedOffline(true);
        void loadVideo(false);
        return;
      }

      // Small inline data URL videos convert to Blob URL immediately for smooth seeking
      if (srcUrl && srcUrl.startsWith('data:')) {
        void loadVideo(false);
        return;
      }

      // Fresh local blob URL preview
      if (srcUrl && srcUrl.startsWith('blob:')) {
        setPlaybackUrl(srcUrl);
        return;
      }

      // Cloud chunked videos: auto-load clips up to user preference (default 5MB), tap-to-load larger ones
      if (chunkCount && chunkCount > 0 && chunkPathKey) {
        const autoMb = Math.max(1, loadVideoPrefs().autoLoadUpToMb || 5);
        const isAutoSize = !sizeBytes || sizeBytes <= autoMb * 1024 * 1024;
        if (isAutoSize && !compact) {
          void loadVideo(false);
        } else {
          setAwaitingTap(true);
        }
        return;
      }

      setMissingOnDevice(true);
    };

    void init();

    return () => {
      active = false;
      revokeOwnedObjectUrl();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cacheKey, srcUrl, chunkCount, chunkPathKey]);

  // Sync external overrides when provided (Reels 2050 studio mode)
  useEffect(() => {
    if (externalMuted !== undefined) setMuted(externalMuted);
  }, [externalMuted]);

  useEffect(() => {
    if (externalLoop !== undefined) setLoop(externalLoop);
  }, [externalLoop]);

  useEffect(() => {
    if (externalPlaybackRate !== undefined) setSpeed(externalPlaybackRate);
  }, [externalPlaybackRate]);

  // Apply playback preferences to active video element
  useEffect(() => {
    const el = theaterOpen ? theaterVideoRef.current : videoRef.current;
    if (!el) return;
    el.playbackRate = speed;
    el.muted = compact ? true : muted;
    el.loop = loop;
    if (externalVolume !== undefined && Number.isFinite(externalVolume)) {
      el.volume = Math.max(0, Math.min(1, externalVolume));
    }
  }, [speed, muted, loop, compact, playbackUrl, theaterOpen, externalVolume]);

  useEffect(() => {
    if (playbackUrl && (shouldAutoPlayAfterLoadRef.current || autoPlayOnReady) && videoRef.current) {
      shouldAutoPlayAfterLoadRef.current = false;
      void videoRef.current.play().catch(() => {});
    }
  }, [playbackUrl, autoPlayOnReady]);

  // Keyboard shortcuts while Theater fullscreen modal is open
  useEffect(() => {
    if (!theaterOpen) return;
    const onKey = (e: KeyboardEvent) => {
      const v = theaterVideoRef.current;
      if (e.key === 'Escape') {
        setTheaterOpen(false);
      } else if (e.key === ' ' && v) {
        e.preventDefault();
        if (v.paused) void v.play().catch(() => {});
        else v.pause();
      } else if (e.key === 'ArrowRight' && v) {
        v.currentTime = Math.min(v.duration || v.currentTime + 5, v.currentTime + 5);
      } else if (e.key === 'ArrowLeft' && v) {
        v.currentTime = Math.max(0, v.currentTime - 5);
      } else if (e.key.toLowerCase() === 'm') {
        setMuted((m) => {
          const next = !m;
          saveVideoPrefs({ muted: next });
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [theaterOpen]);

  const handleVideoError = () => {
    // Fallback for older Android APK WebViews where blob: URLs fail in <video>
    if (!triedDataUrlFallbackRef.current) {
      triedDataUrlFallbackRef.current = true;
      void loadFallbackVideoDataUrl(cacheKey, fileName).then((dataUrl) => {
        if (dataUrl) {
          revokeOwnedObjectUrl();
          setPlaybackUrl(dataUrl);
          setErrorState(false);
        } else {
          setErrorState(true);
        }
      });
      return;
    }
    setErrorState(true);
  };

  const getActiveEl = () => (theaterOpen ? theaterVideoRef.current : videoRef.current);

  const togglePlay = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    const el = getActiveEl();
    if (!el) return;
    if (el.paused) void el.play().catch(() => {});
    else el.pause();
  };

  const seekBy = (delta: number, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const el = getActiveEl();
    if (!el) return;
    const cap = el.duration || duration || 0;
    el.currentTime = Math.max(0, Math.min(cap || el.currentTime + delta, el.currentTime + delta));
  };

  const handleCycleSpeed = (e: React.MouseEvent) => {
    e.stopPropagation();
    const idx = SPEED_OPTIONS.indexOf(speed as (typeof SPEED_OPTIONS)[number]);
    const next = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
    setSpeed(next);
    saveVideoPrefs({ playbackRate: next });
    const el = getActiveEl();
    if (el) el.playbackRate = next;
  };

  const handleToggleLoop = (e: React.MouseEvent) => {
    e.stopPropagation();
    setLoop((prev) => {
      const next = !prev;
      saveVideoPrefs({ loop: next });
      return next;
    });
  };

  const handleToggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    setMuted((prev) => {
      const next = !prev;
      saveVideoPrefs({ muted: next });
      return next;
    });
  };

  const handlePiP = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const el = getActiveEl() as (HTMLVideoElement & {
      requestPictureInPicture?: () => Promise<unknown>;
    }) | null;
    if (!el || typeof el.requestPictureInPicture !== 'function') return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else {
        await el.requestPictureInPicture();
      }
    } catch {
      // Ignore unsupported PiP errors
    }
  };

  const handleSnapshot = (e: React.MouseEvent) => {
    e.stopPropagation();
    const el = getActiveEl();
    if (!el || !el.videoWidth || !el.videoHeight) return;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = el.videoWidth;
      canvas.height = el.videoHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(el, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `snapshot_${(fileName || 'video').replace(/\.[^.]+$/, '')}_${Math.floor(el.currentTime)}s.png`;
      a.click();
      setSnapshotNotice(true);
      window.setTimeout(() => setSnapshotNotice(false), 1800);
    } catch {
      // Cross-origin canvas taint
    }
  };

  const handleDownload = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const outName = fileName || 'assem_video.mp4';
    const blob = await loadLocalMediaBlob(cacheKey, fileName);
    if (blob) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = outName;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      return;
    }
    if (playbackUrl) {
      const a = document.createElement('a');
      a.href = playbackUrl;
      a.download = outName;
      a.click();
    }
  };

  const handleOpenTheater = (e: React.MouseEvent) => {
    e.stopPropagation();
    const prevTime = videoRef.current?.currentTime || currentTime;
    videoRef.current?.pause();
    setTheaterOpen(true);
    window.setTimeout(() => {
      if (theaterVideoRef.current) {
        theaterVideoRef.current.currentTime = prevTime;
        theaterVideoRef.current.playbackRate = speed;
        void theaterVideoRef.current.play().catch(() => {});
      }
    }, 60);
  };

  // Expose imperative actions to parent studio (Reels 2050)
  useEffect(() => {
    if (!externalControlRef) return;
    externalControlRef.current = {
      togglePlay: () => {
        const el = getActiveEl();
        if (!el) return;
        if (el.paused) void el.play().catch(() => {});
        else el.pause();
      },
      seekTo: (sec: number) => {
        const el = getActiveEl();
        if (!el) return;
        el.currentTime = Math.max(0, Math.min(el.duration || sec, sec));
        setCurrentTime(el.currentTime);
      },
      captureSnapshot: () => {
        const el = getActiveEl();
        if (!el || !el.videoWidth || !el.videoHeight) return;
        try {
          const canvas = document.createElement('canvas');
          canvas.width = el.videoWidth;
          canvas.height = el.videoHeight;
          const ctx = canvas.getContext('2d');
          if (!ctx) return;
          if (videoFilterCss) ctx.filter = videoFilterCss;
          ctx.drawImage(el, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/png');
          const a = document.createElement('a');
          a.href = dataUrl;
          a.download = `reel_snapshot_${Math.floor(el.currentTime)}s.png`;
          a.click();
          setSnapshotNotice(true);
          window.setTimeout(() => setSnapshotNotice(false), 1800);
        } catch {
          // Cross-origin canvas taint
        }
      },
      triggerPiP: async () => {
        const el = getActiveEl() as (HTMLVideoElement & {
          requestPictureInPicture?: () => Promise<unknown>;
        }) | null;
        if (!el || typeof el.requestPictureInPicture !== 'function') return;
        try {
          if (document.pictureInPictureElement) {
            await document.exitPictureInPicture();
          } else {
            await el.requestPictureInPicture();
          }
        } catch {
          // Ignore unsupported PiP errors
        }
      },
      openTheater: () => {
        const prevTime = videoRef.current?.currentTime || currentTime;
        videoRef.current?.pause();
        setTheaterOpen(true);
        window.setTimeout(() => {
          if (theaterVideoRef.current) {
            theaterVideoRef.current.currentTime = prevTime;
            theaterVideoRef.current.playbackRate = speed;
            void theaterVideoRef.current.play().catch(() => {});
          }
        }, 60);
      },
      download: async () => {
        const outName = fileName || 'assem_reel.mp4';
        const blob = await loadLocalMediaBlob(cacheKey, fileName);
        if (blob) {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = outName;
          a.click();
          window.setTimeout(() => URL.revokeObjectURL(url), 1500);
          return;
        }
        if (playbackUrl) {
          const a = document.createElement('a');
          a.href = playbackUrl;
          a.download = outName;
          a.click();
        }
      },
    };
    return () => {
      externalControlRef.current = null;
    };
  });

  if (playbackUrl && !errorState) {
    const fitClass = objectFit === 'cover' ? 'object-cover' : 'object-contain';
    return (
      <>
        <div
          dir="rtl"
          className={`relative bg-black overflow-hidden rounded-xl group select-none ${
            hideBuiltInControls ? 'w-full h-full' : ''
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          <video
            ref={videoRef}
            key={playbackUrl}
            src={playbackUrl}
            poster={posterUrl}
            muted={compact ? true : muted}
            loop={loop}
            playsInline
            preload="metadata"
            style={videoFilterCss ? { filter: videoFilterCss } : undefined}
            onPointerDown={() => {
              if (compact || hideBuiltInControls) return;
              if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
              holdTimerRef.current = window.setTimeout(() => {
                const v = videoRef.current;
                if (!v || v.paused) return;
                preHoldSpeedRef.current = v.playbackRate;
                v.playbackRate = 2;
                setHold2x(true);
              }, 420);
            }}
            onPointerUp={() => {
              if (holdTimerRef.current) {
                window.clearTimeout(holdTimerRef.current);
                holdTimerRef.current = null;
              }
              if (hold2x && videoRef.current) {
                videoRef.current.playbackRate = preHoldSpeedRef.current || speed;
                setHold2x(false);
              }
            }}
            onPointerLeave={() => {
              if (holdTimerRef.current) {
                window.clearTimeout(holdTimerRef.current);
                holdTimerRef.current = null;
              }
              if (hold2x && videoRef.current) {
                videoRef.current.playbackRate = preHoldSpeedRef.current || speed;
                setHold2x(false);
              }
            }}
            onClick={
              compact || hideBuiltInControls
                ? undefined
                : (e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const side: 'left' | 'right' =
                      e.clientX < rect.left + rect.width / 2 ? 'left' : 'right';
                    const now = Date.now();
                    if (now - lastTapRef.current.time < 280 && lastTapRef.current.side === side) {
                      const delta = side === 'right' ? 10 : -10;
                      seekBy(delta, e);
                      setSeekBadge(delta > 0 ? '+10ث »' : '« -10ث');
                      window.setTimeout(() => setSeekBadge(null), 700);
                      lastTapRef.current = { time: 0, side };
                      return;
                    }
                    lastTapRef.current = { time: now, side };
                    togglePlay();
                  }
            }
            onPlay={() => {
              setIsPlaying(true);
              onProgressChange?.(videoRef.current?.currentTime || 0, videoRef.current?.duration || 0, true);
            }}
            onPause={() => {
              setIsPlaying(false);
              onProgressChange?.(videoRef.current?.currentTime || 0, videoRef.current?.duration || 0, false);
            }}
            onLoadedMetadata={(e) => {
              const v = e.currentTarget;
              setDuration(v.duration || 0);
              if (v.videoWidth && v.videoHeight) {
                setDimensions({ w: v.videoWidth, h: v.videoHeight });
              }
              v.playbackRate = speed;
              if (externalVolume !== undefined) {
                v.volume = Math.max(0, Math.min(1, externalVolume));
              }
              onProgressChange?.(v.currentTime, v.duration || 0, !v.paused);
              if (!appliedInitialResumeRef.current) {
                appliedInitialResumeRef.current = true;
              }
            }}
            onTimeUpdate={(e) => {
              const v = e.currentTarget;
              setCurrentTime(v.currentTime);
              onProgressChange?.(v.currentTime, v.duration || 0, !v.paused);
              if (v.duration > 10 && Math.floor(v.currentTime) % 3 === 0) {
                saveVideoResumeTime(cacheKey, v.currentTime, v.duration);
              }
            }}
            onEnded={() => {
              setIsPlaying(false);
              onProgressChange?.(duration, duration, false);
              if (duration > 0) saveVideoResumeTime(cacheKey, 0, duration);
              onPlaybackEnded?.();
            }}
            onError={handleVideoError}
            className={`w-full bg-black ${fitClass} block cursor-pointer ${
              compact ? 'max-h-24 pointer-events-none' : hideBuiltInControls ? 'h-full' : 'max-h-[420px]'
            } ${className}`}
          />

          {/* Snapshot toast overlay */}
          {snapshotNotice && (
            <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-full bg-emerald-500/90 text-slate-950 text-[11px] font-bold shadow">
              تم التقاط وحفظ اللقطة ✓
            </div>
          )}

          {/* Resume prompt chip */}
          {!compact && resumePromptSec >= 2 && currentTime < 1 && !isPlaying && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (videoRef.current) {
                  videoRef.current.currentTime = resumePromptSec;
                  void videoRef.current.play().catch(() => {});
                }
                setResumePromptSec(0);
              }}
              className="absolute top-2.5 right-2.5 z-10 inline-flex items-center gap-1.5 rounded-full bg-amber-400/95 hover:bg-amber-300 text-slate-950 px-3 py-1 text-[11px] font-bold shadow-lg cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              استئناف من {formatClock(resumePromptSec)}
            </button>
          )}

          {/* Offline-ready & Info micro badge */}
          {!compact && (cachedOffline || dimensions || sizeBytes) && (
            <div className="absolute top-2.5 left-2.5 z-10 flex items-center gap-1.5 pointer-events-none opacity-85 group-hover:opacity-100 transition">
              {cachedOffline && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-950/85 border border-emerald-400/40 px-2 py-0.5 text-[10px] font-bold text-emerald-200 backdrop-blur-sm">
                  <CheckCircle2 className="w-3 h-3" />
                  جاهز بلا إنترنت
                </span>
              )}
              {(dimensions || sizeBytes) && (
                <span className="hidden sm:inline-block rounded-full bg-slate-950/80 border border-white/15 px-2 py-0.5 text-[10px] font-bold text-slate-200 backdrop-blur-sm tabular-nums">
                  {dimensions ? `${dimensions.w}×${dimensions.h}` : ''}
                  {dimensions && sizeBytes ? ' · ' : ''}
                  {formatSize(sizeBytes)}
                </span>
              )}
            </div>
          )}

          {/* Big Center Play Button when paused */}
          {!compact && !hideBuiltInControls && !isPlaying && (
            <button
              type="button"
              onClick={togglePlay}
              aria-label="تشغيل الفيديو"
              className="absolute inset-0 m-auto w-14 h-14 rounded-full bg-cyan-500/80 hover:bg-cyan-400/90 border-2 border-white/85 flex items-center justify-center shadow-[0_0_28px_rgba(34,211,238,0.5)] cursor-pointer transition-transform hover:scale-105"
            >
              <Play className="w-6 h-6 text-white fill-white mr-[-2px]" />
            </button>
          )}

          {/* Rich Custom Controls Bar */}
          {!compact && !hideBuiltInControls && !cleanView && (
            <div className="bg-gradient-to-t from-slate-950 via-slate-950/95 to-slate-900/75 px-2.5 pt-2 pb-2 space-y-1.5 border-t border-white/10">
              {/* Scrub Timeline */}
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold text-cyan-200 tabular-nums w-9 text-center">
                  {formatClock(currentTime)}
                </span>
                <input
                  type="range"
                  dir="ltr"
                  min={0}
                  max={duration || 1}
                  step={0.1}
                  value={Math.min(currentTime, duration || 1)}
                  onChange={(e) => {
                    const t = Number(e.target.value);
                    setCurrentTime(t);
                    if (videoRef.current) videoRef.current.currentTime = t;
                  }}
                  className="flex-1 h-1.5 accent-cyan-400 cursor-pointer"
                />
                <span className="text-[10px] font-bold text-slate-400 tabular-nums w-9 text-center">
                  {formatClock(duration)}
                </span>
              </div>

              {/* Pro Gesture Badges */}
              {hold2x && (
                <div className="absolute top-3 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-full bg-amber-400 text-slate-950 text-[11px] font-extrabold shadow-lg pointer-events-none">
                  » 2x تسريع مؤقت
                </div>
              )}
              {seekBadge && (
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 px-3 py-1.5 rounded-2xl bg-black/75 border border-cyan-400/50 text-cyan-200 text-sm font-extrabold pointer-events-none">
                  {seekBadge}
                </div>
              )}

              {/* Action Buttons Row */}
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={togglePlay}
                    title={isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
                    className="p-1.5 rounded-lg bg-cyan-500/25 hover:bg-cyan-500/40 text-cyan-100 cursor-pointer"
                  >
                    {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={(e) => seekBy(-10, e)}
                    title="رجوع 10 ثوانٍ"
                    className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-slate-200 cursor-pointer"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => seekBy(10, e)}
                    title="تقديم 10 ثوانٍ"
                    className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-slate-200 cursor-pointer"
                  >
                    <SkipBack className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleMute}
                    title={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
                    className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-slate-200 cursor-pointer"
                  >
                    {muted ? <VolumeX className="w-3.5 h-3.5 text-rose-300" /> : <Volume2 className="w-3.5 h-3.5" />}
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleCycleSpeed}
                    title="تغيير سرعة التشغيل"
                    className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/15 text-[10px] font-bold text-amber-200 tabular-nums cursor-pointer"
                  >
                    {speed}x
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleLoop}
                    title={loop ? 'إيقاف التكرار' : 'تكرار الفيديو تلقائياً'}
                    className={`p-1.5 rounded-lg cursor-pointer ${
                      loop ? 'bg-amber-400/25 text-amber-200 border border-amber-400/40' : 'bg-white/5 hover:bg-white/15 text-slate-300'
                    }`}
                  >
                    <Repeat className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleSnapshot}
                    title="التقاط صورة من اللقطة الحالية"
                    className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-slate-200 cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => void handlePiP(e)}
                    title="صورة داخل صورة (PiP)"
                    className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-slate-200 cursor-pointer"
                  >
                    <PictureInPicture2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => void handleDownload(e)}
                    title="تنزيل الفيديو على جهازك"
                    className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-emerald-300 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const opts: Array<'تلقائي' | '1080p' | '720p' | '480p' | 'توفير'> = [
                        'تلقائي',
                        '1080p',
                        '720p',
                        '480p',
                        'توفير',
                      ];
                      setQualityMode((q) => opts[(opts.indexOf(q) + 1) % opts.length]);
                    }}
                    title="جودة التشغيل"
                    className="px-1.5 py-1 rounded-lg bg-white/5 hover:bg-white/15 text-[10px] font-bold text-cyan-200 cursor-pointer"
                  >
                    {qualityMode}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const added = toggleVideoInPlaylist(cacheKey, 'watch_later');
                      setInWatchLater(added);
                    }}
                    title={inWatchLater ? 'إزالة من المشاهدة لاحقاً' : 'حفظ في المشاهدة لاحقاً'}
                    className={`p-1.5 rounded-lg cursor-pointer ${
                      inWatchLater
                        ? 'bg-amber-400/25 text-amber-200 border border-amber-400/40'
                        : 'bg-white/5 hover:bg-white/15 text-slate-200'
                    }`}
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setCleanView((v) => !v)}
                    title={cleanView ? 'إظهار الأزرار' : 'مشاهدة صافية'}
                    className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-slate-200 cursor-pointer"
                  >
                    {cleanView ? <Eye className="w-3.5 h-3.5 text-amber-300" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenTheater}
                    title="عرض سينمائي مكبّر"
                    className="p-1.5 rounded-lg bg-white/10 hover:bg-cyan-500/30 text-cyan-200 cursor-pointer"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}
          {cleanView && !compact && !hideBuiltInControls && (
            <button
              type="button"
              onClick={() => setCleanView(false)}
              title="إظهار أدوات المشغّل"
              className="absolute bottom-2 left-2 p-1.5 rounded-lg bg-black/55 text-white/80 hover:text-white cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Fullscreen Theater Modal */}
        {theaterOpen && (
          <div
            dir="rtl"
            onClick={() => setTheaterOpen(false)}
            className="fixed inset-0 z-[260] bg-black/95 backdrop-blur-lg flex flex-col items-center justify-center p-3 sm:p-6 gap-3"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-5xl flex items-center justify-between text-white"
            >
              <div className="min-w-0">
                <p className="text-sm font-bold truncate">{fileName || 'عرض سينمائي'}</p>
                <p className="text-[11px] text-slate-400">
                  اختصارات: مسافة للتشغيل/الإيقاف · الأسهم للتقديم/الرجوع · M لكتم الصوت · Esc للإغلاق
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleSnapshot}
                  className="inline-flex items-center gap-1 rounded-xl bg-white/10 hover:bg-white/20 px-3 py-1.5 text-xs font-bold cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  لقطة
                </button>
                <button
                  type="button"
                  onClick={(e) => void handleDownload(e)}
                  className="inline-flex items-center gap-1 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/40 text-emerald-100 px-3 py-1.5 text-xs font-bold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  تنزيل
                </button>
                <button
                  type="button"
                  onClick={() => setTheaterOpen(false)}
                  className="w-9 h-9 rounded-full bg-rose-600/85 hover:bg-rose-500 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <video
              ref={theaterVideoRef}
              src={playbackUrl}
              poster={posterUrl}
              controls
              loop={loop}
              muted={muted}
              playsInline
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-5xl max-h-[82vh] rounded-2xl border border-cyan-400/30 bg-black object-contain shadow-2xl"
            />
          </div>
        )}
      </>
    );
  }

  if (loading) {
    return (
      <div className="relative bg-slate-950 overflow-hidden min-h-[160px] flex items-center justify-center rounded-xl">
        {posterUrl && (
          <img
            src={posterUrl}
            alt={fileName || 'معاينة الفيديو'}
            className={`w-full object-cover opacity-50 blur-[1px] ${
              compact ? 'max-h-24' : 'max-h-72'
            }`}
          />
        )}
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/65 p-4 text-center">
          <Loader2 className="w-7 h-7 text-cyan-300 animate-spin" />
          <p className="text-xs font-bold text-white">
            جاري تحميل الفيديو والتحقق من سلامته… {progress}%
          </p>
          <div className="w-44 max-w-full h-1.5 rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full bg-gradient-to-l from-cyan-400 to-amber-300 transition-all duration-200"
              style={{ width: `${Math.max(8, progress)}%` }}
            />
          </div>
        </div>
      </div>
    );
  }

  if (awaitingTap) {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          void loadVideo(true);
        }}
        className="relative w-full block bg-slate-950 overflow-hidden rounded-xl group cursor-pointer"
      >
        {posterUrl ? (
          <img
            src={posterUrl}
            alt={fileName || 'تشغيل الفيديو'}
            className={`w-full object-cover opacity-85 group-hover:opacity-100 transition ${
              compact ? 'max-h-24' : 'max-h-80'
            }`}
          />
        ) : (
          <div className={compact ? 'h-24' : 'h-48'} />
        )}
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/45 group-hover:bg-slate-950/35 transition p-3">
          <span className="w-12 h-12 rounded-full bg-cyan-500/85 border-2 border-white/80 flex items-center justify-center shadow-[0_0_24px_rgba(34,211,238,0.55)] group-hover:scale-105 transition">
            <Play className="w-5 h-5 text-white fill-white mr-[-2px]" />
          </span>
          {!compact && (
            <span className="px-3 py-1 rounded-full bg-slate-950/85 border border-white/15 text-[11px] font-bold text-white">
              تحميل وتشغيل الفيديو {sizeBytes ? `(${formatSize(sizeBytes)})` : ''}
            </span>
          )}
        </div>
      </button>
    );
  }

  if (errorState || missingOnDevice) {
    const isTrulyMissingInCloud =
      !errorState && (!chunkCount || chunkCount <= 0 || checkedCloudEmpty);
    return (
      <div className="flex flex-col items-center justify-center gap-2.5 py-6 px-4 text-center bg-slate-950/90 text-slate-200 rounded-xl">
        <input
          ref={repairInputRef}
          type="file"
          accept="video/*,.mp4,.mov,.m4v,.webm,.3gp,.mkv"
          onChange={(e) => void handleRepairPickFile(e)}
          className="hidden"
        />
        <Film className="w-7 h-7 text-cyan-300" />
        <p className="text-xs font-bold leading-relaxed max-w-sm">
          {errorState
            ? fileName || 'تعذر تشغيل هذا التنسيق داخل المشغل'
            : checkedCloudEmpty && (!chunkCount || chunkCount <= 0)
            ? 'تم فحص السحابة: لم يتم رفع ملف هذا الفيديو بعد (نُشر قبل التحديث أو تجاوز الحد السابق). أعد رفعه من جهاز الناشر ليعمل لدى الجميع.'
            : chunkCount && chunkCount > 0
            ? 'الفيديو قيد المزامنة السحابية — اضغط لإعادة التحميل'
            : 'هذا الفيديو غير محفوظ في السحابة بعد — اضغط فحص السحابة أو أعد رفعه ليعمل لجميع الأعضاء'}
        </p>

        {repairing && (
          <div className="w-48 max-w-full space-y-1">
            <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full bg-gradient-to-l from-emerald-400 to-cyan-400 transition-all duration-200"
                style={{ width: `${Math.max(5, repairProgress)}%` }}
              />
            </div>
            <p className="text-[11px] font-bold text-emerald-300">
              جاري رفع الفيديو للجميع… {repairProgress}%
            </p>
          </div>
        )}

        {repairError && (
          <p className="text-[11px] font-bold text-rose-300">{repairError}</p>
        )}

        <div className="flex flex-wrap items-center justify-center gap-2">
          {canRepair && !repairing && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                repairInputRef.current?.click();
              }}
              className="px-3.5 py-1.5 rounded-lg bg-gradient-to-l from-emerald-400 to-cyan-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>إعادة رفع الفيديو ليعمل للجميع</span>
            </button>
          )}
          <button
            type="button"
            disabled={repairing}
            onClick={(e) => {
              e.stopPropagation();
              void loadVideo(true, true);
            }}
            className="px-3 py-1.5 rounded-lg bg-cyan-500/25 hover:bg-cyan-500/40 border border-cyan-400/50 text-cyan-100 text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{isTrulyMissingInCloud ? 'فحص السحابة مجدداً' : 'إعادة التحميل من السحابة'}</span>
          </button>
          {(!isTrulyMissingInCloud || Boolean(srcUrl)) && (
            <button
              type="button"
              onClick={(e) => void handleDownload(e)}
              className="px-3 py-1.5 rounded-lg bg-amber-500/25 hover:bg-amber-500/40 border border-amber-400/50 text-amber-100 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>تنزيل</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="h-32 rounded-xl bg-slate-950 flex items-center justify-center">
      <Loader2 className="w-5 h-5 text-cyan-400 animate-spin" />
    </div>
  );
};
