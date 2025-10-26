import React, { useState, useCallback } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  FlatList, 
  Image, 
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { postService } from '../../services/postService';
import { useAuth } from '../context/AuthContext'; // <-- Import useAuth
import { db } from '../../firebaseConfig'; // <-- Import db
import { collection, getDocs, Timestamp } from 'firebase/firestore'; // <-- Import firestore functions

// --- Reusable Components ---

const TipCard = () => (
  <View style={styles.tipContainer}>
    <Text style={styles.tipEmoji}>💡</Text>
    <View style={styles.tipTextContainer}>
      <Text style={styles.tipTitle}>Healthy Tip of the Day</Text>
      <Text style={styles.tipBody}>
        Stay hydrated! Aim for 8 glasses of water to keep your energy levels up.
      </Text>
    </View>
  </View>
);

// --- PostCard now has logic for liking ---
const PostCard = ({ post, isLiked, onLike }: { post: any, isLiked: boolean, onLike: (post: any) => void }) => {
  const router = useRouter();
  const { user } = useAuth(); // Get current user

  const viewProfile = () => {
    // Navigate to our own profile if it's our post
    if (user && user.uid === post.authorId) {
      router.push('/(tabs)/profile');
    } else {
      // Later, we can implement viewing other profiles
      // For now: router.push(`/profile/${post.authorId}`);
      Alert.alert('View Profile', `This would open the profile for ${post.authorName}`);
    }
  };

  return (
    <View style={styles.card}>
      {/* Card Header */}
      <TouchableOpacity style={styles.cardHeader} onPress={viewProfile}>
        <Image 
          source={{ uri: post.authorAvatar || `https://api.dicebear.com/8.x/initials/png?seed=${post.authorName}` }} 
          style={styles.cardAvatar} 
        />
        <View>
          <Text style={styles.cardUserName}>{post.authorName || 'Anonymous'}</Text>
          <Text style={styles.cardTime}>
            {post.createdAt ? new Date(post.createdAt?.toDate()).toLocaleString() : 'Just now'}
          </Text>
        </View>
      </TouchableOpacity>

      {/* Card Body */}
      <Text style={styles.cardText}>{post.text}</Text>
      {post.imageURL && (
        <Image source={{ uri: post.imageURL }} style={styles.cardImage} />
      )}

      {/* Card Actions */}
      <View style={styles.cardActions}>
        <TouchableOpacity style={styles.actionButton} onPress={() => onLike(post)}>
          {/* --- Dynamic Icon and Color --- */}
          <Ionicons 
            name={isLiked ? "heart" : "heart-outline"} 
            size={22} 
            color={isLiked ? "#FF6B6B" : "#6BCB77"} 
          />
          <Text style={[styles.actionText, isLiked && styles.likedText]}>
            {post.likesCount || 0}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionButton}>
          <Ionicons name="chatbubble-outline" size={22} color="#6BCB77" />
          <Text style={styles.actionText}>{post.commentsCount || 0}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

// --- Empty List Component ---
const EmptyFeed = ({ loading }: { loading: boolean }) => (
  <View style={styles.emptyContainer}>
    {loading ? (
      <ActivityIndicator size="large" color="#6BCB77" />
    ) : (
      <>
        <Ionicons name="cafe-outline" size={40} color="#aaa" />
        <Text style={styles.emptyText}>Nothing new to see... yet.</Text>
        <Text style={styles.emptySubtext}>Be the first one to post!</Text>
      </>
    )}
  </View>
);

// --- Main Home Screen ---
export default function HomeScreen() {
  const { user } = useAuth(); // Get the logged-in user
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [nextTimestamp, setNextTimestamp] = useState<Timestamp | null>(null);
  const [likedPostsSet, setLikedPostsSet] = useState<Set<string>>(new Set());

  /**
   * Fetches the first page of posts and all of the user's liked posts.
   */
  const fetchFeed = async () => {
    setLoading(true);
    try {
      // Fetch the first page of posts
      const { posts: newPosts, nextTimestamp: newNextTimestamp } = await postService.getFeedPosts(null);
      
      // If user is logged in, fetch their liked posts to color the hearts
      if (user) {
        const likedQuery = collection(db, 'users', user.uid, 'likedPosts');
        const likedSnapshot = await getDocs(likedQuery);
        const likedSet = new Set(likedSnapshot.docs.map(doc => doc.id));
        setLikedPostsSet(likedSet);
      }
      
      setPosts(newPosts);
      setNextTimestamp(newNextTimestamp);
    } catch (error: any) {
      Alert.alert('Error', 'Could not fetch feed: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Fetches the next page of posts for infinite scrolling.
   */
  const fetchMorePosts = async () => {
    // Don't fetch more if we're already loading or if there are no more posts
    if (loadingMore || !nextTimestamp) {
      return;
    }

    setLoadingMore(true);
    try {
      const { posts: newPosts, nextTimestamp: newNextTimestamp } = await postService.getFeedPosts(nextTimestamp);
      
      setPosts(prevPosts => [...prevPosts, ...newPosts]);
      setNextTimestamp(newNextTimestamp);
    } catch (error: any) {
      Alert.alert('Error', 'Could not fetch more posts: ' + error.message);
    } finally {
      setLoadingMore(false);
    }
  };

  /**
   * Pull-to-refresh handler.
   */
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchFeed();
    setRefreshing(false);
  }, [user]); // Re-create onRefresh if user changes

  /**
   * Handles the like button press with optimistic updates.
   */
  const handleLike = async (postToLike: any) => {
    if (!user) {
      Alert.alert('Login Required', 'You must be logged in to like posts.');
      return;
    }

    const postId = postToLike.id;
    const isLiked = likedPostsSet.has(postId);
    
    // --- Optimistic UI Update ---
    // 1. Update the 'liked' set immediately
    const newLikedSet = new Set(likedPostsSet);
    if (isLiked) {
      newLikedSet.delete(postId);
    } else {
      newLikedSet.add(postId);
    }
    setLikedPostsSet(newLikedSet);

    // 2. Update the post's likesCount in the main 'posts' array
    setPosts(prevPosts =>
      prevPosts.map(p =>
        p.id === postId
          ? { ...p, likesCount: isLiked ? p.likesCount - 1 : p.likesCount + 1 }
          : p
      )
    );
    // ----------------------------

    // --- Send request to server ---
    try {
      await postService.toggleLike(postId, user.uid);
    } catch (error) {
      Alert.alert('Error', 'Failed to save like. Please try again.');
      
      // --- Revert UI on failure ---
      setLikedPostsSet(likedPostsSet); // Set back to old state
      setPosts(prevPosts => // Set post back to old state
        prevPosts.map(p => 
          p.id === postId 
            ? { ...p, likesCount: postToLike.likesCount } 
            : p
        )
      );
    }
  };

  // Re-fetches data every time the screen is focused
  useFocusEffect(
    useCallback(() => {
      fetchFeed();
    }, [user]) // Re-fetch if the user logs in or out
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={posts}
        renderItem={({ item }) => (
          <PostCard
            post={item}
            isLiked={likedPostsSet.has(item.id)}
            onLike={handleLike}
          />
        )}
        keyExtractor={item => item.id}
        ListHeaderComponent={<TipCard />}
        ListEmptyComponent={<EmptyFeed loading={loading} />}
        contentContainerStyle={styles.listContainer}
        showsVerticalScrollIndicator={false}
        // --- Pagination Props ---
        onEndReached={fetchMorePosts}
        onEndReachedThreshold={0.5}
        ListFooterComponent={loadingMore ? <ActivityIndicator size="small" color="#aaa" style={{ marginVertical: 20 }} /> : null}
        // --- Pull-to-refresh Props ---
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#6BCB77']}
            tintColor={'#6BCB77'}
          />
        }
      />
    </View>
  );
}

// --- ALL STYLES ---
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  listContainer: {
    paddingHorizontal: 15,
    paddingBottom: 20,
    minHeight: '100%',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: '30%',
  },
  emptyText: {
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 18,
    color: '#aaa',
    marginTop: 10,
  },
  emptySubtext: {
    fontFamily: 'Poppins_500Medium',
    fontSize: 14,
    color: '#ccc',
    marginTop: 5,
  },
  tipContainer: {
    backgroundColor: '#FFD6E8',
    borderRadius: 12,
    padding: 15,
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 5,
  },
  tipEmoji: { fontSize: 24, marginRight: 10 },
  tipTextContainer: { flex: 1 },
  tipTitle: {
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 15,
    color: '#B26581',
  },
  tipBody: {
    fontFamily: 'Poppins_500Medium',
    fontSize: 13,
    color: '#C77E9A',
    marginTop: 2,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    padding: 15,
    marginVertical: 10,
    shadowColor: 'rgba(0, 0, 0, 0.05)',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 10,
    elevation: 5,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  cardAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#E0E0E0',
    marginRight: 10,
  },
  cardUserName: {
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 15,
    color: '#333',
  },
  cardTime: {
    fontFamily: 'Poppins_500Medium',
    fontSize: 12,
    color: '#888',
  },
  cardText: {
    fontFamily: 'Poppins_500Medium',
    fontSize: 14,
    color: '#444',
    lineHeight: 22,
    marginBottom: 10,
  },
  cardImage: {
    width: '100%',
    height: 180,
    borderRadius: 10,
    marginTop: 5,
    marginBottom: 15,
  },
  cardActions: {
    flexDirection: 'row',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 20,
  },
  actionText: {
    fontFamily: 'Poppins_500Medium',
    fontSize: 13,
    color: '#6BCB77',
    marginLeft: 6,
  },
  likedText: {
    color: '#FF6B6B',
  },
});