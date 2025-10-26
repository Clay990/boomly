import { initializeApp, FirebaseApp } from 'firebase/app';
// --- 1. Import the new functions ---
import { 
  initializeAuth,
  Auth 
} from 'firebase/auth';
import { getFirestore, Firestore } from 'firebase/firestore';
import { getStorage, FirebaseStorage } from 'firebase/storage';
import Constants from 'expo-constants';
// --- 2. Import AsyncStorage ---
import ReactNativeAsyncStorage from '@react-native-async-storage/async-storage';

// ... (your firebaseConfig object remains the same)
const firebaseConfig = {
  apiKey: Constants.expoConfig?.extra?.apiKey || "",
  authDomain: Constants.expoConfig?.extra?.authDomain || "",
  // ... etc.
};

let app: FirebaseApp;
let auth: Auth;
let db: Firestore;
let storage: FirebaseStorage;

if (!firebaseConfig.apiKey) {
  // ... (your error block remains the same)
} else {
  app = initializeApp(firebaseConfig);
  
  // --- 3. Update Auth initialization ---
  auth = initializeAuth(app, {
    persistence: ReactNativeAsyncStorage as any,
  });
  // ------------------------------------

  db = getFirestore(app);
  storage = getStorage(app);
}

export { auth, app, db, storage };