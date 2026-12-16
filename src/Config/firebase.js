
import { initializeApp } from "firebase/app";

import { getAnalytics, isSupported } from "firebase/analytics";

import {
  getFirestore,
  collection,
  doc,
  getDoc,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
  increment,
  deleteField,
  limit,
} from "firebase/firestore";

import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  verifyPasswordResetCode,
  confirmPasswordReset,
} from "firebase/auth";

/* ───────────── Configuração Firebase ───────────── */

const firebaseConfig = {
  apiKey: "SUA_API_KEY",
  authDomain: "levantamento-proposta.firebaseapp.com",
  projectId: "levantamento-proposta",
  storageBucket: "levantamento-proposta.firebasestorage.app",
  messagingSenderId: "363227839978",
  appId: "1:363227839978:web:c7d8a31ab26de0a029c693",
  measurementId: "G-M0BCMS6LP9",
};

/* ───────────── Inicialização ───────────── */

const app = initializeApp(firebaseConfig);

const db = getFirestore(app);

const auth = getAuth(app);
auth.languageCode = "pt-BR";

// Autenticação secundária
const appSec = initializeApp(firebaseConfig, "secundario");

const authSec = getAuth(appSec);
authSec.languageCode = "pt-BR";

// Analytics
isSupported()
  .then((ok) => ok && getAnalytics(app))
  .catch(() => {});

/* ───────────── Exportações ───────────── */

export {
  db,
  auth,
  authSec,

  // Firestore
  collection,
  doc,
  getDoc,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
  increment,
  deleteField,
  limit,

  // Authentication
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  verifyPasswordResetCode,
  confirmPasswordReset,
};
