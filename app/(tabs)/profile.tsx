import React, { useState, useCallback } from 'react';
import { 
  View, Text, StyleSheet, Image, TouchableOpacity, 
  Alert, FlatList, ActivityIndicator 
} from 'react-native';
import { Stack, useRouter, useFocusEffect } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { authService } from '../../services/authService';
import { postService } from '../../services/postService';
import { useAuth } from '../context/AuthContext';
import { db } from '../../firebaseConfig';
import { collection, getDocs, Timestamp } from 'firebase/firestore';

// --- (PostCard, AchievementCard, EmptyList components remain the same) ---
// --- Reusable Post Card (Updated for Liking) ---
const PostCard = ({ post, isLiked, onLike }: { post: any, isLiked: boolean, onLike: (post: any) => void }) => (
  <View style={styles.card}>
    <View style={styles.cardHeader}>
      <Image source={{ uri: post.authorAvatar }} style={styles.cardAvatar} />
      <View>
        <Text style={styles.cardUserName}>{post.authorName}</Text>
        <Text style={styles.cardTime}>
          {new Date(post.createdAt?.toDate()).toLocaleDateString()}
        </Text>
      </View>
    </View>
    <Text style={styles.cardText}>{post.text}</Text>
    {post.imageURL && (
      <Image source={{ uri: post.imageURL }} style={styles.cardImage} />
    )}
    <View style={styles.cardActions}>
      <TouchableOpacity style={styles.actionButton} onPress={() => onLike(post)}>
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

// --- Reusable Achievement Card ---
const AchievementCard = ({ ach }: { ach: any }) => (
  <View style={styles.achCard}>
    <Text style={styles.achEmoji}>{ach.icon}</Text>
    <View>
      <Text style={styles.achName}>{ach.name}</Text>
      <Text style={styles.achDate}>
        Earned on {new Date(ach.earnedAt).toLocaleDateString()}
      </Text>
    </View>
  </View>
);

// --- Empty List Component ---
const EmptyList = ({ message }: { message: string }) => (
  <View style={styles.tabContent}>
    <Ionicons name="document-text-outline" size={40} color="#aaa" />
    <Text style={styles.tabPlaceholder}>{message}</Text>
  </View>
);
// --- End of reusable components ---


export default function ProfileScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('Posts');

  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ postsCount: 0, likesCount: 0, followersCount: 0 });
  const [posts, setPosts] = useState<any[]>([]);
  const [likedPosts, setLikedPosts] = useState<any[]>([]);
  const [achievements, setAchievements] = useState<any[]>([]);
  const [likedPostsSet, setLikedPostsSet] = useState<Set<string>>(new Set());
  const [likedPostsTimestamp, setLikedPostsTimestamp] = useState<Timestamp | null>(null);
  const [loadingMoreLiked, setLoadingMoreLiked] = useState(false);

  // --- (All data fetching and handler functions remain the same) ---
  const fetchProfileData = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [statsData, postsData, likedData, achData, initialLikedPosts] = await Promise.all([
        postService.getUserStats(user.uid),
        postService.getUserPosts(user.uid),
        getDocs(collection(db, 'users', user.uid, 'likedPosts')),
        postService.getAchievements(user.uid),
        postService.getLikedPosts(user.uid, null)
      ]);
      
      const likedSet = new Set<string>(likedData.docs.map((doc: any) => doc.id));
      
      setStats(statsData);
      setPosts(postsData);
      setLikedPostsSet(likedSet);
      setAchievements(achData);
      setLikedPosts(initialLikedPosts.posts);
      setLikedPostsTimestamp(initialLikedPosts.nextTimestamp);
    } catch (error: any) { Alert.alert('Error', 'Failed to fetch profile data.'); } 
    finally { setLoading(false); }
  };

  useFocusEffect(useCallback(() => { fetchProfileData(); }, [user]));

  const handleLike = async (postToLike: any) => {
    if (!user) return;
    const postId = postToLike.id;
    const isLiked = likedPostsSet.has(postId);
    const newLikedSet = new Set(likedPostsSet);
    if (isLiked) { newLikedSet.delete(postId); } 
    else { newLikedSet.add(postId); }
    setLikedPostsSet(newLikedSet);
    setPosts(prevPosts =>
      prevPosts.map(p =>
        p.id === postId ? { ...p, likesCount: isLiked ? p.likesCount - 1 : p.likesCount + 1 } : p
      )
    );
    setLikedPosts(prevLikedPosts =>
      isLiked ? prevLikedPosts.filter(p => p.id !== postId) : [postToLike, ...prevLikedPosts]
    );
    try {
      await postService.toggleLike(postId, user.uid);
    } catch (error) {
      Alert.alert('Error', 'Failed to save like. Please try again.');
      setLikedPostsSet(likedPostsSet);
      setPosts(prevPosts => prevPosts.map(p => p.id === postId ? postToLike : p));
      const { posts: newLikedPosts } = await postService.getLikedPosts(user.uid, null);
      setLikedPosts(newLikedPosts);
    }
  };

  const fetchMoreLikedPosts = async () => {
    if (!user || loadingMoreLiked || !likedPostsTimestamp) return;
    setLoadingMoreLiked(true);
    try {
      const { posts: newPosts, nextTimestamp } = await postService.getLikedPosts(user.uid, likedPostsTimestamp);
      setLikedPosts(prev => [...prev, ...newPosts]);
      setLikedPostsTimestamp(nextTimestamp);
    } catch (error) { Alert.alert('Error', 'Failed to load more posts.'); } 
    finally { setLoadingMoreLiked(false); }
  };

  const handleSignOut = async () => {
    try {
      await authService.signOut();
      router.replace('/');
    } catch (error: any) { Alert.alert('Sign Out Error', error.message); }
  };
  // --- End of functions ---


  // --- This is the new header component ---
  const renderProfileHeader = () => {
    if (!user) return null;
    const userName = user.displayName || 'Bloomly User';
    const joinedDate = user.metadata.creationTime 
      ? new Date(user.metadata.creationTime).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) 
      : 'October 2025';

    return (
      <View>
        <LinearGradient
          colors={['#E8F5E9', '#F9FAFB']}
          style={styles.coverArea}
        >
          <TouchableOpacity 
            style={styles.editButton}
            onPress={() => router.push('/edit-profile')}
          >
            <Ionicons name="pencil" size={18} color="#333" />
            <Text style={styles.editButtonText}>Edit Profile</Text>
          </TouchableOpacity>
          
          <Image
            source={{ uri: user.photoURL || `https://api.dicebear.com/8.x/initials/png?seed=${userName}` }}
            style={styles.profilePicture}
          />
          <Text style={styles.name}>{userName}</Text>
          <Text style={styles.bio}>{user.bio || 'Your personal bio will go here.'}</Text>
          <Text style={styles.joined}>Joined {joinedDate}</Text>

          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{stats.postsCount}</Text>
              <Text style={styles.statLabel}>Posts</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{stats.likesCount}</Text>
              <Text style={styles.statLabel}>Likes</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{user.followersCount || 0}</Text>
              <Text style={styles.statLabel}>Followers</Text>
            </View>
          </View>
        </LinearGradient>
        
        <View style={styles.tabContainer}>
          <TouchableOpacity 
            style={[styles.tab, activeTab === 'Posts' && styles.activeTab]}
            onPress={() => setActiveTab('Posts')}
          >
            <Text style={[styles.tabText, activeTab === 'Posts' && styles.activeTabText]}>Posts</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.tab, activeTab === 'Liked' && styles.activeTab]}
            onPress={() => setActiveTab('Liked')}
          >
            <Text style={[styles.tabText, activeTab === 'Liked' && styles.activeTabText]}>Liked</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.tab, activeTab === 'Achievements' && styles.activeTab]}
            onPress={() => setActiveTab('Achievements')}
          >
            <Text style={[styles.tabText, activeTab === 'Achievements' && styles.activeTabText]}>Achievements</Text>
          </TouchableOpacity>
        </View>

        {loading && (
          <View style={styles.tabContent}>
            <ActivityIndicator size="large" color="#6BCB77" />
          </View>
        )}
      </View>
    );
  };

  // --- This is the new main render ---
  // We use one FlatList and dynamically change its data
  if (!user) {
    return <View style={styles.container}><ActivityIndicator size="large" /></View>;
  }

  // Determine which data to show
  let listData: any[] = [];
  if (activeTab === 'Posts') listData = posts;
  else if (activeTab === 'Liked') listData = likedPosts;
  else if (activeTab === 'Achievements') listData = achievements;

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: 'Profile' }} />
      <FlatList
        data={loading ? [] : listData} // Don't show data while loading
        keyExtractor={item => item.id}
        renderItem={({ item }) => {
          if (activeTab === 'Posts') {
            return <PostCard post={item} isLiked={likedPostsSet.has(item.id)} onLike={handleLike} />;
          }
          if (activeTab === 'Liked') {
            return <PostCard post={item} isLiked={true} onLike={handleLike} />;
          }
          if (activeTab === 'Achievements') {
            return <AchievementCard ach={item} />;
          }
          return null;
        }}
        ListHeaderComponent={renderProfileHeader}
        ListEmptyComponent={!loading ? <EmptyList message="Nothing to see here yet." /> : null}
        contentContainerStyle={styles.listContainer}
        onEndReached={activeTab === 'Liked' ? fetchMoreLikedPosts : null}
        onEndReachedThreshold={0.5}
        ListFooterComponent={
          <>
            {loadingMoreLiked && <ActivityIndicator size="small" color="#aaa" />}
            {/* The Logout Button is now part of the list footer */}
            <TouchableOpacity style={styles.logoutButton} onPress={handleSignOut}>
              <Ionicons name="log-out-outline" size={22} color="#FF6B6B" />
              <Text style={styles.logoutButtonText}>Sign Out</Text>
            </TouchableOpacity>
          </>
        }
      />
    </View>
  );
}

