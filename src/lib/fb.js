// اتصال Firebase. البيانات تُحفظ أيضاً على الجهاز (IndexedDB) فيفتح الموقع فوراً في المرات التالية
import { initializeApp } from "firebase/app";
import {
  getAuth, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signOut, sendPasswordResetEmail, updateProfile,
} from "firebase/auth";
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, memoryLocalCache,
  collection, doc, getDocs, setDoc, deleteDoc, updateDoc, onSnapshot,
} from "firebase/firestore";

// memory: صفحة الجوال لا تحتاج نسخة محفوظة على الجهاز، وبدونها تخرج الأوامر فوراً
// (التخزين في الجوال قد يتأخر، وتبويب تحكم قديم مفتوح في الخلفية كان يتولى الاتصال بدل التبويب الحالي)
export function init(cfg, memory) {
  const app = initializeApp(cfg);
  let db;
  if (memory) db = initializeFirestore(app, { localCache: memoryLocalCache() });
  else try { db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }); }
  catch { db = initializeFirestore(app, { localCache: memoryLocalCache() }); } // متصفح لا يدعم التخزين المحلي
  return { auth: getAuth(app), db, api };
}
export const api = {
  onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut,
  sendPasswordResetEmail, updateProfile, collection, doc, getDocs, setDoc, deleteDoc, updateDoc, onSnapshot,
};
