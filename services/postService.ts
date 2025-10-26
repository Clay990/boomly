import { User } from 'firebase/auth';
import {
    addDoc,
    collection,
    doc,
    documentId,
    getDocs,
    increment,
    limit,
    orderBy,
    query,
    runTransaction,
    serverTimestamp,
    setDoc,
    startAfter,
    Timestamp,
    where
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { db, storage } from '../firebaseConfig';

// A consistent page size for all paginated queries
const POSTS_PER_PAGE = 10;

// --- (Existing Helper Functions) ---

const uploadPostImage = async (uri: string, userId: string): Promise<string> => {
  const response = await fetch(uri);
  const blob = await response.blob();
  const storageRef = ref(storage, `posts/${userId}/${Date.now()}`);
  const snapshot = await uploadBytes(storageRef, blob);
  return getDownloadURL(snapshot.ref);
};

const createPost = async (
  user: User, 
  text: string, 
  category: string, 
  imageUri?: string
) => {
  try {
    let imageURL = null;
    if (imageUri) {
      imageURL = await uploadPostImage(imageUri, user.uid);
    }

    // Reference to the main post
    const postRef = await addDoc(collection(db, 'posts'), {
      authorId: user.uid,
      authorName: user.displayName,
      authorAvatar: user.photoURL,
      text: text,
      category: category,
      imageURL: imageURL,
      likesCount: 0, // Use likesCount for consistency
      commentsCount: 0,
      createdAt: serverTimestamp(),
    });

    // This is for the "Phase 3" curated feed. We add the post to the
    // author's own feed so they can see it immediately.
    // Cloud Functions would then copy this to their followers' feeds.
    const userFeedRef = doc(db, 'users', user.uid, 'feed', postRef.id);
    await setDoc(userFeedRef, {
      // We only need a subset of data here, or a direct reference
      // For simplicity, we'll copy the data.
      authorId: user.uid,
      authorName: user.displayName,
      authorAvatar: user.photoURL,
      text: text,
      category: category,
      imageURL: imageURL,
      likesCount: 0,
      commentsCount: 0,
      createdAt: serverTimestamp(), // Use serverTimestamp again for consistency
    });

  } catch (error: any) {
    throw new Error(error.message);
  }
};

// --- (Existing Stats Function) ---
const getUserStats = async (userId: string) => {
  const postsRef = collection(db, 'posts');
  const postsQuery = query(postsRef, where('authorId', '==', userId));
  const postsSnapshot = await getDocs(postsQuery);
  const postsCount = postsSnapshot.size;

  let likesCount = 0;
  postsSnapshot.docs.forEach(doc => {
    likesCount += doc.data().likesCount || 0;
  });

  // This would be fetched from the user's doc
  // const userDoc = await getDoc(doc(db, 'users', userId));
  // const followersCount = userDoc.data()?.followersCount || 0;
  const followersCount = 0; // Mock for now

  return { postsCount, likesCount, followersCount };
};

// --- NEW FUNCTIONS for Liking and Feeds ---

/**
 * Toggles a like on a post using a transaction.
 */
const toggleLike = async (postId: string, userId: string) => {
  const postRef = doc(db, 'posts', postId);
  const likeRef = doc(db, 'users', userId, 'likedPosts', postId);
  
  return runTransaction(db, async (transaction) => {
    const likeDoc = await transaction.get(likeRef);

    if (likeDoc.exists()) {
      // User has already liked the post, so unlike it
      transaction.delete(likeRef);
      transaction.update(postRef, { likesCount: increment(-1) });
    } else {
      // User has not liked the post, so like it
      transaction.set(likeRef, { likedAt: serverTimestamp() });
      transaction.update(postRef, { likesCount: increment(1) });
    }
  });
};

/**
 * Fetches posts for the main feed with pagination.
 */
const getFeedPosts = async (lastVisible: Timestamp | null) => {
  const postsRef = collection(db, 'posts');
  let q;

  if (lastVisible) {
    q = query(
      postsRef,
      orderBy('createdAt', 'desc'),
      startAfter(lastVisible),
      limit(POSTS_PER_PAGE)
    );
  } else {
    q = query(postsRef, orderBy('createdAt', 'desc'), limit(POSTS_PER_PAGE));
  }

  const snapshot = await getDocs(q);
  const posts = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  const nextTimestamp = snapshot.docs[snapshot.docs.length - 1]?.data().createdAt || null;

  return { posts, nextTimestamp };
};

/**
 * Fetches all posts created by a specific user.
 */
const getUserPosts = async (userId: string) => {
  const postsRef = collection(db, 'posts');
  const q = query(postsRef, where('authorId', '==', userId), orderBy('createdAt', 'desc'));
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
};

/**
 * Fetches a paginated list of posts a user has liked.
 */
const getLikedPosts = async (userId: string, lastVisible: Timestamp | null) => {
  // This is a more complex query. We first get the IDs of liked posts.
  const likedPostsRef = collection(db, 'users', userId, 'likedPosts');
  const likedQuery = query(likedPostsRef, orderBy('likedAt', 'desc'), limit(POSTS_PER_PAGE));
  const likedSnapshot = await getDocs(likedQuery);
  const postIds = likedSnapshot.docs.map(doc => doc.id);

  if (postIds.length === 0) {
    return { posts: [], nextTimestamp: null };
  }

  // Then, we fetch the actual post documents for those IDs.
  const postsRef = collection(db, 'posts');
  const postsQuery = query(postsRef, where(documentId(), 'in', postIds));
  const postsSnapshot = await getDocs(postsQuery);
  const posts = postsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

  // Note: This simple version doesn't preserve the 'likedAt' order. A more robust
  // solution might involve sorting the results in-memory after fetching.
  return { posts, nextTimestamp: null }; // Simplified pagination for now
};

const getAchievements = async (userId: string) => {
  // Mock data for now
  return [
    { id: '1', name: 'First Post', icon: '✍️', earnedAt: new Date().toISOString() },
    { id: '2', name: '10 Likes', icon: '❤️', earnedAt: new Date().toISOString() },
  ];
};
 
export const postService = {
  createPost,
  getUserStats,
  toggleLike,
  getFeedPosts,
  getUserPosts,
  getLikedPosts,
  getAchievements,
};