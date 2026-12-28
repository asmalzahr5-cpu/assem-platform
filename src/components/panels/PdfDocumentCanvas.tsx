import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Download,
  FileText,
  FolderPlus,
  Loader2,
  RotateCcw,
  Send,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { recordDownloadedItem } from '../../utils/downloadsTracker';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export type PdfPaperTheme = 'white' | 'warm' | 'night' | 'cosmic';
export type PdfViewMode = 'continuous' | 'single';

interface PdfPageCanvasItemProps {
  pdfDoc: pdfjsLib.PDFDocumentProxy;
  pageNumber: number;
  numPages: number;
  targetWidth: number;
  paperTheme: PdfPaperTheme;
  eager?: boolean;
  onVisible?: (pageNumber: number) => void;
}

const PdfPageCanvasItem: React.FC<PdfPageCanvasItemProps> = ({
  pdfDoc,
  pageNumber,
  numPages,
  targetWidth,
  paperTheme,
  eager = false,
  onVisible,
}) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [inView, setInView] = useState(eager);
  const [aspectRatio, setAspectRatio] = useState(0.707);
  const [rendered, setRendered] = useState(false);

  useEffect(() => {
    if (eager) {
      setInView(true);
      return;
    }
    const el = wrapperRef.current;
    if (!el) return;

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setInView(true);
            if (entry.intersectionRatio >= 0.35) {
              onVisible?.(pageNumber);
            }
          }
        }
      },
      { rootMargin: '600px 0px', threshold: [0.01, 0.35] }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [eager, onVisible, pageNumber]);

  useEffect(() => {
    if (!inView || !canvasRef.current) return;
    let cancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;

    const draw = async () => {
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled || !canvasRef.current) return;

        const baseVp = page.getViewport({ scale: 1 });
        if (baseVp.width > 0 && baseVp.height > 0) {
          setAspectRatio(baseVp.width / baseVp.height);
        }

        const safeWidth = Math.max(240, targetWidth);
        const cssScale = safeWidth / Math.max(1, baseVp.width);
        const dpr = Math.min(2.25, window.devicePixelRatio || 1);
        const viewport = page.getViewport({ scale: cssScale * dpr });

        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));

        // Clean pure white backing before PDF draw
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        renderTask = page.render({
          canvasContext: ctx,
          viewport,
          canvas,
        });
        await renderTask.promise;
        if (!cancelled) setRendered(true);
      } catch {
        // Cancelled or interrupted render task
      }
    };

    void draw();

    return () => {
      cancelled = true;
      if (renderTask) {
        try {
          renderTask.cancel();
        } catch {
          // Ignore
        }
      }
    };
  }, [pdfDoc, pageNumber, targetWidth, inView]);

  const filterStyle =
    paperTheme === 'night'
      ? 'invert(0.91) hue-rotate(180deg) contrast(0.95)'
      : paperTheme === 'warm'
      ? 'sepia(0.22) brightness(0.97) contrast(1.03)'
      : 'none';

  return (
    <div
      ref={wrapperRef}
      data-pdf-page={pageNumber}
      style={{ width: `${targetWidth}px`, maxWidth: '100%' }}
      className="mx-auto flex flex-col items-center"
    >
      <div
        style={{ aspectRatio: `${aspectRatio}` }}
        className={`w-full rounded-xl overflow-hidden shadow-[0_14px_40px_rgba(0,0,0,0.55)] border transition-colors ${
          paperTheme === 'night'
            ? 'border-slate-700 bg-slate-900'
            : paperTheme === 'warm'
            ? 'border-amber-200/50 bg-[#f6ecd8]'
            : 'border-white/20 bg-white'
        }`}
      >
        <canvas
          ref={canvasRef}
          style={{
            width: '100%',
            height: 'auto',
            display: 'block',
            filter: filterStyle,
            opacity: rendered ? 1 : 0.25,
            transition: 'opacity 180ms ease',
          }}
        />
      </div>
      <span className="mt-1.5 text-[11px] font-semibold text-slate-400 tabular-nums select-none">
        صفحة {pageNumber} من {numPages}
      </span>
    </div>
  );
};

