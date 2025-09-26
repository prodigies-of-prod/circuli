import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Image,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Dimensions,
  ActivityIndicator,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { launchImageLibrary, launchCamera, ImagePickerResponse, MediaType } from 'react-native-image-picker';

import { locationManager, LocationError } from '../utils/locationUtils';

import { PermissionsAndroid } from 'react-native';
import Geolocation from 'react-native-geolocation-service';

// Conditional MapView import
let MapView: any = null;
let Marker: any = null;
let Region: any = null;

// Try to import MapView on both platforms
  try {
    const maps = require('react-native-maps');
    MapView = maps.default;
    Marker = maps.Marker;
    Region = maps.Region;
  } catch (error) {
  console.log('MapView not available:', error);
}
import { useAuth } from '../contexts/AuthContext';
import ApiService, { BASE_URL } from '../services/api';
import SvgIcon from './common/SvgIcon';
import { normalizeCategories, UiCategory } from './common/categoryIcons';

const { width } = Dimensions.get('window');

interface AddProductScreenProps {
  onBack: () => void;
}

interface SelectedImage {
  uri: string;
  type: string;
  name: string;
}

// Helper function to request camera permissions on Android
const requestCameraPermission = async (): Promise<boolean> => {
  if (Platform.OS !== 'android') {
    return true; // iOS handles permissions automatically
  }

  try {
    const granted = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.CAMERA,
      {
        title: 'Camera Permission',
        message: 'This app needs camera access to take photos of your products.',
        buttonNeutral: 'Ask Me Later',
        buttonNegative: 'Cancel',
        buttonPositive: 'OK',
      },
    );

    if (granted === PermissionsAndroid.RESULTS.GRANTED) {
      console.log('Camera permission granted');
      return true;
    } else {
      console.log('Camera permission denied');
      Alert.alert(
        'Camera Permission Required',
        'Camera access is needed to take photos. Please enable camera permissions in your device settings.',
        [{ text: 'OK' }]
      );
      return false;
    }
  } catch (err) {
    console.warn('Camera permission request error:', err);
    Alert.alert('Error', 'Failed to request camera permission. Please try again.');
    return false;
  }
};

