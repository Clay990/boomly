import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Stack, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { db } from '../../firebaseConfig';
import { 
  collection, 
  query, 
  orderBy, 
  limit, 
  onSnapshot,
  writeBatch,
  getDocs,
  where,
  Unsubscribe
} from 'firebase/firestore';

// --- Notification Icon Component ---
const NotificationIcon = ({ type }: { type: string }) => {
  let iconName: any = 'notifications';
  let color = '#6BCB77';

  switch (type) {
    case 'like':
      iconName = 'heart';
      color = '#FF6B6B'; // Red for likes
      break;
    case 'comment':
      iconName = 'chatbubble';
      color = '#54a0ff'; // Blue for comments
      break;
    case 'suggestion':
      iconName = 'flower';
      color = '#6BCB77'; // Green for AI
      break;
    case 'follow':
      iconName = 'person-add';
      color = '#8e44ad'; // Purple for follow
      break;
  }

  return (
    <View style={[styles.iconContainer, { backgroundColor: color }]}>
      <Ionicons name={iconName} size={22} color="#FFFFFF" />
    </View>
  );
};

// --- Notification Card Component ---
const NotificationCard = ({ item }: { item: any }) => (
  <TouchableOpacity 
    style={[
      styles.card, 
      item.unread && styles.unreadCard // Apply green border if unread
    ]}
  >
    <NotificationIcon type={item.type} />
    <View style={styles.textContainer}>
      <Text style={styles.cardText}>
        {/* We expect 'title' and 'body' from our Cloud Functions */}
        <Text style={styles.cardUser}>{item.title} </Text>
        {item.body}
      </Text>
      <Text style={styles.cardTime}>
        {item.createdAt ? new Date(item.createdAt.toDate()).toLocaleString() : 'Just now'}
      </Text>
    </View>
  </TouchableOpacity>
);

// --- Main Screen ---
export default function NotificationsScreen() {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // --- 1. Real-time Listener ---
  useEffect(() => {
    if (!user) {
      // If user logs out, clear notifications
      setNotifications([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    
    // Set up the query to the user's notification subcollection
    const notificationsRef = collection(db, 'users', user.uid, 'notifications');
    const q = query(
      notificationsRef, 
      orderBy('createdAt', 'desc'), 
      limit(50) // Get the 50 most recent
    );

    // onSnapshot attaches a real-time listener
    const unsubscribe = onSnapshot(q, (querySnapshot) => {
      const notifs: any[] = [];
      querySnapshot.forEach((doc) => {
        notifs.push({ id: doc.id, ...doc.data() });
      });
      setNotifications(notifs);
      setLoading(false);
    }, (error) => {
      console.error("Error fetching notifications: ", error);
      setLoading(false);
    });

    // Cleanup: Detach the listener when the component unmounts
    return () => unsubscribe();
    
  }, [user]); // Re-run this effect if the user changes

  // --- 2. Mark as Read on Focus ---
  useFocusEffect(
    useCallback(() => {
      if (!user) return;

      // Set a small delay so the user can see the unread state
      const timer = setTimeout(async () => {
        try {
          // Find all unread notifications efficiently
          const unreadQuery = query(
            collection(db, 'users', user.uid, 'notifications'), 
            where('unread', '==', true)
          );
          
          const unreadSnapshot = await getDocs(unreadQuery);
          
          if (unreadSnapshot.empty) {
            return; // Nothing to mark as read
          }

          // Use a batched write to update all docs at once
          const batch = writeBatch(db);
          unreadSnapshot.forEach(doc => {
            batch.update(doc.ref, { unread: false });
          });
          
          await batch.commit();
          
        } catch (error) {
          console.error("Failed to mark notifications as read: ", error);
        }
      }, 1500); // 1.5 second delay

      return () => clearTimeout(timer);
    }, [user])
  );

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: 'Notifications' }} />

      {loading && notifications.length === 0 ? (
        <ActivityIndicator size="large" color="#6BCB77" style={styles.loader} />
      ) : (
        <FlatList
          data={notifications}
          renderItem={({ item }) => <NotificationCard item={item} />}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.listContainer}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="notifications-off-outline" size={40} color="#aaa" />
              <Text style={styles.emptyText}>All caught up!</Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  loader: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContainer: {
    padding: 15,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    padding: 15,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  unreadCard: {
    borderColor: '#6BCB77',
    backgroundColor: '#E8F5E9',
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
  },
  textContainer: {
    flex: 1,
  },
  cardText: {
    fontFamily: 'Poppins_500Medium',
    fontSize: 15,
    color: '#333',
    lineHeight: 22,
  },
  cardUser: {
    fontFamily: 'Poppins_600SemiBold',
  },
  cardTime: {
    fontFamily: 'Poppins_500Medium',
    fontSize: 12,
    color: '#888',
    marginTop: 3,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: '40%',
  },
  emptyText: {
    fontFamily: 'Poppins_500Medium',
    fontSize: 16,
    color: '#aaa',
    marginTop: 10,
  },
});