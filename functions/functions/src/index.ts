import * as admin from "firebase-admin";
import {onDocumentCreated, onDocumentDeleted} from "firebase-functions/v2/firestore";
import * as logger from "firebase-functions/logger";

// Initialize the Firebase Admin SDK
admin.initializeApp();
const db = admin.firestore();

// --- NOTIFICATION FUNCTIONS ---

/**
 * Triggered when a new 'like' is created.
 * Sends a notification to the author of the post.
 */
export const onLikeCreate = onDocumentCreated("posts/{postId}/likes/{userId}",
  async (event) => {
    const {postId, userId} = event.params;
    const snapshot = event.data;
    if (!snapshot) {
      logger.log("No data associated with the event.");
      return;
    }

    // 1. Get the post to find its author
    const postRef = db.doc(`posts/${postId}`);
    const postDoc = await postRef.get();
    if (!postDoc.exists) {
      logger.log("Post does not exist. No notification sent.");
      return;
    }

    const postData = postDoc.data()!;
    const authorId = postData.authorId;

    // 2. Don't send a notification if users like their own post
    if (authorId === userId) {
      logger.log("User liked their own post. No notification sent.");
      return;
    }

    // 3. Get the name of the user who liked the post
    const likerDoc = await db.doc(`users/${userId}`).get();
    if (!likerDoc.exists) {
      logger.log("Liker user document does not exist.");
      return;
    }
    const likerName = likerDoc.data()?.displayName || "Someone";

    // 4. Create the notification document
    const notificationRef = db
      .collection("users")
      .doc(authorId)
      .collection("notifications")
      .doc(); // Auto-generate a new ID

    return notificationRef.set({
      type: "like",
      title: `${likerName} liked your post`,
      body: postData.text.substring(0, 50) + "...", // Post snippet
      fromUserId: userId,
      postId: postId,
      unread: true,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
  });

/**
 * Triggered when a new 'follow' is created.
 * Sends a notification to the user who is being followed.
 */
export const onFollowCreate = onDocumentCreated("follows/{followId}",
  async (event) => {
    const snapshot = event.data;
    if (!snapshot) {
      logger.log("No data associated with the event.");
      return;
    }

    const followData = snapshot.data();
    const followerId = followData.followerId;
    const followingId = followData.followingId;

    // 1. Get the follower's name
    const followerDoc = await db.doc(`users/${followerId}`).get();
    const followerName = followerDoc.data()?.displayName || "Someone";

    // 2. Create the notification
    const notificationRef = db
      .collection("users")
      .doc(followingId)
      .collection("notifications")
      .doc();

    return notificationRef.set({
      type: "follow",
      title: `${followerName} started following you`,
      body: "",
      fromUserId: followerId,
      unread: true,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
  });

// --- DATA AGGREGATION & NOTIFICATIONS (COMMENTS) ---

/**
 * Triggered when a new comment is created.
 * 1. Increments the `commentsCount` on the post.
 * 2. Sends a notification to the post author.
 */
export const onCommentCreate = onDocumentCreated("posts/{postId}/comments/{commentId}",
  async (event) => {
    const {postId} = event.params;
    const snapshot = event.data;
    if (!snapshot) {
      logger.log("No data associated with the event.");
      return;
    }

    const commentData = snapshot.data();
    const commenterId = commentData.authorId;
    const commenterName = commentData.authorName || "Someone";

    // 1. Increment the post's commentsCount
    const postRef = db.doc(`posts/${postId}`);
    const postUpdatePromise = postRef.update({
      commentsCount: admin.firestore.FieldValue.increment(1),
    });

    // 2. Send notification (similar to onLike)
    const postDoc = await postRef.get();
    if (!postDoc.exists) {
      logger.log("Post does not exist.");
      return;
    }
    const authorId = postDoc.data()!.authorId;

    let notificationPromise;
    if (authorId !== commenterId) {
      const notificationRef = db
        .collection("users")
        .doc(authorId)
        .collection("notifications")
        .doc();

      notificationPromise = notificationRef.set({
        type: "comment",
        title: `${commenterName} commented on your post`,
        body: commentData.text.substring(0, 50) + "...", // Comment snippet
        fromUserId: commenterId,
        postId: postId,
        unread: true,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    }

    // Wait for both operations to complete
    return Promise.all([postUpdatePromise, notificationPromise]);
  });

/**
 * Triggered when a comment is deleted.
 * 1. Decrements the `commentsCount` on the post.
 */
export const onCommentDelete = onDocumentDeleted("posts/{postId}/comments/{commentId}",
  async (event) => {
    const {postId} = event.params;
    const postRef = db.doc(`posts/${postId}`);

    // Decrement the post's commentsCount
    return postRef.update({
      commentsCount: admin.firestore.FieldValue.increment(-1),
    });
  });


// --- FEED CURATION (FAN-OUT) FUNCTIONS ---

/**
 * Triggered when a new post is created.
 * Copies the post to the feeds of all the author's followers.
 */
export const fanOutPost = onDocumentCreated("posts/{postId}",
  async (event) => {
    const {postId} = event.params;
    const snapshot = event.data;
    if (!snapshot) {
      logger.log("No data associated with the event.");
      return;
    }

    const postData = snapshot.data();
    const authorId = postData.authorId;

    // 1. Find all followers of the post's author
    const followersQuery = db
      .collection("follows")
      .where("followingId", "==", authorId);

    const followersSnapshot = await followersQuery.get();

    if (followersSnapshot.empty) {
      logger.log("Author has no followers. No fan-out needed.");
      return;
    }

    // 2. Use a batch to write the new post to each follower's feed
    const batch = db.batch();
    followersSnapshot.forEach((doc) => {
      const followerId = doc.data().followerId;
      const feedRef = db
        .collection("users")
        .doc(followerId)
        .collection("feed")
        .doc(postId);
      batch.set(feedRef, postData);
    });

    // 3. Commit the batch
    return batch.commit();
  });

/**
 * Triggered when a post is deleted.
 * Removes the post from the feeds of all the author's followers.
 */
export const fanOutDeletePost = onDocumentDeleted("posts/{postId}",
  async (event) => {
    const {postId} = event.params;
    const snapshot = event.data; // Data *before* deletion
    if (!snapshot) {
      logger.log("No data associated with the event.");
      return;
    }

    const authorId = snapshot.data().authorId;

    // 1. Also delete from the author's own feed
    const authorFeedRef = db
      .collection("users")
      .doc(authorId)
      .collection("feed")
      .doc(postId);

    // 2. Find all followers
    const followersQuery = db
      .collection("follows")
      .where("followingId", "==", authorId);

    const followersSnapshot = await followersQuery.get();

    // 3. Use a batch to delete the post from each follower's feed
    const batch = db.batch();
    batch.delete(authorFeedRef); // Delete from author's feed
    followersSnapshot.forEach((doc) => {
      const followerId = doc.data().followerId;
      const feedRef = db
        .collection("users")
        .doc(followerId)
        .collection("feed")
        .doc(postId);
      batch.delete(feedRef);
    });

    // 4. Commit the batch
    return batch.commit();
  });