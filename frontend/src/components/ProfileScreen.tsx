import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ScrollView,
  Image,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { launchImageLibrary, ImagePickerResponse, MediaType } from 'react-native-image-picker';
import { useAuth } from '../contexts/AuthContext';
import ApiService, { BASE_URL } from '../services/api';
import TrustScoreDisplay from './TrustScoreDisplay';
import TrustScoreHistoryScreen from './TrustScoreHistoryScreen';
import Icon from 'react-native-vector-icons/FontAwesome5';
import { useEffect } from 'react';


interface ProfileScreenProps {
  onBack: () => void;
}

const ProfileScreen: React.FC<ProfileScreenProps> = ({ onBack }) => {
  const { user, logout, updateProfile } = useAuth();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isUploadingProfilePicture, setIsUploadingProfilePicture] = useState(false);
  const [isTrustModalVisible, setIsTrustModalVisible] = useState(false);
  const [trustScore, setTrustScore] = useState<number | null>(null);

  useEffect(() => {
    let mounted = true;

    const loadTrustScore = async () => {
      try {
        const resp = await ApiService.getMyTrustScore(1, 1); // small request to get current score and latest event
        const data = resp.data || {};
        if (mounted) {
          setTrustScore(data.trust_score ?? null);
        }
      } catch (error) {
        console.error('Failed to load trust score:', error);
      }
    };

    if (user) loadTrustScore();

    return () => { mounted = false; };
  }, [user]);

  const handleProfilePictureUpload = async () => {
    try {
      const result: ImagePickerResponse = await launchImageLibrary({
        mediaType: 'photo' as MediaType,
        quality: 0.8 as any,
        maxWidth: 800,
        maxHeight: 800,
      });

      if (result.assets && result.assets.length > 0) {
        const image = result.assets[0];
        await uploadProfilePicture(image);
      }
    } catch (error) {
      console.error('Error picking image:', error);
      Alert.alert('Error', 'Failed to pick image. Please try again.');
    }
  };

  const uploadProfilePicture = async (image: any) => {
    try {
      setIsUploadingProfilePicture(true);
      
      // Upload image to Google Cloud Storage
      const formData = new FormData();
      formData.append('image', {
        uri: image.uri,
        type: image.type,
        name: image.name || 'profile-picture.jpg',
      } as any);

      // Get the auth token from ApiService
      const token = ApiService.getToken();
      const headers: any = {};
      
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const uploadUrl = `${BASE_URL}/upload`;
      console.log('Uploading profile picture to:', uploadUrl);
      
      const response = await fetch(uploadUrl, {
        method: 'POST',
        body: formData,
        headers,
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Profile picture upload failed:', errorText);
        throw new Error(`Failed to upload profile picture: ${response.status}`);
      }

      const result = await response.json();
      const profileImageUrl = result.data.url;
      console.log('Profile picture uploaded successfully:', profileImageUrl);

      // Update user profile with new image URL
      await updateProfile({ profile_image_url: profileImageUrl });
    } catch (error: any) {
      console.error('Error uploading profile picture:', error);
      Alert.alert('Error', error.message || 'Failed to upload profile picture. Please try again.');
    } finally {
      setIsUploadingProfilePicture(false);
    }
  };

  const handleLogout = async () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            try {
              setIsLoggingOut(true);
              await logout();
            } catch (error) {
              Alert.alert('Error', 'Failed to logout. Please try again.');
            } finally {
              setIsLoggingOut(false);
            }
          },
        },
      ]
    );
  };

  if (!user) {
    return (
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>User not found</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView showsVerticalScrollIndicator={false}>

        {/* Profile Info */}
        <View style={styles.profileSection}>
          <TouchableOpacity 
            style={styles.avatarContainer} 
            onPress={handleProfilePictureUpload}
            disabled={isUploadingProfilePicture}
          >
            {isUploadingProfilePicture ? (
              <View style={styles.avatar}>
                <ActivityIndicator size="large" color="#5A47EB" />
              </View>
            ) : user.profile_image_url ? (
              <Image source={{ uri: user.profile_image_url }} style={styles.avatar} />
            ) : (
              <View style={styles.defaultAvatar}>
                <Text style={styles.avatarText}>
                  {user.first_name.charAt(0)}{user.last_name.charAt(0)}
                </Text>
              </View>
            )}
            <View style={styles.cameraIcon}>
              <Icon name="camera" size={14} color="#fff" />
            </View>
          </TouchableOpacity>
          
          <Text style={styles.userName}>
            {user.first_name} {user.last_name}
          </Text>
          
          <Text style={styles.userEmail}>{user.email}</Text>
          
          {user.phone && (
            <Text style={styles.userPhone}>{user.phone}</Text>
          )}

            {/* Trust Score Display */}
            {trustScore !== null ? (
              <TrustScoreDisplay score={trustScore} onPress={() => setIsTrustModalVisible(true)} />
            ) : (
              <TrustScoreDisplay score={user.trust_score ?? 50} onPress={() => setIsTrustModalVisible(true)} />
            )}

          <View style={styles.statusContainer}>
            <View style={[styles.statusBadge, user.is_verified ? styles.verifiedBadge : styles.unverifiedBadge]}>
              <Text style={styles.statusText}>
                {user.is_verified ? '✓ Verified' : '○ Unverified'}
              </Text>
            </View>
          </View>
        </View>

        {/* Menu Items */}
        <View style={styles.menuSection}>
          <TouchableOpacity style={styles.menuItem}>
            <Icon name="user" size={16} color="#666" style={{ marginRight: 12 }} />
            <Text style={styles.menuText}>Edit Profile</Text>
            <Icon name="chevron-right" size={16} color="#999" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem}>
            <Icon name="lock" size={16} color="#666" style={{ marginRight: 12 }} />
            <Text style={styles.menuText}>Change Password</Text>
            <Icon name="chevron-right" size={16} color="#999" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem}>
            <Icon name="shopping-bag" size={16} color="#666" style={{ marginRight: 12 }} />
            <Text style={styles.menuText}>My Rentals</Text>
            <Icon name="chevron-right" size={16} color="#999" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem}>
            <Icon name="star" solid size={16} color="#666" style={{ marginRight: 12 }} />
            <Text style={styles.menuText}>Reviews & Ratings</Text>
            <Icon name="chevron-right" size={16} color="#999" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem}>
            <Icon name="cog" size={16} color="#666" style={{ marginRight: 12 }} />
            <Text style={styles.menuText}>Settings</Text>
            <Icon name="chevron-right" size={16} color="#999" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuItem}>
            <Icon name="question-circle" size={16} color="#666" style={{ marginRight: 12 }} />
            <Text style={styles.menuText}>Help & Support</Text>
            <Icon name="chevron-right" size={16} color="#999" />
          </TouchableOpacity>
        </View>

        {/* Logout Button */}
        <View style={styles.logoutSection}>
          <TouchableOpacity
            style={[styles.logoutButton, isLoggingOut && styles.disabledButton]}
            onPress={handleLogout}
            disabled={isLoggingOut}
          >
            <Text style={styles.logoutButtonText}>
              {isLoggingOut ? 'Logging Out...' : 'Logout'}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

  <TrustScoreHistoryScreen visible={isTrustModalVisible} onClose={() => setIsTrustModalVisible(false)} />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  placeholder: {
    width: 24,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    fontSize: 16,
    color: '#666',
  },
  profileSection: {
    alignItems: 'center',
    paddingVertical: 24,
  },
  avatarContainer: {
    position: 'relative',
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#e0e0e0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  defaultAvatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#e0e0e0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#666',
  },
  cameraIcon: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: '#5A47EB',
    padding: 6,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#fff',
  },
  userName: {
    fontSize: 20,
    fontWeight: 'bold',
    marginTop: 12,
    color: '#333',
  },
  userEmail: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
  },
  userPhone: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  statusContainer: {
    marginTop: 12,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  verifiedBadge: {
    backgroundColor: '#e7f7ed',
  },
  unverifiedBadge: {
    backgroundColor: '#f8e7e7',
  },
  statusText: {
    color: '#333',
    fontSize: 12,
    fontWeight: '600',
  },
  menuSection: {
    marginTop: 16,
    paddingHorizontal: 16,
  },
  menuItem: {
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  menuText: {
    flex: 1,
    color: '#333',
    fontWeight: '600',
  },
  logoutSection: {
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  logoutButton: {
    backgroundColor: '#ef4444',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
  },
  disabledButton: {
    opacity: 0.6,
  },
  logoutButtonText: {
    color: '#fff',
    fontWeight: '700',
  },
});

export default ProfileScreen;
