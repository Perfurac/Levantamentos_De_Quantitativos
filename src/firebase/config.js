
import { initializeApp } from "firebase/app";
import { getAnalytics, isSupported } from "firebase/analytics";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";

// Configurações do Firebase
const firebaseConfig = {
  apiKey: "SUA_API_KEY_REAL",
  authDomain: "levantamento-proposta.firebaseapp.com",
  projectId: "levantamento-proposta",
  storageBucket: "levantamento-proposta.firebasestorage.app",
  messagingSenderId: "363227839978",
  appId: "1:363227839978:web:c7d8a31ab26de0a029c693",
  measurementId: "G-M0BCMS6LP9",
};

// Aplicativo principal
const app = initializeApp(firebaseConfig);

// Banco de dados
const db = getFirestore(app);

// Autenticação principal
const auth = getAuth(app);
auth.languageCode = "pt-BR";

// Aplicativo secundário
const appSec = initializeApp(firebaseConfig, "secundario");

const authSec = getAuth(appSec);
authSec.languageCode = "pt-BR";

// Analytics
isSupported()
  .then((ok) => {
    if (ok) {
      getAnalytics(app);
    }
  })
  .catch((error) => {
    console.warn("Analytics indisponível:", error);
  });

// Exportações
export { app, db, auth, authSec };
