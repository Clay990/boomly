import { Ionicons } from '@expo/vector-icons';
import { Tabs, useRouter } from 'expo-router';
import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useAuth } from '../context/AuthContext';

// --- Component for the Profile Avatar in the Header ---
const HeaderProfileAvatar = () => {
  const { user } = useAuth();
  const router = useRouter();

  if (!user) return null;

  const userName = user.displayName || 'Bloomly User';

  return (
    <TouchableOpacity 
      style={styles.avatarButton} 
      onPress={() => router.push('/profile')}
    >
      <Image
        source={{ uri: user.photoURL || `https://api.dicebear.com/8.x/initials/png?seed=${userName}` }}
        style={styles.avatarImage}
      />
    </TouchableOpacity>
  );
};

// --- Component for the "+" Add Button ---
const TabBarAddButton = () => (
  <View style={styles.addButtonContainer}>
    <Ionicons name="add" size={32} color="#FFFFFF" />
  </View>
);

export default function TabsLayout() {
  const router = useRouter();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: '#6BCB77',
        tabBarShowLabel: false,
        headerStyle: {
          backgroundColor: '#FFFFFF',
          elevation: 0,
          shadowOpacity: 0,
          borderBottomWidth: 1,
          borderBottomColor: '#F0F0F0',
        },
        tabBarStyle: {
          height: 70,
          backgroundColor: '#FFFFFF',
          borderTopWidth: 1,
          borderTopColor: '#F0F0F0',
        }
      }}
    >
      {/* --- Home Tab (Left) --- */}
      <Tabs.Screen
        name="home"
        options={{
          headerTitle: () => (
            <Text style={styles.headerTitle}>🌸 Bloomly</Text>
          ),
          headerRight: () => <HeaderProfileAvatar />,
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="home-outline" size={size} color={color} />
          ),
        }}
      />

      {/* --- ADD THIS NEW TAB --- */}
      <Tabs.Screen
        name="notifications"
        options={{
          title: 'Notifications', // This sets the header title
          headerTitleStyle: { fontFamily: 'Poppins_600SemiBold' },
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="notifications-outline" size={size} color={color} />
          ),
        }}
      />
      {/* ------------------------- */}

      {/* --- Create Post Tab (Middle) --- */}
      <Tabs.Screen
        name="create-post-dummy"
        options={{
          title: 'Create Post',
          tabBarIcon: () => <TabBarAddButton />,
        }}
        listeners={{
          tabPress: (e) => {
            e.preventDefault();
            router.push('/create-post');
          },
        }}
      />

      {/* --- Profile Tab (Right) --- */}
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          headerTitleStyle: { fontFamily: 'Poppins_600SemiBold' },
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person-outline" size={size} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  headerTitle: {
    fontFamily: 'Poppins_700Bold',
    fontSize: 22,
    color: '#333',
  },
  avatarButton: {
    marginRight: 15,
  },
  avatarImage: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#E0E0E0',
  },
  addButtonContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#6BCB77',
    justifyContent: 'center',
    alignItems: 'center',
    bottom: 20, // Lifts the button up
    elevation: 5,
    shadowColor: '#6BCB77',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
});