export interface PdfDocumentCanvasProps {
  title: string;
  author?: string;
  libraryName?: string;
  pdfUrl?: string;
  blobUrl?: string | null;
  pdfBlob?: Blob | null;
  sourcePageUrl?: string;
  defaultViewMode?: PdfViewMode;
  defaultPaperTheme?: PdfPaperTheme;
  compactToolbar?: boolean;
  maxHeightClass?: string;
  onSavePdfToMyLibrary?: (file: File) => void;
  onPublishPdfToFeed?: (file: File, caption: string) => void;
  onToast?: (msg: string) => void;
}

export const PdfDocumentCanvas: React.FC<PdfDocumentCanvasProps> = ({
  title,
  author = 'مكتبة عاصم',
  libraryName = 'المكتبة الرقمية',
  pdfUrl,
  blobUrl,
  pdfBlob: initialBlob,
  sourcePageUrl,
  defaultViewMode = 'continuous',
  defaultPaperTheme = 'white',
  compactToolbar = false,
  maxHeightClass = 'flex-1 min-h-[380px]',
  onSavePdfToMyLibrary,
  onPublishPdfToFeed,
  onToast,
}) => {
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [loadedBlob, setLoadedBlob] = useState<Blob | null>(initialBlob ?? null);
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [viewMode, setViewMode] = useState<PdfViewMode>(defaultViewMode);
  const [paperTheme, setPaperTheme] = useState<PdfPaperTheme>(defaultPaperTheme);
  const [containerWidth, setContainerWidth] = useState(760);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [busyAction, setBusyAction] = useState<'save' | 'publish' | null>(null);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setViewMode(defaultViewMode);
  }, [defaultViewMode]);

  useEffect(() => {
    setPaperTheme(defaultPaperTheme);
  }, [defaultPaperTheme]);

  useEffect(() => {
    setZoom(1);
  }, [pdfUrl, blobUrl, initialBlob]);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const updateWidth = () => {
      const w = el.clientWidth;
      if (w > 100) setContainerWidth(w);
    };
    updateWidth();
    const ro = new ResizeObserver(updateWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const proxyEndpoint = pdfUrl
    ? `/api/libraries/pdf?url=${encodeURIComponent(pdfUrl)}&title=${encodeURIComponent(title)}`
    : null;

  useEffect(() => {
    let cancelled = false;
    let activeTask: pdfjsLib.PDFDocumentLoadingTask | null = null;

    const load = async () => {
      setLoading(true);
      setErrorMsg(null);
      setPdfDoc(null);
      setNumPages(0);
      setCurrentPage(1);

      const commonPdfOptions = {
        cMapUrl: '/pdfjs/cmaps/',
        cMapPacked: true,
        standardFontDataUrl: '/pdfjs/standard_fonts/',
        iccUrl: '/pdfjs/iccs/',
        wasmUrl: '/pdfjs/wasm/',
        useSystemFonts: true,
        enableXfa: true,
      };

      try {
        let loadingTask: pdfjsLib.PDFDocumentLoadingTask;

        if (initialBlob) {
          const finalBlob =
            initialBlob.type === 'application/pdf'
              ? initialBlob
              : new Blob([initialBlob], { type: 'application/pdf' });
          setLoadedBlob(finalBlob);
          const buffer = await finalBlob.arrayBuffer();
          if (cancelled) return;
          loadingTask = pdfjsLib.getDocument({
            ...commonPdfOptions,
            data: new Uint8Array(buffer),
          });
        } else if (blobUrl) {
          const resp = await fetch(blobUrl);
          if (!resp.ok) throw new Error('تعذر قراءة ملف PDF المحلي.');
          const buffer = await resp.arrayBuffer();
          if (cancelled) return;
          setLoadedBlob(new Blob([buffer], { type: 'application/pdf' }));
          loadingTask = pdfjsLib.getDocument({
            ...commonPdfOptions,
            data: new Uint8Array(buffer),
          });
        } else if (proxyEndpoint) {
          setLoadedBlob(null);
          // Progressive HTTP Range + Stream loading with 512KB chunks cuts round-trips 4x
          // while still opening Page 1 immediately without waiting for the entire file.
          loadingTask = pdfjsLib.getDocument({
            ...commonPdfOptions,
            url: proxyEndpoint,
            rangeChunkSize: 524288,
            disableAutoFetch: true,
            disableStream: false,
          });
        } else {
          throw new Error('لم يتم توفير مصدر صالح لملف PDF.');
        }

        activeTask = loadingTask;
        let doc: pdfjsLib.PDFDocumentProxy;
        try {
          if (proxyEndpoint) {
            doc = await Promise.race([
              loadingTask.promise,
              new Promise<never>((_, reject) =>
                setTimeout(() => reject(new Error('range_load_timeout')), 18000)
              ),
            ]);
          } else {
            doc = await loadingTask.promise;
          }
        } catch (rangeErr) {
          if (cancelled || !proxyEndpoint) {
            throw rangeErr;
          }
          // Fallback: fetch full PDF bytes directly via server proxy when range streaming stalls or is rejected
          try {
            void loadingTask.destroy();
          } catch {
            // Ignore cleanup errors
          }
          const resp = await fetch(proxyEndpoint, {
            signal: AbortSignal.timeout(45000),
          });
          if (!resp.ok) {
            throw new Error('تعذر جلب ملف PDF من المصدر حالياً.');
          }
          const buffer = await resp.arrayBuffer();
          if (cancelled) return;
          if (buffer.byteLength < 64) {
            throw new Error('ملف PDF المستلم فارغ أو غير مكتمل.');
          }
          setLoadedBlob(new Blob([buffer], { type: 'application/pdf' }));
          const fallbackTask = pdfjsLib.getDocument({
            ...commonPdfOptions,
            data: new Uint8Array(buffer),
          });
          activeTask = fallbackTask;
          doc = await fallbackTask.promise;
        }

        if (cancelled) {
          void activeTask.destroy();
          return;
        }
        setPdfDoc(doc);
        setNumPages(doc.numPages);
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(
            err instanceof Error
              ? err.message
              : 'تعذر فتح ملف PDF داخل التطبيق حالياً.'
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();

    return () => {
      cancelled = true;
      if (activeTask) {
        void activeTask.destroy();
      }
    };
  }, [proxyEndpoint, blobUrl, initialBlob, reloadNonce]);

  const safeFileName = `${title.replace(/[\\/:*?"<>|]+/g, '_').slice(0, 80) || 'book'}.pdf`;

  const ensurePdfBlob = async (): Promise<Blob> => {
    if (loadedBlob) return loadedBlob;
    if (pdfDoc) {
      try {
        const bytes = await pdfDoc.getData();
        const copy = new Uint8Array(bytes.byteLength);
        copy.set(bytes);
        const blob = new Blob([copy], { type: 'application/pdf' });
        if (blob.size > 1000) {
          setLoadedBlob(blob);
          return blob;
        }
      } catch {
        // Fallback to direct fetch below
      }
    }
    if (proxyEndpoint) {
      const resp = await fetch(proxyEndpoint, { signal: AbortSignal.timeout(60000) });
      if (!resp.ok) throw new Error('تعذر جلب ملف PDF من المصدر');
      const blob = await resp.blob();
      setLoadedBlob(blob);
      return blob;
    }
    throw new Error('ملف PDF غير جاهز');
  };

  const handleDownloadPdf = async () => {
    if (loadedBlob) {
      const url = URL.createObjectURL(loadedBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = safeFileName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      await recordDownloadedItem({
        title,
        author,
        libraryName,
        fileName: safeFileName,
        fileType: 'pdf',
        sizeBytes: loadedBlob.size,
        pdfUrl,
        sourcePageUrl,
        blob: loadedBlob,
      });
      onToast?.(`تم تنزيل وحفظ ملف PDF: «${title}» في قائمة التنزيلات`);
      return;
    }

    if (pdfUrl) {
      const a = document.createElement('a');
      a.href = `/api/libraries/pdf?url=${encodeURIComponent(
        pdfUrl
      )}&title=${encodeURIComponent(title)}&download=1`;
      a.download = safeFileName;
      a.click();
      await recordDownloadedItem({
        title,
        author,
        libraryName,
        fileName: safeFileName,
        fileType: 'pdf',
        pdfUrl,
        sourcePageUrl,
      });
      onToast?.(`بدأ تنزيل ملف PDF: «${title}»`);
    }
  };

  const handleSaveToMyLib = async () => {
    if (!onSavePdfToMyLibrary || busyAction) return;
    setBusyAction('save');
    try {
      const blob = await ensurePdfBlob();
      const pdfFile = new File([blob], safeFileName, { type: 'application/pdf' });
      onSavePdfToMyLibrary(pdfFile);
    } catch {
      onToast?.('تعذر حفظ ملف PDF في مكتبتك حالياً');
    } finally {
      setBusyAction(null);
    }
  };

  const handlePublish = async () => {
    if (!onPublishPdfToFeed || busyAction) return;
    setBusyAction('publish');
    try {
      const blob = await ensurePdfBlob();
      const pdfFile = new File([blob], safeFileName, { type: 'application/pdf' });
      const caption = `📖 أشارككم كتاب «${title}»${author ? ` — ${author}` : ''} بصيغة PDF`;
      onPublishPdfToFeed(pdfFile, caption);
    } catch {
      onToast?.('تعذر تجهيز ملف PDF للنشر حالياً');
    } finally {
      setBusyAction(null);
    }
  };

  const jumpToPage = (target: number) => {
    if (!numPages) return;
    const safeTarget = Math.min(numPages, Math.max(1, target));
    setCurrentPage(safeTarget);
    if (viewMode === 'continuous' && scrollContainerRef.current) {
      const node = scrollContainerRef.current.querySelector(
        `[data-pdf-page="${safeTarget}"]`
      );
      if (node instanceof HTMLElement) {
        node.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    } else {
      scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Exact proportional width so pages never stretch or squash
  const baseRenderWidth = Math.max(
    260,
    Math.min(860, containerWidth - (containerWidth < 500 ? 20 : 48))
  );
  const targetPageWidth = Math.round(baseRenderWidth * zoom);

  const deskSurfaceClass =
    paperTheme === 'night'
      ? 'bg-[#050811]'
      : paperTheme === 'warm'
      ? 'bg-[#1b150e]'
      : paperTheme === 'cosmic'
      ? 'bg-[#070d24]'
      : 'bg-[#101727]';

  return (
    <div className="flex flex-col flex-1 min-h-0 w-full">
      {/* Unified Clean Reader Controls Bar */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-slate-950/90 shrink-0 ${
          compactToolbar ? 'px-3 py-2' : 'px-4 py-2.5'
        }`}
      >
        {/* View Mode + Zoom + Paper Theme */}
        <div className="flex flex-wrap items-center gap-1.5">
          {pdfDoc && (
            <>
              <div className="flex items-center gap-0.5 bg-slate-900 border border-white/15 rounded-xl p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setViewMode('continuous')}
                  className={`px-2.5 py-1 rounded-lg font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                    viewMode === 'continuous'
                      ? 'bg-cyan-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <BookOpen className="w-3 h-3" />
                  <span>قراءة متواصلة</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('single')}
                  className={`px-2.5 py-1 rounded-lg font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                    viewMode === 'single'
                      ? 'bg-cyan-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Columns2 className="w-3 h-3" />
                  <span>صفحة واحدة</span>
                </button>
              </div>

              <div className="flex items-center gap-1 bg-slate-900 border border-white/15 rounded-xl px-1.5 py-1">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.15).toFixed(2))))}
                  className="p-1 text-slate-300 hover:text-cyan-300 cursor-pointer"
                  title="تصغير"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="text-[11px] font-bold text-cyan-200 px-1 tabular-nums">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(2.0, Number((z + 0.15).toFixed(2))))}
                  className="p-1 text-slate-300 hover:text-cyan-300 cursor-pointer"
                  title="تكبير"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-0.5 bg-slate-900 border border-white/15 rounded-xl p-0.5 text-[11px]">
                {(
                  [
                    ['white', 'أبيض'],
                    ['warm', 'ورقي'],
                    ['night', 'ليلي'],
                    ['cosmic', 'كوني'],
                  ] as [PdfPaperTheme, string][]
                ).map(([tId, label]) => (
                  <button
                    key={tId}
                    type="button"
                    onClick={() => setPaperTheme(tId)}
                    className={`px-2 py-1 rounded-lg font-bold cursor-pointer transition-colors ${
                      paperTheme === tId
                        ? 'bg-amber-400 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Actions: Save to Library, Publish, Download */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(loadedBlob || pdfUrl) && onSavePdfToMyLibrary && (
            <button
              type="button"
              disabled={busyAction === 'save'}
              onClick={() => void handleSaveToMyLib()}
              className="px-3 py-1.5 rounded-xl bg-purple-500/25 border border-purple-400/55 hover:bg-purple-500/40 text-purple-100 text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-60"
            >
              {busyAction === 'save' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FolderPlus className="w-3.5 h-3.5" />
              )}
              <span>حفظ في مكتبتي</span>
            </button>
          )}

          {(loadedBlob || pdfUrl) && onPublishPdfToFeed && (
            <button
              type="button"
              disabled={busyAction === 'publish'}
              onClick={() => void handlePublish()}
              className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer shadow disabled:opacity-60"
            >
              {busyAction === 'publish' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>نشر في المنشورات</span>
            </button>
          )}

          {(loadedBlob || pdfUrl) && (
            <button
              type="button"
              onClick={() => void handleDownloadPdf()}
              className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 text-xs font-black flex items-center gap-1 cursor-pointer shadow-md"
            >
              <Download className="w-3.5 h-3.5" />
              <span>تنزيل PDF</span>
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Organized Pages Stage */}
      <div
        ref={scrollContainerRef}
        className={`${maxHeightClass} overflow-y-auto overflow-x-auto cosmic-scroll menu-contain-scroll ${deskSurfaceClass} p-3 sm:p-5`}
      >
        {loading ? (
          <div className="h-full min-h-[260px] flex flex-col items-center justify-center gap-3 text-cyan-200 py-12">
            <Loader2 className="w-9 h-9 animate-spin text-amber-300" />
            <p className="text-sm font-bold">
              جاري فتح صفحات ملف PDF الحقيقي وتنسيقها للقراءة الواضحة...
            </p>
          </div>
        ) : errorMsg ? (
          <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center gap-4 py-10 max-w-md mx-auto">
            <FileText className="w-12 h-12 text-rose-400" />
            <p className="text-sm text-rose-200 font-bold">{errorMsg}</p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setReloadNonce((n) => n + 1)}
                className="px-4 py-2.5 rounded-xl bg-cyan-500/20 border border-cyan-400/50 hover:bg-cyan-500/35 text-cyan-100 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>إعادة المحاولة</span>
              </button>
              {pdfUrl && (
                <button
                  type="button"
                  onClick={() => void handleDownloadPdf()}
                  className="px-5 py-2.5 rounded-xl bg-amber-400 text-slate-950 font-black text-xs cursor-pointer"
                >
                  تنزيل ملف PDF مباشرة
                </button>
              )}
            </div>
          </div>
        ) : pdfDoc && numPages > 0 ? (
          <div className="flex flex-col items-center gap-5 pb-4">
            {viewMode === 'continuous' ? (
              Array.from({ length: numPages }, (_, i) => i + 1).map((pg) => (
                <PdfPageCanvasItem
                  key={pg}
                  pdfDoc={pdfDoc}
                  pageNumber={pg}
                  numPages={numPages}
                  targetWidth={targetPageWidth}
                  paperTheme={paperTheme}
                  eager={pg <= 2}
                  onVisible={(p) => setCurrentPage(p)}
                />
              ))
            ) : (
              <PdfPageCanvasItem
                key={currentPage}
                pdfDoc={pdfDoc}
                pageNumber={currentPage}
                numPages={numPages}
                targetWidth={targetPageWidth}
                paperTheme={paperTheme}
                eager
              />
            )}
          </div>
        ) : null}
      </div>

      {/* Bottom Clean Page Jumper */}
      {pdfDoc && numPages > 0 && (
        <div className="px-4 py-2 border-t border-white/10 bg-slate-950/95 flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => jumpToPage(currentPage - 1)}
            className="px-3 py-1.5 rounded-xl bg-slate-900 border border-white/15 hover:border-cyan-400/50 text-xs font-bold text-slate-200 disabled:opacity-40 flex items-center gap-1 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
            <span>السابقة</span>
          </button>

          <div className="flex items-center gap-2 text-xs font-bold text-amber-200">
            <span>صفحة</span>
            <input
              type="number"
              min={1}
              max={numPages}
              value={currentPage}
              onChange={(e) => {
                const val = Number(e.target.value);
                if (!Number.isNaN(val) && val >= 1) jumpToPage(val);
              }}
              className="w-16 text-center bg-slate-900 border border-cyan-400/40 rounded-lg py-1 text-white outline-none tabular-nums"
            />
            <span className="tabular-nums">من {numPages}</span>
          </div>

          <button
            type="button"
            disabled={currentPage >= numPages}
            onClick={() => jumpToPage(currentPage + 1)}
            className="px-3 py-1.5 rounded-xl bg-cyan-500/25 border border-cyan-400/50 hover:bg-cyan-500/40 text-xs font-bold text-cyan-100 disabled:opacity-40 flex items-center gap-1 cursor-pointer"
          >
            <span>التالية</span>
            <ChevronLeft className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
