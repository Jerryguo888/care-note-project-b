import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import {
  browserSessionPersistence, connectAuthEmulator, getAuth, GoogleAuthProvider, setPersistence, signInWithPopup, signOut,
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import {
  collection, connectFirestoreEmulator, deleteDoc, doc, getDocsFromServer, getFirestore, limit, orderBy, query,
  runTransaction, serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

// Firebase Web config identifies the project. Firestore Rules authorize access.
const config = {
  apiKey: 'AIzaSyDQz7RoeHOZA1FHXkCwYeUydXU9ATzydA4',
  authDomain: 'care-note-project-b.firebaseapp.com',
  projectId: 'care-note-project-b',
  appId: '1:1017363516484:web:f9c284457e5f4d1548c011',
};

const local = ['127.0.0.1', 'localhost'].includes(location.hostname)
  && new URLSearchParams(location.search).has('emulator');
const app = initializeApp(local ? { ...config, projectId: 'demo-care-note', apiKey: 'demo-key' } : config);
const auth = getAuth(app);
const db = getFirestore(app);
if (local) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}

export const ready = auth.authStateReady().then(() => setPersistence(auth, browserSessionPersistence));
export const currentUser = () => auth.currentUser;
export const login = () => signInWithPopup(auth, new GoogleAuthProvider());
export const logout = () => signOut(auth);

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
