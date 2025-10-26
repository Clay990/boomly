import { User } from 'firebase/auth';
import {
    doc,
    increment,
    runTransaction,
    serverTimestamp,
    setDoc,
    writeBatch
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { db, storage } from '../firebaseConfig';
import { authService } from './authService';

// --- (Existing Function) ---
/**
 * Uploads an image to Firebase Storage and returns the download URL.
 */
const uploadImageAsync = async (uri: string, userId: string): Promise<string> => {
  const response = await fetch(uri);
  const blob = await response.blob();
  const storageRef = ref(storage, `profile_pictures/${userId}/${Date.now()}`);
  const snapshot = await uploadBytes(storageRef, blob);
  return getDownloadURL(snapshot.ref);
};

// --- (Existing Function) ---
/**
 * Updates the user's profile picture and display name in both Auth and Firestore.
 */
const updateUserProfile = async (
  user: User, 
  newName: string, 
  newImageUri?: string
) => {
  try {
    let photoURL = user.photoURL || '';

    // 1. If a new image URI is provided, upload it
    if (newImageUri) {
      photoURL = await uploadImageAsync(newImageUri, user.uid);
    }

    // 2. Update the profile in Firebase Authentication
    await authService.updateAuthProfile(user, {
      displayName: newName,
      photoURL: photoURL,
    });

    // 3. Create/Update the user's document in Firestore
    const userDocRef = doc(db, 'users', user.uid);
    await setDoc(userDocRef, {
      uid: user.uid,
      displayName: newName,
      email: user.email,
      photoURL: photoURL,
    }, { merge: true }); // 'merge: true' prevents overwriting other fields

  } catch (error: any) {
    throw new Error(error.message);
  }
};


// --- NEW FUNCTIONS ---

/**
 * Validates a username.
 * Production-ready: ensures usernames are clean and consistent.
 */
const isValidUsername = (username: string): boolean => {
  // Regex: 3-15 chars, lowercase letters, numbers, and underscores only
  const regex = /^[a-z0-9_]{3,15}$/;
  return regex.test(username);
};

/**
 * Updates a user's unique username using a transaction.
 * This is the only way to guarantee uniqueness.
 */
const updateUsername = async (userId: string, newUsername: string) => {
  if (!isValidUsername(newUsername)) {
    throw new Error('Username is invalid. Must be 3-15 characters, lowercase, numbers, or underscores.');
  }

  // Get references to the docs we need
  const userDocRef = doc(db, 'users', userId);
  const newUsernameDocRef = doc(db, 'usernames', newUsername);

  try {
    await runTransaction(db, async (transaction) => {
      // 1. Check if the new username is already taken
      const newUsernameDoc = await transaction.get(newUsernameDocRef);
      if (newUsernameDoc.exists()) {
        throw new Error('This username is already taken.');
      }

      // 2. Get the user's current data to find their old username (if any)
      const userDoc = await transaction.get(userDocRef);
      const oldUsername = userDoc.data()?.username;

      // 3. If they had an old username, delete its lookup document
      if (oldUsername) {
        const oldUsernameDocRef = doc(db, 'usernames', oldUsername);
        transaction.delete(oldUsernameDocRef);
      }

      // 4. Set the new username in the 'usernames' collection
      transaction.set(newUsernameDocRef, { uid: userId });

      // 5. Update the 'username' field in the user's profile
      transaction.update(userDocRef, { username: newUsername });
    });
  } catch (error: any) {
    // Re-throw the specific error (e.g., "Username is already taken")
    throw new Error(error.message);
  }
};

/**
 * Follows a user.
 * Production-ready: Uses a batched write to update all data at once.
 */
const followUser = async (currentUserId: string, userIdToFollow: string) => {
  if (currentUserId === userIdToFollow) {
    throw new Error('You cannot follow yourself.');
  }

  // Create a batch
  const batch = writeBatch(db);

  // 1. Create the 'follow' relationship doc
  // Using a custom ID prevents duplicates and makes it easy to find/delete
  const followDocRef = doc(db, 'follows', `${currentUserId}_${userIdToFollow}`);
  batch.set(followDocRef, {
    followerId: currentUserId,
    followingId: userIdToFollow,
    createdAt: serverTimestamp(),
  });

  // 2. Update the current user's 'following' count (denormalization)
  const currentUserRef = doc(db, 'users', currentUserId);
  batch.update(currentUserRef, { followingCount: increment(1) });

  // 3. Update the other user's 'followers' count (denormalization)
  const userToFollowRef = doc(db, 'users', userIdToFollow);
  batch.update(userToFollowRef, { followersCount: increment(1) });

  // Commit the batch
  await batch.commit();
};

export const userService = {
  updateUserProfile,
  updateUsername,
  followUser,
};