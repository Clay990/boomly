import { Ionicons } from '@expo/vector-icons';
import * as ImageManipulator from 'expo-image-manipulator'; // <-- 1. Import
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Image,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { userService } from '../services/userService'; // Should be ../
import { useAuth } from './context/AuthContext'; // <-- 2. Use useAuth

export default function EditProfileScreen() {
  const router = useRouter();
  const { user } = useAuth(); // Get the real-time user from context

  // --- 3. Set state from the user context ---
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [username, setUsername] = useState(user?.username || ''); // New state
  const [imageUri, setImageUri] = useState<string | null>(null); // New image to upload
  const [loading, setLoading] = useState(false);

  const currentPhoto = imageUri || user?.photoURL;

  // --- 4. Updated pickImage function with manipulation ---
  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Sorry', 'We need camera roll permissions to make this work!');
      return;
    }

    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 1, // Start with high quality, we will compress
    });

    if (!result.canceled) {
      const originalUri = result.assets[0].uri;

      // --- Add manipulation step ---
      try {
        const manipResult = await ImageManipulator.manipulateAsync(
          originalUri,
          [{ resize: { width: 800 } }], // Resize to max 800px
          { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG }
        );
        setImageUri(manipResult.uri); // Set the *new* compressed URI
      } catch (error) {
        Alert.alert('Error', 'Failed to process image.');
      }
      // -----------------------------
    }
  };

  // --- 5. Updated save logic for username ---
  const handleSave = async () => {
    if (!user) return;
    if (!displayName || !username) {
      Alert.alert('Error', 'Name and username cannot be empty.');
      return;
    }

    setLoading(true);

    try {
      // --- Step 1: Update Profile (Name & Photo) ---
      // This is non-transactional and can be done first.
      await userService.updateUserProfile(user, displayName, imageUri || undefined);
      
      // --- Step 2: Update Username (if it changed) ---
      // This is a separate, transactional call.
      const newUsername = username.toLowerCase();
      if (newUsername !== user.username) {
        try {
          await userService.updateUsername(user.uid, newUsername);
        } catch (usernameError: any) {
          // This will catch "Username is already taken"
          Alert.alert('Username Error', usernameError.message);
          setLoading(false);
          return; // Stop, let the user pick a new username
        }
      }

      // --- If both succeed ---
      setLoading(false);
      Alert.alert('Success', 'Profile updated!');
      router.back(); // Go back to the profile page

    } catch (error: any) {
      setLoading(false);
      Alert.alert('Error', error.message);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      {/* Custom Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Edit Profile</Text>
        <TouchableOpacity onPress={() => router.back()} style={styles.closeButton}>
          <Ionicons name="close-circle" size={30} color="#E0E0E0" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Profile Picture Picker */}
        <TouchableOpacity style={styles.pfpContainer} onPress={pickImage}>
          <Image
            source={currentPhoto ? { uri: currentPhoto } : require('../assets/images/icon.png')} // Fallback
            style={styles.pfp}
          />
          <View style={styles.pfpOverlay}>
            <Ionicons name="camera" size={24} color="#FFFFFF" />
          </View>
        </TouchableOpacity>

        {/* Display Name Input */}
        <Text style={styles.label}>Display Name</Text>
        <View style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            value={displayName}
            onChangeText={setDisplayName}
            placeholder="Your display name"
          />
        </View>

        {/* --- 6. New Username Input --- */}
        <Text style={styles.label}>Username</Text>
        <View style={styles.inputContainer}>
          <Text style={styles.atSign}>@</Text>
          <TextInput
            style={styles.input}
            value={username}
            onChangeText={(text) => setUsername(text.toLowerCase())} // Force lowercase
            placeholder="your_unique_username"
            autoCapitalize="none"
          />
        </View>
        <Text style={styles.hintText}>
          3-15 characters, lowercase, numbers, and underscores only.
        </Text>
        {/* ------------------------- */}

        {/* Save Button */}
        <TouchableOpacity 
          style={styles.saveButton} 
          onPress={handleSave} 
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.saveButtonText}>Save Changes</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// --- 7. Updated Styles ---
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingTop: Platform.OS === 'android' ? 40 : 50,
    paddingBottom: 15,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  headerTitle: { fontSize: 20, fontFamily: 'Poppins_600SemiBold', color: '#333' },
  closeButton: { padding: 5 },
  content: { 
    padding: 20, 
    alignItems: 'center' 
  },
  pfpContainer: {
    marginBottom: 30,
    borderRadius: 60,
    borderWidth: 2,
    borderColor: '#6BCB77',
  },
  pfp: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#E0E0E0',
  },
  pfpOverlay: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    padding: 8,
    borderRadius: 20,
  },
  label: {
    alignSelf: 'flex-start',
    fontFamily: 'Poppins_600SemiBold',
    color: '#333',
    fontSize: 16,
    marginBottom: 5,
    marginTop: 10,
  },
  inputContainer: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    paddingHorizontal: 15,
    marginBottom: 5,
    flexDirection: 'row', // <-- Updated
    alignItems: 'center', // <-- Updated
  },
  atSign: { // <-- New style
    fontFamily: 'Poppins_500Medium',
    fontSize: 16,
    color: '#888',
    marginRight: 5,
  },
  input: {
    flex: 1, // <-- Updated
    height: 50, // <-- Explicit height
    fontFamily: 'Poppins_500Medium',
    fontSize: 16,
    color: '#333',
  },
  hintText: { // <-- New style
    alignSelf: 'flex-start',
    fontFamily: 'Poppins_500Medium',
    color: '#888',
    fontSize: 12,
    marginBottom: 20,
  },
  saveButton: {
    width: '100%',
    backgroundColor: '#6BCB77',
    paddingVertical: 16,
    borderRadius: 30,
    alignItems: 'center',
    marginTop: 20,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontFamily: 'Poppins_600SemiBold',
  },
});