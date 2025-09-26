import { Platform, PermissionsAndroid, Alert } from 'react-native';
import Geolocation from 'react-native-geolocation-service';

export interface LocationError {
  code: number;
  message: string;
  type: 'permission' | 'timeout' | 'unavailable' | 'unknown';
}

export interface LocationResult {
  latitude: number;
  longitude: number;
  address?: string;
}

export class LocationManager {
  private static instance: LocationManager;
  private isRequestingLocation = false;

  static getInstance(): LocationManager {
    if (!LocationManager.instance) {
      LocationManager.instance = new LocationManager();
    }
    return LocationManager.instance;
  }

  async requestLocationPermission(): Promise<boolean> {
    if (Platform.OS === 'android') {
      try {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          {
            title: 'Location Permission',
            message: 'RentHub needs access to your location to show nearby products and help you find items in your area.',
            buttonNeutral: 'Ask Me Later',
            buttonNegative: 'Cancel',
            buttonPositive: 'OK',
          }
        );
        return granted === PermissionsAndroid.RESULTS.GRANTED;
      } catch (err) {
        console.warn('Permission request error:', err);
        return false;
      }
    }
    return true; // iOS handles permissions differently
  }

  async getCurrentLocation(): Promise<LocationResult> {
    if (this.isRequestingLocation) {
      throw new Error('Location request already in progress');
    }

    this.isRequestingLocation = true;

    try {
      // Check permissions first
      const hasPermission = await this.requestLocationPermission();
      if (!hasPermission) {
        throw {
          code: 1,
          message: 'Location permission denied',
          type: 'permission' as const
        };
      }

      return new Promise((resolve, reject) => {
        Geolocation.getCurrentPosition(
          async (position) => {
            try {
              this.isRequestingLocation = false;
              const { latitude, longitude } = position.coords;
              
              // Get address from coordinates using reverse geocoding
              const address = await this.getAddressFromCoordinates(latitude, longitude);
              
              resolve({
                latitude,
                longitude,
                address
              });
            } catch (error) {
              console.error('Error getting address:', error);
              // Still resolve with coordinates even if address fails
              resolve({
                latitude: position.coords.latitude,
                longitude: position.coords.longitude,
                address: 'Location detected'
              });
            }
          },
          (error) => {
            this.isRequestingLocation = false;
            const locationError = this.parseLocationError(error);
            reject(locationError);
          },
          {
            enableHighAccuracy: true,
            timeout: 20000, // Increased timeout
            maximumAge: 30000, // Increased cache time
            showLocationDialog: true,
            forceRequestLocation: true,
            // Avoid Google Play Services fused provider on problematic devices
            forceLocationManager: true,
          }
        );
      });
    } catch (error) {
      this.isRequestingLocation = false;
      throw error;
    }
  }

  private parseLocationError(error: any): LocationError {
    let type: 'permission' | 'timeout' | 'unavailable' | 'unknown' = 'unknown';
    let message = 'Unknown location error';

    switch (error.code) {
      case 1:
        type = 'permission';
        message = 'Location permission denied. Please enable location services in your device settings.';
        break;
      case 2:
        type = 'unavailable';
        message = 'Location unavailable. Please check your GPS settings and try again.';
        break;
      case 3:
        type = 'timeout';
        message = 'Location request timed out. Please try again.';
        break;
      default:
        message = error.message || 'Failed to get your location. Please try again.';
    }

    return {
      code: error.code,
      message,
      type
    };
  }

  async getAddressFromCoordinates(latitude: number, longitude: number): Promise<string> {
    try {
      const response = await fetch(
        `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`
      );
      const data = await response.json();
      
      if (data.locality && data.principalSubdivision) {
        return `${data.locality}, ${data.principalSubdivision}`;
      } else if (data.locality) {
        return data.locality;
      } else if (data.principalSubdivision) {
        return data.principalSubdivision;
      } else {
        return 'Location detected';
      }
    } catch (error) {
      console.error('Reverse geocoding error:', error);
      return 'Location detected';
    }
  }

  showLocationErrorAlert(error: LocationError, onRetry?: () => void) {
    const buttons = [
      { text: 'OK', style: 'default' as const }
    ];

    if (onRetry) {
      buttons.unshift({ text: 'Try Again', style: 'default' as const, onPress: onRetry });
    }

    if (error.type === 'permission') {
      buttons.push({ 
        text: 'Settings', 
        style: 'default' as const, 
        onPress: () => {
          // In a real app, you would open device settings
          Alert.alert('Open Settings', 'Please go to Settings > Apps > RentHub > Permissions and enable Location access.');
        }
      });
    }

    Alert.alert(
      'Location Error',
      error.message,
      buttons
    );
  }

  getFallbackLocation(): LocationResult {
    // Return a default location (Mumbai, India)
    return {
      latitude: 19.0760,
      longitude: 72.8777,
      address: 'Mumbai, India'
    };
  }
}

export const locationManager = LocationManager.getInstance();
