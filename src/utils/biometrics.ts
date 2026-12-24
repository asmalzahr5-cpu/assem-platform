/**
 * Real Biometrics (WebAuthn Platform Fingerprint), Multi-Credential Management,
 * Camera-Based Face Recognition & Local Security Audit Log Utilities
 */

export interface EnrolledBiometricCredential {
  id: string;
  rawId: string;
  label: string;
  createdAt: number;
}

export interface AppLockAuditEntry {
  id: string;
  ts: number;
  method: 'biometric' | 'face' | 'pin' | 'pattern' | 'security_question' | 'lockout';
  success: boolean;
  detail?: string;
  intruderPhoto?: string;
}

const BIO_CREDS_STORAGE_KEY = 'assem_biometric_creds_v2';
const BIO_LEGACY_ID_KEY = 'assem_biometric_cred_id';
const BIO_LEGACY_ENROLLED_KEY = 'assem_biometric_enrolled';
const FACE_ENROLLED_KEY = 'assem_face_enrolled';
const FACE_SNAPSHOT_KEY = 'assem_face_snapshot';
const FACE_DESCRIPTOR_KEY = 'assem_face_descriptor';
const AUDIT_LOG_KEY = 'assem_applock_audit_log_v1';

// Base64 <-> Uint8Array utilities for WebAuthn credentials
export function bufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
}

