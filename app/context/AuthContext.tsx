import React, { 
  createContext, 
  useContext, 
  useState, 
  useEffect, 
  ReactNode 
} from 'react';
import { User } from 'firebase/auth';
import { authService } from '../../services/authService';
import { useRouter, useSegments } from 'expo-router';
import { doc, onSnapshot, Unsubscribe } from 'firebase/firestore'; // <-- Import Firestore functions
import { db } from '../../firebaseConfig'; // <-- Import your db instance

/**
 * This type will combine the basic Firebase Auth User
 * with any custom fields you add to their Firestore document.
 */
type AuthUser = User & { [key: string]: any };

// Define the shape of the context
interface AuthContextType {
  user: AuthUser | null; // The user object will be the merged object
  loading: boolean;
}

// Create the context
const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
});

/**
 * Custom hook to use the AuthContext
 * This lets you easily get the user: const { user, loading } = useAuth();
 */
export const useAuth = () => {
  return useContext(AuthContext);
};

/**
 * AuthProvider component
 * This wraps your entire application and provides the user's state.
 * It also handles the automatic redirection.
 */
export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  
  const router = useRouter();
  const segments = useSegments();

  // --- THIS IS THE UPDATED LOGIC ---
  useEffect(() => {
    let firestoreUnsubscribe: Unsubscribe | undefined;

    // Listen to Firebase Auth state changes
    const authUnsubscribe = authService.onAuthStateChange((authUser) => {
      
      // If a previous Firestore listener exists, unsubscribe from it
      if (firestoreUnsubscribe) {
        firestoreUnsubscribe();
      }

      if (authUser) {
        // --- User is LOGGED IN ---
        
        // 1. Set up the real-time listener for their Firestore document
        const userDocRef = doc(db, 'users', authUser.uid);
        
        firestoreUnsubscribe = onSnapshot(userDocRef, (docSnap) => {
          if (docSnap.exists()) {
            // 2. Merge Auth data with Firestore data
            const firestoreData = docSnap.data();
            setUser({
              ...authUser,       // from auth (uid, email, etc.)
              ...firestoreData,  // from firestore (displayName, photoURL, username, etc.)
            });
          } else {
            // User is in Auth, but no Firestore doc exists yet (e.g., mid-signup)
            // We'll just provide the basic Auth user for now
            setUser(authUser);
          }
          setLoading(false);
        }, (error) => {
          // Handle any errors with the listener
          console.error("Firestore onSnapshot error:", error);
          setUser(authUser); // Fallback to just auth user
          setLoading(false);
        });

      } else {
        // --- User is LOGGED OUT ---
        setUser(null);
        setLoading(false);
      }
    });

    // Cleanup both subscriptions when the component unmounts
    return () => {
      authUnsubscribe();
      if (firestoreUnsubscribe) {
        firestoreUnsubscribe();
      }
    };
  }, []); // Empty dependency array ensures this runs only once

  
  // --- This redirection logic remains the same ---
  useEffect(() => {
    if (loading) return; // Don't redirect while checking auth state

    const inAuthGroup = segments[0] === 'auth';
    const inAppGroup = segments[0] === '(tabs)';

    if (user && inAuthGroup) {
      // User is logged in but is on the login/register page
      // Redirect them to the home screen
      router.replace('/(tabs)/home');
    } else if (!user && inAppGroup) {
      // User is not logged in but is trying to access the app
      // Redirect them to the login screen
      router.replace('/auth/login');
    }
  }, [user, loading, segments, router]);

  return (
    <AuthContext.Provider value={{ user, loading }}>
      {children}
    </AuthContext.Provider>
  );
};