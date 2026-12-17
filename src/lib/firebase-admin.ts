import { getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import firebaseConfig from '../../firebase-applet-config.json';

function getOrInitAdminApp(): App {
  const existing = getApps();
  if (existing.length > 0) {
    return existing[0];
  }
  return initializeApp({
    projectId: firebaseConfig.projectId,
  });
}

export const adminApp: App = getOrInitAdminApp();
export const adminAuth: Auth = getAuth(adminApp);
