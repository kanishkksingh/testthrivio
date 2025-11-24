import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyC1p6d8glc2js2m9H6WIaS5uEI0gEexx3g",
  authDomain: "tracker-d7420.firebaseapp.com",
  projectId: "tracker-d7420",
  storageBucket: "tracker-d7420.appspot.com",
  messagingSenderId: "187929430004",
  appId: "1:187929430004:web:d7ce8910a78f92e99edba1",
};

// Always reuse the same app (avoids double init issues)
const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
console.log("Firebase apps:", getApps().length);

export const db = getFirestore(app);
export const auth = getAuth(app);
export default app;