// --- (All styles remain the same) ---
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  coverArea: {
    paddingTop: 40,
    paddingBottom: 20,
    alignItems: 'center',
    paddingHorizontal: 20,
    position: 'relative',
  },
  editButton: {
    position: 'absolute',
    top: 50,
    right: 20,
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 20,
    alignItems: 'center',
    elevation: 2,
  },
  editButtonText: {
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 14,
    color: '#333',
    marginLeft: 6,
  },
  profilePicture: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    backgroundColor: '#E0E0E0',
  },
  name: { fontSize: 24, fontFamily: 'Poppins_600SemiBold', color: '#333', marginTop: 10 },
  bio: { fontSize: 14, fontFamily: 'Poppins_500Medium', color: '#666', marginTop: 4 },
  joined: { fontSize: 12, fontFamily: 'Poppins_500Medium', color: '#888', marginTop: 4, marginBottom: 20 },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.6)',
    borderRadius: 15,
    padding: 15,
  },
  statItem: { alignItems: 'center' },
  statNumber: { fontSize: 18, fontFamily: 'Poppins_600SemiBold', color: '#333' },
  statLabel: { fontSize: 12, fontFamily: 'Poppins_500Medium', color: '#666', marginTop: 2 },
  tabContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
    backgroundColor: '#FFFFFF',
  },
  tab: {
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderBottomWidth: 3,
    borderBottomColor: 'transparent',
  },
  activeTab: { borderBottomColor: '#6BCB77' },
  tabText: { fontSize: 15, fontFamily: 'Poppins_500Medium', color: '#888' },
  activeTabText: { color: '#6BCB77', fontFamily: 'Poppins_600SemiBold' },
  tabContent: {
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 200,
  },
  tabPlaceholder: {
    fontSize: 16,
    fontFamily: 'Poppins_500Medium',
    color: '#aaa',
    marginTop: 10,
    textAlign: 'center',
  },
  listContainer: {
    // paddingHorizontal: 15, // Removed, handled by cards
    paddingTop: 10,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF1F1',
    paddingVertical: 14,
    borderRadius: 30,
    margin: 20,
    borderWidth: 1,
    borderColor: '#FFD1D1',
  },
  logoutButtonText: {
    color: '#FF6B6B',
    fontSize: 16,
    fontFamily: 'Poppins_600SemiBold',
    marginLeft: 8,
  },
  
  // --- Post Card Styles ---
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    padding: 15,
    marginVertical: 10,
    marginHorizontal: 15, // Added margin
    shadowColor: 'rgba(0, 0, 0, 0.05)',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 10,
    elevation: 5,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  cardAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#E0E0E0',
    marginRight: 10,
  },
  cardUserName: { fontFamily: 'Poppins_600SemiBold', fontSize: 15, color: '#333' },
  cardTime: { fontFamily: 'Poppins_500Medium', fontSize: 12, color: '#888' },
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
  actionButton: { flexDirection: 'row', alignItems: 'center', marginRight: 20 },
  actionText: {
    fontFamily: 'Poppins_500Medium',
    fontSize: 13,
    color: '#6BCB77',
    marginLeft: 6,
  },
  likedText: {
    color: '#FF6B6B',
  },

  // --- Achievement Card Styles ---
  achCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 15,
    marginVertical: 8,
    marginHorizontal: 15, // Added margin
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E8F5E9',
  },
  achEmoji: {
    fontSize: 30,
    marginRight: 15,
  },
  achName: {
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 16,
    color: '#333',
  },
  achDate: {
    fontFamily: 'Poppins_500Medium',
    fontSize: 12,
    color: '#888',
  },
});