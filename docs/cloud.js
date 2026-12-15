import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import {
  browserSessionPersistence, connectAuthEmulator, getAuth, GoogleAuthProvider, setPersistence, signInWithPopup, signOut,
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import {
  collection, connectFirestoreEmulator, deleteDoc, doc, getDocsFromServer, getFirestore, limit, orderBy, query,
  runTransaction, serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import { firebaseConfig } from './firebase-settings.js';

const local = ['127.0.0.1', 'localhost'].includes(location.hostname)
  && new URLSearchParams(location.search).has('emulator');
const app = initializeApp(local ? { ...firebaseConfig, projectId: 'demo-care-note', apiKey: 'demo-key' } : firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
if (local) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}

export const ready = auth.authStateReady().then(() => setPersistence(auth, browserSessionPersistence));
export const currentUser = () => auth.currentUser;
export function login() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return signInWithPopup(auth, provider);
}
export const logout = () => signOut(auth);

export function googleLoginMessage(error) {
  switch (error?.code) {
    case 'auth/admin-restricted-operation':
    case 'auth/user-disabled':
      return '此 Google 帳號無法登入。請選擇專案擁有者的帳號。';
    case 'auth/popup-blocked':
      return '瀏覽器封鎖了 Google 登入視窗。請允許此網站開啟彈出式視窗後重試。';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return '已取消 Google 登入。';
    case 'auth/network-request-failed':
      return '無法連線至 Google。請確認網路連線後重試。';
    case 'auth/web-storage-unsupported':
    case 'auth/operation-not-supported-in-this-environment':
      return '這個瀏覽器無法完成 Google 登入。請在 Chrome 或 Safari 直接開啟網站後重試。';
    case 'auth/unauthorized-domain':
      return '此網址未開放 Google 登入。請從正式 CARE NOTE 網站登入。';
    default:
      return '未完成 Google 登入，請再試一次。';
  }
}

function summaries(uid) {
  if (currentUser()?.uid !== uid) throw new Error('請先登入 Google 帳號。');
  return collection(db, 'users', uid, 'summaries');
}

export async function listSummaries(uid) {
  const snapshots = await getDocsFromServer(query(summaries(uid), orderBy('createdAt', 'desc'), limit(50)));
  return snapshots.docs.map(snapshot => ({ ...snapshot.data(), id: snapshot.id }));
}

export async function saveSummary(uid, { id, fields }) {
  const target = doc(summaries(uid), id);
  await runTransaction(db, async transaction => {
    const existing = await transaction.get(target);
    transaction.set(target, {
      schemaVersion: 1, fields, sourceIds: ['headache', 'clinic'],
      createdAt: existing.exists() ? existing.get('createdAt') : serverTimestamp(),
    });
  });
}

export const removeSummary = (uid, id) => deleteDoc(doc(summaries(uid), id));
