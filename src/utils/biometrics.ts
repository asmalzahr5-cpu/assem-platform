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
 * Real Camera-Based Face Recognition & Feature Vector Extraction
 */
const FACE_GRID_SIZE = 16; // 16x16 sampling = 256 dimensional feature vector

export interface FaceAnalysisResult {
  descriptor: number[];
  snapshotUrl: string;
  brightness: number;
}

/**
 * Extract normalized facial luminance & color gradient vector from video/canvas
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

    const cellW = 128 / FACE_GRID_SIZE;
    const cellH = 128 / FACE_GRID_SIZE;
    const vector: number[] = [];
    let totalLuminance = 0;

    for (let r = 0; r < FACE_GRID_SIZE; r++) {
      for (let c = 0; c < FACE_GRID_SIZE; c++) {
        let sumL = 0;
        let count = 0;
        const startPixelY = Math.floor(r * cellH);
        const endPixelY = Math.floor((r + 1) * cellH);
        const startPixelX = Math.floor(c * cellW);
        const endPixelX = Math.floor((c + 1) * cellW);

        for (let py = startPixelY; py < endPixelY; py++) {
          for (let px = startPixelX; px < endPixelX; px++) {
            const idx = (py * 128 + px) * 4;
            const red = data[idx];
            const green = data[idx + 1];
            const blue = data[idx + 2];
            const lum = 0.299 * red + 0.587 * green + 0.114 * blue;
            sumL += lum;
            count++;
          }
        }

        const avgL = count > 0 ? sumL / count : 0;
        vector.push(avgL);
        totalLuminance += avgL;
      }
    }

    const avgOverallLuminance = totalLuminance / vector.length;
    const norm = Math.sqrt(vector.reduce((acc, v) => acc + v * v, 0));
    const normalizedDescriptor = norm > 0 ? vector.map((v) => v / norm) : vector;

    return {
      descriptor: normalizedDescriptor,
      snapshotUrl,
      brightness: Math.round(avgOverallLuminance),
    };
  } catch {
    return null;
  }
}

/**
 * Compare live face descriptor with enrolled face descriptor
 * Returns percentage similarity (0 to 100%)
 */
export function compareFaceDescriptors(
  liveDesc: number[],
  enrolledDesc: number[]
): number {
  if (
    !liveDesc ||
    !enrolledDesc ||
    liveDesc.length === 0 ||
    enrolledDesc.length === 0 ||
    liveDesc.length !== enrolledDesc.length
  ) {
    return 0;
  }

  let dot = 0;
  for (let i = 0; i < liveDesc.length; i++) {
    dot += liveDesc[i] * enrolledDesc[i];
  }

  const score = Math.max(0, Math.min(1, dot));
  return Math.round(score * 100);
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
