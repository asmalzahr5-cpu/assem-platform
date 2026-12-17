import type { NextFunction, Request, Response } from 'express';
import { adminAuth } from '../lib/firebase-admin.ts';

export interface AuthenticatedUser {
  uid: string;
  email: string | null;
  displayName: string | null;
}

export interface AuthenticatedRequest extends Request {
  authUser?: AuthenticatedUser;
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      error: 'يرجى تسجيل الدخول بحساب Google للوصول إلى مساحة البيانات السحابية.',
    });
    return;
  }

  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) {
    res.status(401).json({ error: 'رمز التحقق غير صالح.' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    req.authUser = {
      uid: decoded.uid,
      email: typeof decoded.email === 'string' ? decoded.email : null,
      displayName: typeof decoded.name === 'string' ? decoded.name : null,
    };
    next();
  } catch (err) {
    console.error('Firebase token verification error:', err);
    res.status(401).json({ error: 'انتهت جلسة الدخول أو الرمز غير صالح.' });
  }
}
