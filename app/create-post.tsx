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
    View
} from 'react-native';
import RNPickerSelect from 'react-native-picker-select';
import { postService } from '../services/postService';
import { useAuth } from './context/AuthContext'; // <-- 2. Use useAuth

export default function CreatePostScreen() {
  const router = useRouter();
  const { user } = useAuth(); // Get user from context
  const [postText, setPostText] = useState('');
  const [category, setCategory] = useState(null);
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // --- 3. Updated pickImage function ---
  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Sorry, we need camera roll permissions to add an image.');
      return;
    }

    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [4, 3], // Common aspect ratio for posts
      quality: 1, // Start with high quality, we will compress
    });

    if (!result.canceled) {
      const originalUri = result.assets[0].uri;

      // --- Add manipulation step ---
      try {
        const manipResult = await ImageManipulator.manipulateAsync(
          originalUri,
          [{ resize: { width: 1080 } }], // Resize to max 1080px width
          { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG }
        );
        setImageUri(manipResult.uri); // Set the *new* compressed URI
      } catch (error) {
        Alert.alert('Error', 'Failed to process image.');
      }
      // -----------------------------
    }
  };
  // ---------------------------------

  const handlePost = async () => {
    if (!user) {
      Alert.alert('Error', 'You must be logged in to post.');
      return;
    }
    if (!postText || !category) {
      Alert.alert('Incomplete', 'Please fill in all fields and select a category.');
      return;
    }

    setLoading(true);
    try {
      // Pass the (potentially null) imageUri to the service
      await postService.createPost(user, postText, category, imageUri || undefined);
      
      setLoading(false);
      Alert.alert('Success!', 'Your thoughts have been shared.');
      router.back(); // Go back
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
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Share your thoughts 💭</Text>
        <TouchableOpacity onPress={() => router.back()} style={styles.closeButton}>
          <Ionicons name="close-circle" size={30} color="#E0E0E0" />
        </TouchableOpacity>
      </View>

      <ScrollView 
        style={styles.scrollContainer} 
        contentContainerStyle={styles.scrollContentContainer}
        keyboardShouldPersistTaps="handled"
      >
        {/* Text Input Card */}
        <View style={styles.inputCard}>
          <TextInput
            style={styles.textInput}
            multiline
            placeholder="What's on your mind?"
            placeholderTextColor="#888"
            value={postText}
            onChangeText={setPostText}
            autoFocus={true}
          />
          {/* Show image preview if selected */}
          {imageUri && (
            <Image source={{ uri: imageUri }} style={styles.imagePreview} />
          )}
        </View>

        {/* Category Picker Card */}
        <View style={styles.pickerCard}>
          <RNPickerSelect
            onValueChange={(value) => setCategory(value)}
            placeholder={{ label: 'Select a category...', value: null }}
            items={[
              { label: 'Fitness', value: 'fitness' },
              { label: 'Nutrition', value: 'nutrition' },
              { label: 'Mental Health', value: 'mental_health' },
              { label: 'General', value: 'general' },
            ]}
            style={pickerSelectStyles}
            useNativeAndroidPickerStyle={false}
            Icon={() => <Ionicons name="chevron-down" size={24} color="#888" />}
          />
        </View>

        {/* Action Buttons Card */}
        <View style={styles.actionsCard}>
          <TouchableOpacity style={styles.actionButton} onPress={pickImage}>
            <Ionicons name="image-outline" size={26} color="#6BCB77" />
            <Text style={styles.actionButtonText}>
              {imageUri ? 'Change Photo' : 'Add Photo'}
            </Text>
          </TouchableOpacity>
        </View>

      </ScrollView>

      {/* Post Button */}
      <View style={styles.footer}>
        <TouchableOpacity 
          style={styles.postButton} 
          onPress={handlePost} 
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.postButtonText}>Post</Text>
          )}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

// --- STYLES (All styles remain the same) ---
const pickerSelectStyles = StyleSheet.create({
  inputIOS: {
    fontSize: 16,
    fontFamily: 'Poppins_500Medium',
    paddingVertical: 16,
    paddingHorizontal: 15,
    color: '#333',
  },
  inputAndroid: {
    fontSize: 16,
    fontFamily: 'Poppins_500Medium',
    paddingVertical: 16,
    paddingHorizontal: 15,
    color: '#333',
  },
  iconContainer: {
    top: 18,
    right: 15,
  },
  placeholder: {
    color: '#888',
  },
});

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
  scrollContainer: { flex: 1, paddingHorizontal: 15 },
  scrollContentContainer: { paddingBottom: 20 },
  inputCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    marginTop: 15,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    minHeight: 200,
    paddingHorizontal: 15,
    paddingVertical: 10,
  },
  textInput: {
    fontFamily: 'Poppins_500Medium',
    fontSize: 18,
    color: '#333',
    minHeight: 100,
    textAlignVertical: 'top',
  },
  imagePreview: {
    width: '100%',
    height: 180,
    borderRadius: 10,
    marginTop: 15,
  },
  pickerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    marginTop: 15,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  actionsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    marginTop: 15,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    flexDirection: 'row',
    padding: 10,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E8F5E9',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 20,
    marginRight: 10,
  },
  actionButtonText: {
    fontFamily: 'Poppins_500Medium',
    fontSize: 14,
    color: '#6BCB77',
    marginLeft: 6,
  },
  footer: {
    padding: 15,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
  },
  postButton: {
    backgroundColor: '#6BCB77',
    paddingVertical: 16,
    borderRadius: 30,
    alignItems: 'center',
  },
  postButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontFamily: 'Poppins_600SemiBold',
  },
});