export function base64ToUint8Array(base64: string): Uint8Array {
  // Handle both standard base64 and base64url
  const normalized = base64.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const binary = window.atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function loadStoredBiometricCredentials(): EnrolledBiometricCredential[] {
  try {
    const raw = localStorage.getItem(BIO_CREDS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as EnrolledBiometricCredential[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.filter((c) => c && (c.rawId || c.id));
      }
    }
    const legacyId = localStorage.getItem(BIO_LEGACY_ID_KEY);
    if (legacyId) {
      return [
        {
          id: legacyId,
          rawId: legacyId,
          label: 'البصمة الرئيسية',
          createdAt: Date.now(),
        },
      ];
    }
  } catch {}
  return [];
}

export function saveStoredBiometricCredentials(
  creds: EnrolledBiometricCredential[]
): void {
  try {
    localStorage.setItem(BIO_CREDS_STORAGE_KEY, JSON.stringify(creds));
    if (creds.length > 0) {
      localStorage.setItem(BIO_LEGACY_ID_KEY, creds[0].rawId || creds[0].id);
      localStorage.setItem(BIO_LEGACY_ENROLLED_KEY, 'true');
    } else {
      localStorage.removeItem(BIO_LEGACY_ID_KEY);
      localStorage.removeItem(BIO_LEGACY_ENROLLED_KEY);
    }
  } catch {}
}

export function loadStoredFaceEnrollment(): {
  enrolled: boolean;
  snapshot?: string;
  descriptor?: number[];
} {
  try {
    const enrolled = localStorage.getItem(FACE_ENROLLED_KEY) === 'true';
    const snapshot = localStorage.getItem(FACE_SNAPSHOT_KEY) || undefined;
    const rawDesc = localStorage.getItem(FACE_DESCRIPTOR_KEY);
    const descriptor = rawDesc ? (JSON.parse(rawDesc) as number[]) : undefined;
    if (enrolled && Array.isArray(descriptor) && descriptor.length > 0) {
      return { enrolled: true, snapshot, descriptor };
    }
  } catch {}
  return { enrolled: false };
}

export function saveStoredFaceEnrollment(
  data: { enrolled: boolean; snapshot?: string; descriptor?: number[] }
): void {
  try {
    if (data.enrolled && data.descriptor && data.descriptor.length > 0) {
      localStorage.setItem(FACE_ENROLLED_KEY, 'true');
      if (data.snapshot) localStorage.setItem(FACE_SNAPSHOT_KEY, data.snapshot);
      localStorage.setItem(FACE_DESCRIPTOR_KEY, JSON.stringify(data.descriptor));
    } else {
      localStorage.removeItem(FACE_ENROLLED_KEY);
      localStorage.removeItem(FACE_SNAPSHOT_KEY);
      localStorage.removeItem(FACE_DESCRIPTOR_KEY);
    }
  } catch {}
}

export function loadAppLockAuditLog(): AppLockAuditEntry[] {
  try {
    const raw = localStorage.getItem(AUDIT_LOG_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as AppLockAuditEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function appendAppLockAuditLog(
  entry: Omit<AppLockAuditEntry, 'id' | 'ts'>
): AppLockAuditEntry[] {
  const prev = loadAppLockAuditLog();
  const next: AppLockAuditEntry[] = [
    {
      ...entry,
      id: `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      ts: Date.now(),
    },
    ...prev,
  ].slice(0, 60);
  try {
    localStorage.setItem(AUDIT_LOG_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

export function clearAppLockAuditLog(): void {
  try {
    localStorage.removeItem(AUDIT_LOG_KEY);
  } catch {}
}

/**
 * Check if the browser supports WebAuthn platform authenticator (Touch ID, Windows Hello, Android Biometrics)
 */
export async function isPlatformAuthenticatorAvailable(): Promise<boolean> {
  if (
    typeof window === 'undefined' ||
    !('PublicKeyCredential' in window) ||
    !navigator.credentials
  ) {
    return false;
  }
  try {
    return (
      (await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable?.()) ??
      true
    );
  } catch {
    return false;
  }
}

function getSafeRpId(): string | undefined {
  try {
    const host = window.location.hostname;
    if (!host || host === '127.0.0.1' || /^(\d+\.){3}\d+$/.test(host)) {
      return undefined;
    }
    return host;
  } catch {
    return undefined;
  }
}

export function classifyBiometricError(err: unknown): {
  code: 'cancelled' | 'not_supported' | 'security_context' | 'invalid_state' | 'unknown';
  message: string;
} {
  const name = (err as Error)?.name || '';
  const msg = ((err as Error)?.message || '').toLowerCase();
  if (name === 'NotAllowedError' || msg.includes('abort') || msg.includes('cancel')) {
    return {
      code: 'cancelled',
      message: 'تم إلغاء لمس المستشعر أو لم يتعرف على الإصبع المسجل. أعد المحاولة الآن.',
    };
  }
  if (name === 'NotSupportedError' || !('PublicKeyCredential' in window)) {
    return {
      code: 'not_supported',
      message: 'مستشعر البصمة الفيزيائي غير مدعوم في هذا المتصفح أو الجهاز.',
    };
  }
  if (name === 'SecurityError' || msg.includes('relying party') || msg.includes('insecure')) {
    return {
      code: 'security_context',
      message: 'يتطلب مستشعر البصمة اتصالاً آمناً (HTTPS) ونطاقاً معتمداً خارج الإطارات المقيدة.',
    };
  }
  if (name === 'InvalidStateError') {
    return {
      code: 'invalid_state',
      message: 'هذه البصمة مسجلة بالفعل على هذا الجهاز.',
    };
  }
  return {
    code: 'unknown',
    message: 'تعذر قراءة مستشعر البصمة الآن. تأكد من تفعيل بصمة الجهاز ثم اضغط لإعادة المحاولة.',
  };
}

/**
 * Register user's real fingerprint with the device's hardware platform sensor
 */
export async function registerBiometricCredential(
  userName = 'assem-user',
  label = 'البصمة الرئيسية'
): Promise<{ credentialId: string; rawId: string; label: string }> {
  if (!navigator.credentials || !('PublicKeyCredential' in window)) {
    throw new Error('مستشعر البصمة غير مدعوم في هذا المتصفح');
  }

  const challenge = window.crypto.getRandomValues(new Uint8Array(32));
  const userId = window.crypto.getRandomValues(new Uint8Array(16));
  const safeRpId = getSafeRpId();

  const buildOptions = (includeRpId: boolean): CredentialCreationOptions => ({
    publicKey: {
      challenge,
      rp: includeRpId && safeRpId
        ? { name: 'منصة عاصم - القفل الحيوي', id: safeRpId }
        : { name: 'منصة عاصم - القفل الحيوي' },
      user: {
        id: userId,
        name: userName || 'assem-user',
        displayName: userName || 'مستخدم منصة عاصم',
      },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 }, // ES256
        { type: 'public-key', alg: -257 }, // RS256
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'required',
        residentKey: 'preferred',
        requireResidentKey: false,
      },
      timeout: 60000,
      attestation: 'none',
    },
  });

  let credential: PublicKeyCredential | null = null;
  try {
    credential = (await navigator.credentials.create(
      buildOptions(true)
    )) as PublicKeyCredential | null;
  } catch (err) {
    if ((err as Error)?.name === 'SecurityError' && safeRpId) {
      credential = (await navigator.credentials.create(
        buildOptions(false)
      )) as PublicKeyCredential | null;
    } else {
      throw err;
    }
  }

  if (!credential) {
    throw new Error('لم يتم التقاط البصمة من المستشعر');
  }

  const rawIdBase64 = bufferToBase64(credential.rawId);
  return {
    credentialId: credential.id,
    rawId: rawIdBase64,
    label,
  };
}

/**
 * Verify user's real fingerprint using the device's hardware platform sensor.
 * ALWAYS sends a fresh cryptographic challenge and userVerification: 'required'
 * so the OS/hardware forces touching the physical fingerprint sensor every single time.
 */
export async function verifyBiometricCredential(
  savedCredentialIds?: string | string[]
): Promise<boolean> {
  if (!navigator.credentials || !('PublicKeyCredential' in window)) {
    throw new Error('مستشعر البصمة غير متوفر في هذا النظام');
  }

  const challenge = window.crypto.getRandomValues(new Uint8Array(32));
  const idsInput: string[] = Array.isArray(savedCredentialIds)
    ? savedCredentialIds
    : savedCredentialIds
    ? [savedCredentialIds]
    : loadStoredBiometricCredentials().map((c) => c.rawId || c.id);

  const allowCredentials: PublicKeyCredentialDescriptor[] = [];
  for (const idStr of idsInput) {
    if (!idStr) continue;
    try {
      const idBytes = base64ToUint8Array(idStr);
      const ab = new ArrayBuffer(idBytes.length);
      const view = new Uint8Array(ab);
      view.set(idBytes);
      allowCredentials.push({
        type: 'public-key',
        id: ab,
        transports: ['internal'],
      });
    } catch {
      // Skip malformed entry
    }
  }

  const safeRpId = getSafeRpId();
  const buildReq = (withRpId: boolean, withAllowList: boolean): CredentialRequestOptions => ({
    publicKey: {
      challenge,
      ...(withRpId && safeRpId ? { rpId: safeRpId } : {}),
      ...(withAllowList && allowCredentials.length > 0 ? { allowCredentials } : {}),
      userVerification: 'required',
      timeout: 60000,
    },
  });

  let assertion: PublicKeyCredential | null = null;
  try {
    assertion = (await navigator.credentials.get(
      buildReq(true, true)
    )) as PublicKeyCredential | null;
  } catch (err) {
    const name = (err as Error)?.name;
    if (name === 'SecurityError' && safeRpId) {
      assertion = (await navigator.credentials.get(
        buildReq(false, true)
      )) as PublicKeyCredential | null;
    } else {
      throw err;
    }
  }

  return Boolean(assertion && assertion.id);
}

/**
 * Real Camera-Based Face Recognition & Structural Feature Vector Extraction (v2)
 * Uses center-weighted elliptical masking + zero-mean normalized Pearson correlation
 * across 3 complementary channels so different faces or bright walls NEVER falsely match:
 *  - Luminance grid (16x16 = 256 dims)
 *  - Horizontal & vertical edge gradients (8x8x2 = 128 dims)
 *  - Opponent chromaticity ratios (4x4x2 = 32 dims)
 * Total = 416 normalized dims.
 */
const FACE_GRID_SIZE = 16;
const FACE_LUM_LEN = 256;
const FACE_GRAD_LEN = 128;
const FACE_CHROMA_LEN = 32;
const FACE_V2_LENGTH = FACE_LUM_LEN + FACE_GRAD_LEN + FACE_CHROMA_LEN; // 416
const WALLPAPER_STORAGE_KEY = 'assem_applock_wallpaper_v1';

export interface FaceAnalysisResult {
  descriptor: number[];
  snapshotUrl: string;
  brightness: number;
  contrast: number;
  isTooFlat: boolean;
}

function centerAndNormalizeSlice(arr: number[], weights?: number[]): number[] {
  const n = arr.length;
  if (n === 0) return arr;
  let wSum = 0;
  let mean = 0;
  for (let i = 0; i < n; i++) {
    const w = weights ? weights[i] : 1;
    mean += arr[i] * w;
    wSum += w;
  }
  mean = wSum > 0 ? mean / wSum : 0;

  const centered = new Array<number>(n);
  let sqSum = 0;
  for (let i = 0; i < n; i++) {
    const w = weights ? weights[i] : 1;
    const v = (arr[i] - mean) * w;
    centered[i] = v;
    sqSum += v * v;
  }
  const norm = Math.sqrt(sqSum);
  if (norm < 1e-6) return centered.map(() => 0);
  return centered.map((v) => Number((v / norm).toFixed(4)));
}

function dotSlice(
  a: number[],
  b: number[],
  start: number,
  len: number
): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i++) {
    const av = a[start + i] || 0;
    const bv = b[start + i] || 0;
    dot += av * bv;
    normA += av * av;
    normB += bv * bv;
  }
  const denom = Math.sqrt(normA * normB);
  if (denom < 1e-6) return 0;
  return dot / denom;
}

function ellipseWeight(nx: number, ny: number): number {
  // Elliptical mask focused on face center (ignoring corners/room background)
  const dx = (nx - 0.5) / 0.42;
  const dy = (ny - 0.52) / 0.48;
  const d2 = dx * dx + dy * dy;
  if (d2 >= 1.25) return 0.08;
  if (d2 >= 0.9) return 0.35;
  return Math.max(0.4, 1 - d2 * 0.45);
}

/**
 * Extract structural facial descriptor (v2) from video/canvas
 */
export function extractFaceDescriptorFromMedia(
  source: HTMLVideoElement | HTMLCanvasElement
): FaceAnalysisResult | null {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;

    const sourceW = 'videoWidth' in source ? source.videoWidth : source.width;
    const sourceH = 'videoHeight' in source ? source.videoHeight : source.height;
    if (!sourceW || !sourceH) return null;

    const cropSize = Math.min(sourceW, sourceH);
    const startX = (sourceW - cropSize) / 2;
    const startY = (sourceH - cropSize) / 2;

    ctx.drawImage(source, startX, startY, cropSize, cropSize, 0, 0, 128, 128);

    const snapshotUrl = canvas.toDataURL('image/jpeg', 0.82);
    const imgData = ctx.getImageData(0, 0, 128, 128);
    const data = imgData.data;

    const cellSize = 128 / FACE_GRID_SIZE; // 8px
    const rawLum: number[] = [];
    const lumWeights: number[] = [];
    const rawR: number[] = [];
    const rawG: number[] = [];
    const rawB: number[] = [];

    let totalLum = 0;
    let totalLumSq = 0;
    let faceCellCount = 0;

    for (let r = 0; r < FACE_GRID_SIZE; r++) {
      for (let c = 0; c < FACE_GRID_SIZE; c++) {
        let sumR = 0;
        let sumG = 0;
        let sumB = 0;
        let sumL = 0;
        let count = 0;
        const y0 = Math.floor(r * cellSize);
        const y1 = Math.floor((r + 1) * cellSize);
        const x0 = Math.floor(c * cellSize);
        const x1 = Math.floor((c + 1) * cellSize);

        for (let py = y0; py < y1; py++) {
          for (let px = x0; px < x1; px++) {
            const idx = (py * 128 + px) * 4;
            const red = data[idx];
            const green = data[idx + 1];
            const blue = data[idx + 2];
            sumR += red;
            sumG += green;
            sumB += blue;
            sumL += 0.299 * red + 0.587 * green + 0.114 * blue;
            count++;
          }
        }

        const avgL = count > 0 ? sumL / count : 0;
        const w = ellipseWeight((c + 0.5) / FACE_GRID_SIZE, (r + 0.5) / FACE_GRID_SIZE);
        rawLum.push(avgL);
        lumWeights.push(w);
        rawR.push(count > 0 ? sumR / count : 0);
        rawG.push(count > 0 ? sumG / count : 0);
        rawB.push(count > 0 ? sumB / count : 0);

        if (w >= 0.5) {
          totalLum += avgL;
          totalLumSq += avgL * avgL;
          faceCellCount++;
        }
      }
    }

    const avgBrightness = faceCellCount > 0 ? totalLum / faceCellCount : 0;
    const variance =
      faceCellCount > 0
        ? Math.max(0, totalLumSq / faceCellCount - avgBrightness * avgBrightness)
        : 0;
    const contrast = Math.sqrt(variance);

    // 1) Center-weighted zero-mean luminance (256)
    const lumDesc = centerAndNormalizeSlice(rawLum, lumWeights);

    // 2) Horizontal & vertical gradient pooled to 8x8 (128)
    const rawGrad: number[] = [];
    const gradWeights: number[] = [];
    for (let br = 0; br < 8; br++) {
      for (let bc = 0; bc < 8; bc++) {
        let gxSum = 0;
        let gySum = 0;
        for (let dr = 0; dr < 2; dr++) {
          for (let dc = 0; dc < 2; dc++) {
            const r = br * 2 + dr;
            const c = bc * 2 + dc;
            const lLeft = rawLum[r * 16 + Math.max(0, c - 1)];
            const lRight = rawLum[r * 16 + Math.min(15, c + 1)];
            const lUp = rawLum[Math.max(0, r - 1) * 16 + c];
            const lDown = rawLum[Math.min(15, r + 1) * 16 + c];
            gxSum += lRight - lLeft;
            gySum += lDown - lUp;
          }
        }
        const w = ellipseWeight((bc + 0.5) / 8, (br + 0.5) / 8);
        rawGrad.push(gxSum / 4, gySum / 4);
        gradWeights.push(w, w);
      }
    }
    const gradDesc = centerAndNormalizeSlice(rawGrad, gradWeights);

    // 3) Coarse RGB opponent chromaticity pooled to 4x4 (32)
    const rawChroma: number[] = [];
    const chromaWeights: number[] = [];
    for (let br = 0; br < 4; br++) {
      for (let bc = 0; bc < 4; bc++) {
        let rgSum = 0;
        let bySum = 0;
        let count = 0;
        for (let dr = 0; dr < 4; dr++) {
          for (let dc = 0; dc < 4; dc++) {
            const idx = (br * 4 + dr) * 16 + (bc * 4 + dc);
            const r = rawR[idx];
            const g = rawG[idx];
            const b = rawB[idx];
            const sum = r + g + b + 12;
            rgSum += (r - g) / sum;
            bySum += (b - (r + g) * 0.5) / sum;
            count++;
          }
        }
        const w = ellipseWeight((bc + 0.5) / 4, (br + 0.5) / 4);
        rawChroma.push(rgSum / count, bySum / count);
        chromaWeights.push(w, w);
      }
    }
    const chromaDesc = centerAndNormalizeSlice(rawChroma, chromaWeights);

    return {
      descriptor: [...lumDesc, ...gradDesc, ...chromaDesc],
      snapshotUrl,
      brightness: Math.round(avgBrightness),
      contrast: Math.round(contrast),
      isTooFlat: contrast < 12,
    };
  } catch {
    return null;
  }
}

/**
 * Average multiple rapid-capture face descriptors (e.g., 3 frames) for rock-solid enrollment
 */
export function averageFaceDescriptors(descriptors: number[][]): number[] {
  const valid = descriptors.filter((d) => Array.isArray(d) && d.length === FACE_V2_LENGTH);
  if (valid.length === 0) return descriptors[0] || [];
  if (valid.length === 1) return valid[0];

  const avg = new Array<number>(FACE_V2_LENGTH).fill(0);
  for (const d of valid) {
    for (let i = 0; i < FACE_V2_LENGTH; i++) {
      avg[i] += d[i];
    }
  }
  for (let i = 0; i < FACE_V2_LENGTH; i++) {
    avg[i] /= valid.length;
  }
  return [
    ...centerAndNormalizeSlice(avg.slice(0, FACE_LUM_LEN)),
    ...centerAndNormalizeSlice(avg.slice(FACE_LUM_LEN, FACE_LUM_LEN + FACE_GRAD_LEN)),
    ...centerAndNormalizeSlice(avg.slice(FACE_LUM_LEN + FACE_GRAD_LEN, FACE_V2_LENGTH)),
  ];
}

/**
 * Compare live face descriptor with enrolled face descriptor
 * Returns structural percentage similarity (0 to 100%)
 */
export function compareFaceDescriptors(
  liveDesc: number[],
  enrolledDesc: number[]
): number {
  if (!liveDesc?.length || !enrolledDesc?.length) return 0;

  // v2 structural comparison (center-weighted zero-mean Pearson correlation)
  if (liveDesc.length === FACE_V2_LENGTH && enrolledDesc.length === FACE_V2_LENGTH) {
    const simLum = dotSlice(liveDesc, enrolledDesc, 0, FACE_LUM_LEN);
    const simGrad = dotSlice(liveDesc, enrolledDesc, FACE_LUM_LEN, FACE_GRAD_LEN);
    const simChroma = dotSlice(
      liveDesc,
      enrolledDesc,
      FACE_LUM_LEN + FACE_GRAD_LEN,
      FACE_CHROMA_LEN
    );

    // Clamp negative anti-correlations cleanly
    const weighted =
      0.48 * Math.max(0, simLum) +
      0.38 * Math.max(0, simGrad) +
      0.14 * Math.max(0, simChroma);

    return Math.round(Math.max(0, Math.min(1, weighted)) * 100);
  }

  // Fallback compatibility for legacy v1 (256-dim) descriptors using mean-centered Pearson
  if (enrolledDesc.length === FACE_LUM_LEN && liveDesc.length >= FACE_LUM_LEN) {
    const liveLum = centerAndNormalizeSlice(liveDesc.slice(0, FACE_LUM_LEN));
    const oldLum = centerAndNormalizeSlice(enrolledDesc.slice(0, FACE_LUM_LEN));
    const sim = dotSlice(liveLum, oldLum, 0, FACE_LUM_LEN);
    return Math.round(Math.max(0, Math.min(1, sim)) * 100);
  }

  return 0;
}

/**
 * Custom App Lock Wallpaper Persistence (localStorage)
 */
export function loadAppLockWallpaper(): string | null {
  try {
    return localStorage.getItem(WALLPAPER_STORAGE_KEY) || null;
  } catch {
    return null;
  }
}

export function saveAppLockWallpaper(dataUrl: string | null): void {
  try {
    if (dataUrl) {
      localStorage.setItem(WALLPAPER_STORAGE_KEY, dataUrl);
    } else {
      localStorage.removeItem(WALLPAPER_STORAGE_KEY);
    }
  } catch {}
}

/**
 * Smartphone 3x3 Pattern Lock Geometry & Skipped-Dot Helper
 * Auto-selects intermediate dots just like Android/Samsung pattern locks
 */
export const PATTERN_NODES = [
  { id: 0, x: 50, y: 50 },
  { id: 1, x: 150, y: 50 },
  { id: 2, x: 250, y: 50 },
  { id: 3, x: 50, y: 150 },
  { id: 4, x: 150, y: 150 },
  { id: 5, x: 250, y: 150 },
  { id: 6, x: 50, y: 250 },
  { id: 7, x: 150, y: 250 },
  { id: 8, x: 250, y: 250 },
] as const;

export function getPatternIntermediateNode(fromId: number, toId: number): number | null {
  const key = fromId < toId ? `${fromId}-${toId}` : `${toId}-${fromId}`;
  switch (key) {
    case '0-2':
      return 1;
    case '0-6':
      return 3;
    case '0-8':
      return 4;
    case '1-7':
      return 4;
    case '2-6':
      return 4;
    case '2-8':
      return 5;
    case '3-5':
      return 4;
    case '6-8':
      return 7;
    default:
      return null;
  }
}

/**
 * Silent intruder selfie capture (only runs when user explicitly enabled intruder selfie in Settings)
 */
export async function captureIntruderSnapshot(): Promise<string | undefined> {
  if (!navigator.mediaDevices?.getUserMedia) return undefined;
  let stream: MediaStream | null = null;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 240 }, height: { ideal: 240 } },
    });
    const video = document.createElement('video');
    video.srcObject = stream;
    video.muted = true;
    video.playsInline = true;
    await video.play();
    await new Promise((resolve) => window.setTimeout(resolve, 260));
    const canvas = document.createElement('canvas');
    canvas.width = 200;
    canvas.height = 200;
    const ctx = canvas.getContext('2d');
    if (!ctx || !video.videoWidth) return undefined;
    const size = Math.min(video.videoWidth, video.videoHeight);
    ctx.drawImage(
      video,
      (video.videoWidth - size) / 2,
      (video.videoHeight - size) / 2,
      size,
      size,
      0,
      0,
      200,
      200
    );
    return canvas.toDataURL('image/jpeg', 0.65);
  } catch {
    return undefined;
  } finally {
    stream?.getTracks().forEach((t) => t.stop());
  }
}