const AddProductScreen: React.FC<AddProductScreenProps> = ({ onBack }) => {
  const { user } = useAuth();
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    price: '',
    security_deposit: '',
    category_id: '',
    condition: 'excellent',
    location: '',
    latitude: '',
    longitude: '',
    tags: [] as string[],
    specs: '',
  });
  const [categories, setCategories] = useState<UiCategory[]>([]);
  const [selectedImages, setSelectedImages] = useState<SelectedImage[]>([]);
  const [isAiProcessing, setIsAiProcessing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [locationLoading, setLocationLoading] = useState(false);
  const [currentLocation, setCurrentLocation] = useState<{
    latitude: number;
    longitude: number;
    address: string;
  } | null>(null);
  const [showManualAddress, setShowManualAddress] = useState(false);
  const [manualAddress, setManualAddress] = useState('');
  const [isGeocoding, setIsGeocoding] = useState(false);

  // Map selection state
  const [showMapModal, setShowMapModal] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState<{
    latitude: number;
    longitude: number;
    address: string;
  } | null>(null);
  const [mapRegion, setMapRegion] = useState<{
    latitude: number;
    longitude: number;
    latitudeDelta: number;
    longitudeDelta: number;
  }>({
    latitude: 12.9716, // Bangalore default
    longitude: 77.5946,
    latitudeDelta: 0.0922,
    longitudeDelta: 0.0421,
  });

  const predefinedTags = [
    'New', 'Used', 'Excellent', 'Good', 'Fair', 'Professional', 'Beginner', 
    'Heavy Duty', 'Lightweight', 'Portable', 'Digital', 'Analog', 'Wireless',
    'Corded', 'Rechargeable', 'Waterproof', 'Shockproof', 'High Quality',
    'Budget Friendly', 'Premium', 'Eco-Friendly', 'Compact', 'Large'
  ];

  useEffect(() => {
    loadCategories();
    // Delay location detection to prevent Android crashes
    const timer = setTimeout(() => {
      getCurrentLocation();
    }, 1000);
    
    return () => clearTimeout(timer);
  }, []);

  const loadCategories = async () => {
    try {
      const response = await ApiService.getCategories();
      setCategories(normalizeCategories(response.data || []));
    } catch (error) {
      console.error('Error loading categories:', error);
    }
  };

  const getCurrentLocation = async () => {
    try {
      setLocationLoading(true);
      const location = await locationManager.getCurrentLocation();
      
      console.log('GPS coordinates:', location.latitude, location.longitude);
      
      setCurrentLocation({
        latitude: location.latitude,
        longitude: location.longitude,
        address: location.address || 'Location detected'
      });
      
      // Update form data with location
      setFormData(prev => ({
        ...prev,
        latitude: location.latitude.toString(),
        longitude: location.longitude.toString(),
        location: location.address || 'Location detected'
      }));
      
      setLocationLoading(false);
    } catch (error) {
      const locationError = error as LocationError;
      console.error('Location error:', locationError);
      
      locationManager.showLocationErrorAlert(locationError, getCurrentLocation);
      setLocationLoading(false);
      
      // Set fallback location
      const fallback = locationManager.getFallbackLocation();
      setCurrentLocation({
        latitude: fallback.latitude,
        longitude: fallback.longitude,
        address: fallback.address
      });
    }
  };

  const getAddressFromCoordinates = async (latitude: number, longitude: number): Promise<string> => {
    try {
      // Using OpenStreetMap Nominatim API (free, no API key required)
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1`,
        {
          headers: {
            'Accept': 'application/json',
            'User-Agent': 'rental-app/1.0 (+https://example.app)',
            'Accept-Language': 'en',
          },
        }
      );
      
      if (!response.ok) {
        throw new Error('Failed to fetch address');
      }
      
      const data = await response.json();
      
      if (data && data.display_name) {
        // Format the address nicely
        const address = data.display_name;
        return address;
      } else {
        throw new Error('No address found');
      }
    } catch (error) {
      console.error('Reverse geocoding error:', error);
      // Fallback to coordinates if address lookup fails
      return `${Number(latitude).toFixed(6)}, ${Number(longitude).toFixed(6)}`;
    }
  };

  const geocodeAddress = async (address: string) => {
    try {
      setIsGeocoding(true);
      const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}&limit=1`;
      const res = await fetch(url, {
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'rental-app/1.0 (+https://example.app)',
          'Accept-Language': 'en',
        },
      });
      if (!res.ok) throw new Error(`Geocoding failed (${res.status})`);
      const results = await res.json();
      if (!Array.isArray(results) || results.length === 0) throw new Error('No results for that address');
      const first = results[0];
      const lat = parseFloat(first.lat);
      const lon = parseFloat(first.lon);
      const display = first.display_name as string;

      // Update selected/current location and form data
      const loc = { latitude: lat, longitude: lon, address: display };
      setCurrentLocation(loc);
      setSelectedLocation(loc);
      setFormData(prev => ({
        ...prev,
        latitude: String(lat),
        longitude: String(lon),
        location: display,
      }));
      setErrors(prev => ({ ...prev, location: '' }));
      setShowManualAddress(false);
    } catch (e: any) {
      console.error('Geocode error:', e);
      // Fallback: save typed address without coordinates so user can proceed
      if (address && address.trim()) {
        setFormData(prev => ({ ...prev, location: address.trim() }));
        setErrors(prev => ({ ...prev, location: '' }));
        setShowManualAddress(false);
        Alert.alert('Using typed address', 'We saved your address without a map location.');
      } else {
        Alert.alert('Address Not Found', e?.message || 'Please try a different address');
      }
    } finally {
      setIsGeocoding(false);
    }
  };

  // Map selection functions
  const openMapSelection = () => {
    console.log('Opening map selection modal...');
    setShowMapModal(true);
    // Set initial region to current location if available
    if (currentLocation) {
      console.log('Setting map region to current location:', currentLocation);
      setMapRegion({
        latitude: currentLocation.latitude,
        longitude: currentLocation.longitude,
        latitudeDelta: 0.0922,
        longitudeDelta: 0.0421,
      });
    } else {
      console.log('No current location, using default Bangalore region');
    }
  };

  const handleMapPress = async (event: any) => {
    console.log('Map pressed!', event.nativeEvent);
    const { latitude, longitude } = event.nativeEvent.coordinate;
    console.log('Selected coordinates:', latitude, longitude);
    
    try {
      const address = await getAddressFromCoordinates(latitude, longitude);
      console.log('Got address:', address);
      setSelectedLocation({
        latitude,
        longitude,
        address
      });
    } catch (error) {
      console.error('Error getting address from map selection:', error);
      setSelectedLocation({
        latitude,
        longitude,
        address: `${Number(latitude).toFixed(6)}, ${Number(longitude).toFixed(6)}`
      });
    }
  };

  const confirmMapSelection = () => {
    if (selectedLocation) {
      setCurrentLocation(selectedLocation);
      setFormData(prev => ({
        ...prev,
        latitude: selectedLocation.latitude.toString(),
        longitude: selectedLocation.longitude.toString(),
        location: selectedLocation.address
      }));
    }
    setShowMapModal(false);
    setSelectedLocation(null);
  };

  const cancelMapSelection = () => {
    setShowMapModal(false);
    setSelectedLocation(null);
  };

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.name.trim()) {
      newErrors.name = 'Product name is required';
    }

    if (!formData.description.trim()) {
      newErrors.description = 'Description is required';
    }

    if (!formData.price.trim()) {
      newErrors.price = 'Price is required';
    } else if (isNaN(Number(formData.price)) || Number(formData.price) <= 0) {
      newErrors.price = 'Please enter a valid price';
    }

    if (formData.security_deposit.trim() && (isNaN(Number(formData.security_deposit)) || Number(formData.security_deposit) < 0)) {
      newErrors.security_deposit = 'Please enter a valid security deposit amount';
    }

    if (!formData.category_id) {
      newErrors.category_id = 'Please select a category';
    }

    // Location: if manual address mode is active, skip strict validation
    if (!showManualAddress) {
      if (!formData.location.trim()) {
        newErrors.location = 'Location is required';
      }
    }

    // Specs are optional and don't need validation

    if (selectedImages.length === 0) {
      newErrors.images = 'At least one image is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleImagePicker = () => {
    Alert.alert(
      'Add Photo',
      'Choose how you want to add a photo',
      [
        {
          text: 'Take Photo',
          onPress: () => takePhoto(),
        },
        {
          text: 'Choose from Gallery',
          onPress: () => selectFromGallery(),
        },
        {
          text: 'Cancel',
          style: 'cancel',
        },
      ],
      { cancelable: true }
    );
  };

  const takePhoto = async () => {
    try {
      // Request camera permission first
      const hasPermission = await requestCameraPermission();
      if (!hasPermission) {
        return; // Permission denied, user was already alerted
      }

      const options = {
        mediaType: 'photo' as MediaType,
        quality: 0.8 as any,
        maxWidth: 1024,
        maxHeight: 1024,
      };

      launchCamera(options, (response: ImagePickerResponse) => {
        console.log('Camera response:', response);

        if (response.didCancel) {
          console.log('User cancelled camera');
          return;
        }

        if (response.errorMessage) {
          console.error('Camera error:', response.errorMessage);
          Alert.alert(
            'Camera Error',
            response.errorMessage || 'Failed to take photo. Please try again.',
            [{ text: 'OK' }]
          );
          return;
        }

        if (response.assets && response.assets[0]) {
          const asset = response.assets[0];
          const newImage: SelectedImage = {
            uri: asset.uri || '',
            type: asset.type || 'image/jpeg',
            name: asset.fileName || `image_${Date.now()}.jpg`,
          };
          setSelectedImages(prev => [...prev, newImage]);
        } else {
          Alert.alert('Error', 'No photo was captured. Please try again.');
        }
      });
    } catch (error) {
      console.error('Error in takePhoto:', error);
      Alert.alert('Error', 'Failed to launch camera. Please try again.');
    }
  };

  const selectFromGallery = () => {
    const options = {
      mediaType: 'photo' as MediaType,
      quality: 0.8 as any,
      maxWidth: 1024,
      maxHeight: 1024,
    };

    launchImageLibrary(options, (response: ImagePickerResponse) => {
      if (response.didCancel || response.errorMessage) {
        return;
      }

      if (response.assets && response.assets[0]) {
        const asset = response.assets[0];
        const newImage: SelectedImage = {
          uri: asset.uri || '',
          type: asset.type || 'image/jpeg',
          name: asset.fileName || `image_${Date.now()}.jpg`,
        };
        setSelectedImages(prev => [...prev, newImage]);
      }
    });
  };

  // Pick an image specifically for AI assist, then process it
  const pickImageForAi = () => {
    Alert.alert(
      'AI Assist',
      'Choose how you want to add a photo for AI processing',
      [
        {
          text: 'Take Photo',
          onPress: () => takePhotoForAi(),
        },
        {
          text: 'Choose from Gallery',
          onPress: () => selectFromGalleryForAi(),
        },
        {
          text: 'Cancel',
          style: 'cancel',
        },
      ],
      { cancelable: true }
    );
  };

  const takePhotoForAi = async () => {
    try {
      // Request camera permission first
      const hasPermission = await requestCameraPermission();
      if (!hasPermission) {
        return; // Permission denied, user was already alerted
      }

      const options = {
        mediaType: 'photo' as MediaType,
        quality: 0.8 as any,
        maxWidth: 1024,
        maxHeight: 1024,
      };

      launchCamera(options, async (response: ImagePickerResponse) => {
        console.log('AI Camera response:', response);

        if (response.didCancel) {
          console.log('User cancelled AI camera');
          return;
        }

        if (response.errorMessage) {
          console.error('AI Camera error:', response.errorMessage);
          Alert.alert(
            'Camera Error',
            response.errorMessage || 'Failed to take photo for AI processing. Please try again.',
            [{ text: 'OK' }]
          );
          return;
        }

        if (response.assets && response.assets[0]) {
          const asset = response.assets[0];
          const image: SelectedImage = {
            uri: asset.uri || '',
            type: asset.type || 'image/jpeg',
            name: asset.fileName || `image_${Date.now()}.jpg`,
          };

          // Add to selected images UI
          setSelectedImages(prev => [...prev, image]);

          // Process for AI suggestion
          await processImageWithAi(image);
        } else {
          Alert.alert('Error', 'No photo was captured. Please try again.');
        }
      });
    } catch (error) {
      console.error('Error in takePhotoForAi:', error);
      Alert.alert('Error', 'Failed to launch camera. Please try again.');
    }
  };

  const selectFromGalleryForAi = () => {
    const options = {
      mediaType: 'photo' as MediaType,
      quality: 0.8 as any,
      maxWidth: 1024,
      maxHeight: 1024,
    };

    launchImageLibrary(options, async (response: ImagePickerResponse) => {
      if (response.didCancel || response.errorMessage) {
        return;
      }

      if (response.assets && response.assets[0]) {
        const asset = response.assets[0];
        const image: SelectedImage = {
          uri: asset.uri || '',
          type: asset.type || 'image/jpeg',
          name: asset.fileName || `image_${Date.now()}.jpg`,
        };

        // Add to selected images UI
        setSelectedImages(prev => [...prev, image]);

        // Process for AI suggestion
        await processImageWithAi(image);
      }
    });
  };

  const processImageWithAi = async (image: SelectedImage) => {
    try {
      setIsAiProcessing(true);

      const form = new FormData();
      form.append('image', {
        uri: image.uri,
        type: image.type || 'image/jpeg',
        name: image.name || `image_${Date.now()}.jpg`,
      } as any);

  // FormData may not be correctly typed for TS; cast to any to call the JS ApiService
  const res = await ApiService.aiSuggestProduct({ formData: form as any });

      if (res && res.success && res.data) {
        const suggestion = res.data;

        // Apply suggested name if present and form is empty
        if (suggestion.name && (!formData.name || formData.name.trim() === '')) {
          updateFormData('name', suggestion.name);
        }

        // Apply suggested description if present and form is empty
        if (suggestion.description && (!formData.description || formData.description.trim() === '')) {
          updateFormData('description', suggestion.description);
        }

        // Apply suggested specifications if present and form is empty
        if (suggestion.specifications && (!formData.specs || formData.specs.trim() === '')) {
          updateFormData('specs', suggestion.specifications);
        }
      } else {
        Alert.alert('AI Suggestion', 'Could not extract useful data from the image. Please fill the form manually.');
      }
    } catch (error: any) {
      console.error('AI suggestion error:', error);
      Alert.alert('AI Error', error.message || 'Failed to process image with AI');
    } finally {
      setIsAiProcessing(false);
    }
  };

  const removeImage = (index: number) => {
    setSelectedImages(prev => prev.filter((_, i) => i !== index));
  };

  const toggleTag = (tag: string) => {
    setFormData(prev => ({
      ...prev,
      tags: prev.tags.includes(tag)
        ? prev.tags.filter(t => t !== tag)
        : [...prev.tags, tag]
    }));
  };

  const handleSubmit = async () => {
    console.log('=== Starting Product Creation ===');
    console.log('Form data:', formData);
    console.log('Selected images:', selectedImages);
    console.log('API Token:', ApiService.getToken());
    
    if (!validateForm()) {
      console.log('Form validation failed');
      return;
    }

    try {
      setLoading(true);
      console.log('Form validation passed, starting upload...');
      
      // Upload images to Google Cloud Storage
      const imageUrls = await uploadImages();
      console.log('Images uploaded successfully:', imageUrls);
      
      // Create product data
      // If user typed an address, apply it to form data before submit
      const patchedFormData = { ...formData };
      if (showManualAddress && manualAddress.trim()) {
        patchedFormData.location = manualAddress.trim();
      }

      const { price, security_deposit, specs, ...restFormData } = patchedFormData;
      
      const productData: any = {
        ...restFormData,
        daily_rate: Number(price), // Map price to daily_rate
        security_deposit: security_deposit ? Number(security_deposit) : null,
        latitude: formData.latitude ? Number(formData.latitude) : null,
        longitude: formData.longitude ? Number(formData.longitude) : null,
        location: patchedFormData.location ? { address: patchedFormData.location } : null, // JSON object or null
        specifications: specs?.trim() || null,
        images: imageUrls,
        // Don't send owner_id - backend will add it from req.user.id
      };

      console.log('Product data to send:', productData);
      console.log('Form data before processing:', formData);
      console.log('Rest form data:', restFormData);
      console.log('Calling ApiService.createProduct...');
      
      const result = await ApiService.createProduct(productData);
      console.log('Product created successfully:', result);
      
      Alert.alert('Success', 'Product created successfully!', [
        { text: 'OK', onPress: onBack }
      ]);
    } catch (error: any) {
      console.error('Error creating product:', error);
      console.error('Error details:', error.message);
      
      // Show detailed validation errors if available
      let errorMessage = error.message || 'Failed to create product. Please try again.';
      
      if (error.response?.data?.errors) {
        const validationErrors = error.response.data.errors;
        console.error('Validation errors:', validationErrors);
        errorMessage = `Validation errors:\n${validationErrors.map((err: any) => `• ${err.field}: ${err.message}`).join('\n')}`;
      }
      
      Alert.alert('Error', errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const uploadImages = async (): Promise<string[]> => {
    console.log('Starting image upload for', selectedImages.length, 'images');
    
    if (selectedImages.length === 0) {
      console.log('No images to upload, returning empty array');
      return [];
    }
    
    const uploadPromises = selectedImages.map(async (image, index) => {
      console.log(`Uploading image ${index + 1}:`, image.name);
      
      const formData = new FormData();
      formData.append('image', {
        uri: image.uri,
        type: image.type,
        name: image.name,
      } as any);

      // Get the auth token from ApiService
      const token = ApiService.getToken();
      const headers: any = {};
      
      if (token) {
        headers.Authorization = `Bearer ${token}`;
        console.log('Using auth token for upload');
      } else {
        console.log('No auth token available for upload');
      }

      const uploadUrl = `${BASE_URL}/upload`;
      console.log('Sending upload request to:', uploadUrl);
      
      const response = await fetch(uploadUrl, {
        method: 'POST',
        body: formData,
        headers,
      });

      console.log('Upload response status:', response.status);

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Upload failed:', errorText);
        throw new Error(`Failed to upload image: ${response.status}`);
      }

      const result = await response.json();
      console.log(`Image ${index + 1} uploaded successfully:`, result.data.url);
      return result.data.url;
    });

    const results = await Promise.all(uploadPromises);
    console.log('All images uploaded successfully:', results);
    return results;
  };

  const updateFormData = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardAvoidingView}
      >
        <ScrollView showsVerticalScrollIndicator={false}>
          <View style={styles.aiHeroCard}>
            <Text style={styles.aiHeroTitle}>Generate details with AI</Text>
            <Text style={styles.aiHeroSubtitle}>Upload or take a photo and let AI fill name, description and specs.</Text>
            <TouchableOpacity
              style={[styles.aiHeroButton, isAiProcessing && styles.aiHeroButtonDisabled]}
              onPress={pickImageForAi}
              disabled={isAiProcessing}
            >
              {isAiProcessing ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.aiHeroButtonText}>Smart listing</Text>
              )}
            </TouchableOpacity>
          </View>

          <View style={styles.form}>
            {/* Images (moved to top, next to AI hero) */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Photos *</Text>
              <View style={styles.imageContainer}>
                {selectedImages.map((image, index) => (
                  <View key={index} style={styles.imageWrapper}>
                    <Image source={{ uri: image.uri }} style={styles.selectedImage} />
                    <TouchableOpacity
                      style={styles.removeImageButton}
                      onPress={() => removeImage(index)}
                    >
                      <Text style={styles.removeImageText}>×</Text>
                    </TouchableOpacity>
                  </View>
                ))}
                {selectedImages.length < 5 && (
                  <>
                    <TouchableOpacity style={styles.addImageButton} onPress={handleImagePicker}>
                      <Text style={styles.addImageText}>+</Text>
                      <Text style={styles.addImageLabel}>Add Photo</Text>
                    </TouchableOpacity>
                  </>
                )}
              </View>
              {errors.images && <Text style={styles.errorText}>{errors.images}</Text>}
            </View>
            {/* Product Name */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Product Name *</Text>
              <TextInput
                style={[styles.input, errors.name && styles.inputError]}
                value={formData.name}
                onChangeText={(value) => updateFormData('name', value)}
                placeholder="Enter product name"
                autoCapitalize="words"
              />
              {errors.name && <Text style={styles.errorText}>{errors.name}</Text>}
            </View>

            {/* Description */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Description *</Text>
              <TextInput
                style={[styles.textArea, errors.description && styles.inputError]}
                value={formData.description}
                onChangeText={(value) => updateFormData('description', value)}
                placeholder="Describe your product..."
                multiline
                numberOfLines={4}
                textAlignVertical="top"
              />
              {errors.description && <Text style={styles.errorText}>{errors.description}</Text>}
            </View>

            {/* Price */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Price per day (₹) *</Text>
              <TextInput
                style={[styles.input, errors.price && styles.inputError]}
                value={formData.price}
                onChangeText={(value) => updateFormData('price', value)}
                placeholder="Enter price"
                keyboardType="numeric"
              />
              {errors.price && <Text style={styles.errorText}>{errors.price}</Text>}
            </View>

            {/* Security Deposit */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Security Deposit (₹)</Text>
              <TextInput
                style={[styles.input, errors.security_deposit && styles.inputError]}
                value={formData.security_deposit}
                onChangeText={(value) => updateFormData('security_deposit', value)}
                placeholder="Enter security deposit (optional)"
                keyboardType="numeric"
              />
              {errors.security_deposit && <Text style={styles.errorText}>{errors.security_deposit}</Text>}
            </View>

            {/* Specifications */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Specifications</Text>
              <TextInput
                style={[styles.input, styles.multilineInput, errors.specs && styles.inputError]}
                value={formData.specs}
                onChangeText={(value) => updateFormData('specs', value)}
                placeholder="Enter product specifications, e.g. Brand: Canon, Model: EOS R5, Sensor: 45MP, Weight: 650g"
                multiline
                numberOfLines={4}
                textAlignVertical="top"
              />
              {errors.specs && <Text style={styles.errorText}>{errors.specs}</Text>}
            </View>

            {/* Category */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Category *</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryScroll}>
                {categories.map((category) => (
                  <TouchableOpacity
                    key={category.id}
                    style={[
                      styles.categoryButton,
                      formData.category_id === category.id && styles.selectedCategory,
                    ]}
                    onPress={() => updateFormData('category_id', category.id)}
                  >
                    <SvgIcon name={category.iconKey} size={20} color={formData.category_id === category.id ? '#5A47EB' : '#ffff'} style={{ marginBottom: 4 } as any} />
                    <Text style={[
                      styles.categoryText,
                      formData.category_id === category.id && styles.selectedCategoryText,
                    ]}>
                      {category.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              {errors.category_id && <Text style={styles.errorText}>{errors.category_id}</Text>}
            </View>

            {/* Condition */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Condition</Text>
              <View style={styles.conditionButtons}>
                {['excellent', 'good', 'fair', 'poor'].map((condition) => (
                  <TouchableOpacity
                    key={condition}
                    style={[
                      styles.conditionButton,
                      formData.condition === condition && styles.selectedCondition,
                    ]}
                    onPress={() => updateFormData('condition', condition)}
                  >
                    <Text style={[
                      styles.conditionText,
                      formData.condition === condition && styles.selectedConditionText,
                    ]}>
                      {condition.charAt(0).toUpperCase() + condition.slice(1)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Location */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Location *</Text>
          <View style={styles.locationButtons}>
            <TouchableOpacity 
              style={[styles.locationOptionButton, locationLoading && styles.locationOptionButtonDisabled]}
              onPress={getCurrentLocation}
              disabled={locationLoading}
            >
              {locationLoading ? (
                <ActivityIndicator size="small" color="#5A47EB" />
              ) : (
                <SvgIcon name="location" size={16} color="#333" style={styles.locationOptionIcon as any} />
              )}
              <Text style={styles.locationOptionLabel}>Current Location</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.locationOptionButton, Platform.OS === 'android' && styles.locationOptionButtonDisabled]}
              onPress={Platform.OS === 'ios' ? openMapSelection : () => Alert.alert('Map Selection', 'Map selection is not available on Android. Please use "Current Location" instead.')}
            >
              <SvgIcon name="location" size={16} color="#333" style={styles.locationOptionIcon as any} />
              <Text style={[styles.locationOptionLabel, Platform.OS === 'android' && styles.locationOptionLabelDisabled]}>
                Select from Map {Platform.OS === 'android' ? '(iOS only)' : ''}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={styles.locationOptionButton}
              onPress={() => setShowManualAddress(prev => !prev)}
            >
              <SvgIcon name="search" size={16} color="#333" style={styles.locationOptionIcon as any} />
              <Text style={styles.locationOptionLabel}>Enter Address</Text>
            </TouchableOpacity>
          </View>

          {showManualAddress && (
            <View style={styles.locationManualContainer}>
              <TextInput
                style={styles.addressInput}
                placeholder="Type address (e.g., 221B Baker Street, London)"
                placeholderTextColor="#999"
                value={manualAddress}
                onChangeText={setManualAddress}
              />
              <TouchableOpacity
                style={[styles.useAddressButton, (!manualAddress.trim() || isGeocoding) && styles.useAddressButtonDisabled]}
                onPress={() => manualAddress.trim() && geocodeAddress(manualAddress.trim())}
                disabled={!manualAddress.trim() || isGeocoding}
              >
                {isGeocoding ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.useAddressButtonText}>Use this address</Text>
                )}
              </TouchableOpacity>
            </View>
          )}

          <TextInput
            style={[styles.input, styles.readOnlyInput, errors.location && styles.inputError]}
            value={formData.location}
            placeholder="Location will be detected automatically"
            placeholderTextColor="#999"
            editable={false}
          />
          
          {/* Mini Map Preview */}
          {currentLocation && (
            <View style={styles.miniMapContainer}>
              <View style={styles.miniMapWrapper}>
                {MapView && Marker ? (
                  <MapView
                    style={styles.miniMap}
                    region={{
                      latitude: currentLocation.latitude,
                      longitude: currentLocation.longitude,
                      latitudeDelta: 0.01,
                      longitudeDelta: 0.01,
                    }}
                    scrollEnabled={false}
                    zoomEnabled={false}
                    pitchEnabled={false}
                    rotateEnabled={false}
                    showsUserLocation={false}
                    showsMyLocationButton={false}
                    showsCompass={false}
                    showsScale={false}
                    showsBuildings={true}
                    mapType="standard"
                  >
                    <Marker
                      coordinate={{
                        latitude: currentLocation.latitude,
                        longitude: currentLocation.longitude,
                      }}
                      title="Selected Location"
                      pinColor="#5A47EB"
                    />
                  </MapView>
                ) : (
                  <View style={styles.miniMapFallback}>
                    <Text style={styles.miniMapFallbackIcon}>📍</Text>
                    <Text style={styles.miniMapFallbackText}>Location Selected</Text>
                    <Text style={styles.miniMapFallbackCoords}>
                      {Number(currentLocation.latitude).toFixed(6)}, {Number(currentLocation.longitude).toFixed(6)}
                    </Text>
                  </View>
                )}
              </View>
            </View>
          )}
          
          {errors.location && <Text style={styles.errorText}>{errors.location}</Text>}
        </View>

            {/* Tags */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Tags</Text>
              <View style={styles.tagsContainer}>
                {predefinedTags.map((tag) => (
                  <TouchableOpacity
                    key={tag}
                    style={[
                      styles.tagButton,
                      formData.tags.includes(tag) && styles.selectedTag,
                    ]}
                    onPress={() => toggleTag(tag)}
                  >
                    <Text style={[
                      styles.tagText,
                      formData.tags.includes(tag) && styles.selectedTagText,
                    ]}>
                      {tag}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Submit Button */}
            <TouchableOpacity
              style={[styles.submitButton, loading && styles.disabledButton]}
              onPress={handleSubmit}
              disabled={loading}
            >
              <Text style={styles.submitButtonText}>
                {loading ? 'Creating Product...' : 'Create Product'}
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Map Selection Modal */}
      <Modal
        visible={showMapModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={cancelMapSelection}
      >
        <SafeAreaView style={styles.modalContainer} edges={['bottom']}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Select Location on Map</Text>
            <TouchableOpacity onPress={cancelMapSelection} style={styles.closeButton}>
              <Text style={styles.closeButtonText}>×</Text>
            </TouchableOpacity>
          </View>
          
          <View style={styles.mapContainer}>
            {MapView && Marker ? (
              <MapView
                style={styles.map}
                region={mapRegion}
                onRegionChangeComplete={setMapRegion}
                onPress={handleMapPress}
                showsUserLocation={true}
                showsMyLocationButton={true}
                mapType="standard"
                onMapReady={() => console.log('Map is ready!')}
              >
                {selectedLocation && (
                  <Marker
                    coordinate={{
                      latitude: selectedLocation.latitude,
                      longitude: selectedLocation.longitude,
                    }}
                    title="Selected Location"
                    description={selectedLocation.address}
                  />
                )}
              </MapView>
            ) : (
              <View style={styles.mapFallback}>
                <Text style={styles.mapFallbackText}>📍</Text>
                <Text style={styles.mapFallbackLabel}>Map Selection</Text>
                <Text style={styles.mapFallbackDescription}>
                  Map view is currently unavailable.
                </Text>
              </View>
            )}
            
            {/* Fallback text if map doesn't load */}
            {__DEV__ && MapView && (
              <View style={styles.mapFallback}>
                <Text style={styles.mapFallbackText}>
                  Tap anywhere on the map to select a location
                </Text>
              </View>
            )}
          </View>
          
          {selectedLocation && (
            <View style={styles.selectedLocationInfo}>
              <Text style={styles.selectedLocationText}>
                📍 {selectedLocation.address}
              </Text>
              <Text style={styles.selectedCoordinatesText}>
                {Number(selectedLocation.latitude).toFixed(6)}, {Number(selectedLocation.longitude).toFixed(6)}
              </Text>
            </View>
          )}
          
          <View style={styles.modalActions}>
            <TouchableOpacity 
              style={styles.cancelModalButton}
              onPress={cancelMapSelection}
            >
              <Text style={styles.cancelModalButtonText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.confirmModalButton, !selectedLocation && styles.confirmModalButtonDisabled]}
              onPress={confirmMapSelection}
              disabled={!selectedLocation}
            >
              <Text style={styles.confirmModalButtonText}>Confirm Location</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  aiHeroCard: {
    marginHorizontal: 20,
    marginTop: 16,
    marginBottom: 4,
    backgroundColor: '#eef2ff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#c7d2fe',
  },
  aiHeroTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#3730a3',
    marginBottom: 6,
  },
  aiHeroSubtitle: {
    fontSize: 13,
    color: '#4b5563',
    marginBottom: 12,
  },
  aiHeroButton: {
    backgroundColor: '#5A47EB',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  aiHeroButtonDisabled: {
    opacity: 0.8,
  },
  aiHeroButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  keyboardAvoidingView: {
    flex: 1,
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
  backIcon: {
    fontSize: 20,
    color: '#333',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  placeholder: {
    width: 36,
  },
  form: {
    paddingHorizontal: 20,
    paddingVertical: 20,
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  input: {
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: '#333',
  },
  readOnlyInput: {
    backgroundColor: '#f9fafb',
    color: '#6b7280',
    borderColor: '#d1d5db',
  },
  multilineInput: {
    minHeight: 100,
    textAlignVertical: 'top',
  },
  textArea: {
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: '#333',
    minHeight: 100,
  },
  inputError: {
    borderColor: '#ef4444',
  },
  errorText: {
    color: '#ef4444',
    fontSize: 14,
    marginTop: 4,
  },
  helperText: {
    color: '#6b7280',
    fontSize: 12,
    marginTop: 4,
    fontStyle: 'italic',
  },
  categoryScroll: {
    marginBottom: 8,
  },
  categoryButton: {
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginRight: 12,
    alignItems: 'center',
    minWidth: 80,
  },
  selectedCategory: {
    borderColor: '#5A47EB',
    backgroundColor: '#f0f4ff',
  },
  categoryIcon: {
    fontSize: 20,
    marginBottom: 4,
  },
  categoryText: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
  },
  selectedCategoryText: {
    color: '#5A47EB',
    fontWeight: '600',
  },
  conditionButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  conditionButton: {
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  selectedCondition: {
    borderColor: '#5A47EB',
    backgroundColor: '#f0f4ff',
  },
  conditionText: {
    fontSize: 14,
    color: '#666',
  },
  selectedConditionText: {
    color: '#5A47EB',
    fontWeight: '600',
  },
  imageContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  imageWrapper: {
    position: 'relative',
  },
  selectedImage: {
    width: 80,
    height: 80,
    borderRadius: 8,
  },
  removeImageButton: {
    position: 'absolute',
    top: -8,
    right: -8,
    backgroundColor: '#ef4444',
    borderRadius: 12,
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  removeImageText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  addImageButton: {
    width: 80,
    height: 80,
    backgroundColor: '#f3f4f6',
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#d1d5db',
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
  },
  aiButton: {
    marginLeft: 12,
    borderStyle: 'solid',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    backgroundColor: '#fff',
  },
  addImageText: {
    fontSize: 24,
    color: '#9ca3af',
    marginBottom: 4,
  },
  addImageLabel: {
    fontSize: 12,
    color: '#9ca3af',
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tagButton: {
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  selectedTag: {
    borderColor: '#5A47EB',
    backgroundColor: '#f0f4ff',
  },
  tagText: {
    fontSize: 14,
    color: '#666',
  },
  selectedTagText: {
    color: '#5A47EB',
    fontWeight: '600',
  },
  submitButton: {
    backgroundColor: '#5A47EB',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 20,
  },
  disabledButton: {
    backgroundColor: '#9ca3af',
  },
  submitButtonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: '600',
  },
  // Location GPS Styles
  locationInfo: {
    marginTop: 8,
    padding: 12,
    backgroundColor: '#f0f9ff',
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#0ea5e9',
  },
  locationInfoText: {
    fontSize: 14,
    color: '#0c4a6e',
    fontWeight: '500',
    marginBottom: 4,
  },
  coordinatesText: {
    fontSize: 12,
    color: '#64748b',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  // Location buttons styles
  locationButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  locationOptionButton: {
    flex: 1,
    backgroundColor: '#f8f9fa',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 60,
  },
  locationOptionButtonDisabled: {
    backgroundColor: '#f3f4f6',
    borderColor: '#d1d5db',
  },
  locationOptionIcon: {
    fontSize: 20,
    marginBottom: 4,
  },
  locationOptionLabel: {
    fontSize: 12,
    color: '#374151',
    fontWeight: '500',
    textAlign: 'center',
  },
  locationOptionLabelDisabled: {
    color: '#9ca3af',
  },
  // Map modal styles
  modalContainer: {
    flex: 1,
    backgroundColor: '#fff',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f3f4f6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeButtonText: {
    fontSize: 20,
    color: '#6b7280',
    fontWeight: '600',
  },
  mapContainer: {
    flex: 1,
    margin: 20,
    borderRadius: 12,
    overflow: 'hidden',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  map: {
    flex: 1,
  },
  mapFallback: {
    position: 'absolute',
    top: 20,
    left: 20,
    right: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  mapFallbackText: {
    fontSize: 14,
    color: '#374151',
    fontWeight: '500',
    textAlign: 'center',
  },
  mapFallbackLabel: {
    fontSize: 18,
    color: '#374151',
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 8,
  },
  mapFallbackDescription: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
    lineHeight: 20,
  },
  selectedLocationInfo: {
    marginHorizontal: 20,
    marginBottom: 16,
    padding: 16,
    backgroundColor: '#f0f9ff',
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#0ea5e9',
  },
  selectedLocationText: {
    fontSize: 16,
    color: '#0c4a6e',
    fontWeight: '500',
    marginBottom: 4,
  },
  selectedCoordinatesText: {
    fontSize: 12,
    color: '#64748b',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  modalActions: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingBottom: 20,
    gap: 12,
  },
  cancelModalButton: {
    flex: 1,
    backgroundColor: '#f3f4f6',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  cancelModalButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6b7280',
  },
  confirmModalButton: {
    flex: 1,
    backgroundColor: '#0ea5e9',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  confirmModalButtonDisabled: {
    backgroundColor: '#d1d5db',
  },
  confirmModalButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  // Mini Map Styles
  miniMapContainer: {
    marginTop: 12,
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  miniMapLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  miniMapWrapper: {
    height: 120,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#f3f4f6',
  },
  miniMap: {
    flex: 1,
  },
  miniMapCoordinates: {
    fontSize: 11,
    color: '#6b7280',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    marginTop: 6,
    textAlign: 'center',
  },
  miniMapFallback: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
  },
  miniMapFallbackIcon: {
    fontSize: 24,
    marginBottom: 8,
  },
  miniMapFallbackText: {
    fontSize: 12,
    color: '#666',
  },
  miniMapFallbackCoords: {
    fontSize: 10,
    color: '#6b7280',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    textAlign: 'center',
  },
  locationManualContainer: {
    marginTop: 8,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#eee',
  },
  addressInput: {
    height: 44,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    textAlignVertical: 'center',
    color: '#333',
    marginBottom: 10,
  },
  useAddressButton: {
    backgroundColor: '#5A47EB',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  useAddressButtonDisabled: {
    backgroundColor: '#ccc',
  },
  useAddressButtonText: {
    color: '#fff',
    fontWeight: '700',
  },
});

export default AddProductScreen;
