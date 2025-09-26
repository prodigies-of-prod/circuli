import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
} from 'react-native';
import { LocationError } from '../utils/locationUtils';

interface LocationErrorBannerProps {
  error: LocationError | null;
  onRetry?: () => void;
  onDismiss?: () => void;
  visible: boolean;
}

const LocationErrorBanner: React.FC<LocationErrorBannerProps> = ({
  error,
  onRetry,
  onDismiss,
  visible
}) => {
  if (!visible || !error) {
    return null;
  }

  const getErrorIcon = () => {
    switch (error.type) {
      case 'permission':
        return '🔒';
      case 'timeout':
        return '⏱️';
      case 'unavailable':
        return '📍';
      default:
        return '⚠️';
    }
  };

  const getErrorColor = () => {
    switch (error.type) {
      case 'permission':
        return '#f59e0b'; // amber
      case 'timeout':
        return '#ef4444'; // red
      case 'unavailable':
        return '#6b7280'; // gray
      default:
        return '#ef4444'; // red
    }
  };

  return (
    <Animated.View style={[styles.container, { backgroundColor: getErrorColor() }]}>
      <View style={styles.content}>
        <View style={styles.leftSection}>
          <Text style={styles.icon}>{getErrorIcon()}</Text>
          <View style={styles.textContainer}>
            <Text style={styles.title}>Location Error</Text>
            <Text style={styles.message} numberOfLines={2}>
              {error.message}
            </Text>
          </View>
        </View>
        
        <View style={styles.rightSection}>
          {onRetry && (
            <TouchableOpacity style={styles.retryButton} onPress={onRetry}>
              <Text style={styles.retryText}>Retry</Text>
            </TouchableOpacity>
          )}
          {onDismiss && (
            <TouchableOpacity style={styles.dismissButton} onPress={onDismiss}>
              <Text style={styles.dismissText}>✕</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 1000,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 8,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    paddingTop: 44, // Account for status bar
  },
  leftSection: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  icon: {
    fontSize: 20,
    marginRight: 12,
  },
  textContainer: {
    flex: 1,
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
    color: 'white',
    marginBottom: 2,
  },
  message: {
    fontSize: 12,
    color: 'white',
    opacity: 0.9,
    lineHeight: 16,
  },
  rightSection: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  retryButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    marginRight: 8,
  },
  retryText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '600',
  },
  dismissButton: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  dismissText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
});

export default LocationErrorBanner;
