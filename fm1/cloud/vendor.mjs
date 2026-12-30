export { initializeApp } from 'firebase/app'
export {
  getAuth,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signOut,
  connectAuthEmulator,
} from 'firebase/auth'
export {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  onSnapshot,
  doc,
  writeBatch,
  getDocs,
  setDoc,
  deleteDoc,
  collection,
  connectFirestoreEmulator,
  waitForPendingWrites,
} from 'firebase/firestore'
export { default as qr } from 'qrcode'
