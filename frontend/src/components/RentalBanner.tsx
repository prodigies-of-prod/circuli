import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
} from 'react-native';

interface ActiveRental {
  id: string;
  product_name: string;
  product_image: string;
  start_date: string;
  end_date: string;
  status: 'rented_out' | 'active' | 'returned' | 'paid';
  owner_name: string;
  otp_code?: string;
}

interface RentalBannerProps {
  activeRental: ActiveRental;
  onPress: () => void;
}

const RentalBanner: React.FC<RentalBannerProps> = ({ activeRental, onPress }) => {
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    });
  };

  const getStatusInfo = () => {
    switch (activeRental.status) {
      case 'paid':
        return {
          icon: '🏠',
          title: 'Item Ready for Pickup',
          subtitle: `Your ${activeRental.product_name} is ready for collection`,
          color: '#4CAF50',
          bgColor: '#E8F5E8',
        };
      case 'rented_out':
      case 'active':
        return {
          icon: '📦',
          title: 'Currently Renting',
          subtitle: `You're renting ${activeRental.product_name}`,
          color: '#2196F3',
          bgColor: '#E3F2FD',
        };
      case 'returned':
        return {
          icon: '✅',
          title: 'Rental Completed',
          subtitle: `Thank you for renting ${activeRental.product_name}`,
          color: '#9C27B0',
          bgColor: '#F3E5F5',
        };
      default:
        return {
          icon: '📦',
          title: 'Active Rental',
          subtitle: `You're renting ${activeRental.product_name}`,
          color: '#2196F3',
          bgColor: '#E3F2FD',
        };
    }
  };

  const statusInfo = getStatusInfo();

  return (
    <TouchableOpacity style={[styles.banner, { backgroundColor: statusInfo.bgColor }]} onPress={onPress}>
      <View style={styles.bannerContent}>
        <View style={styles.leftSection}>
          <View style={styles.iconContainer}>
            <Text style={styles.statusIcon}>{statusInfo.icon}</Text>
          </View>
          <View style={styles.textContainer}>
            <Text style={[styles.title, { color: statusInfo.color }]}>
              {statusInfo.title}
            </Text>
            <Text style={styles.subtitle}>
              {statusInfo.subtitle}
            </Text>
            <View style={styles.detailsRow}>
              <Text style={styles.detailText}>
                📅 {formatDate(activeRental.start_date)} - {formatDate(activeRental.end_date)}
              </Text>
              <Text style={styles.detailText}>
                👤 {activeRental.owner_name}
              </Text>
            </View>
            {activeRental.otp_code && activeRental.status === 'paid' && (
              <View style={styles.otpContainer}>
                <Text style={styles.otpLabel}>Your OTP:</Text>
                <Text style={styles.otpCode}>{activeRental.otp_code}</Text>
              </View>
            )}
          </View>
        </View>
        
        <View style={styles.rightSection}>
          {activeRental.product_image && (
            <Image 
              source={{ uri: activeRental.product_image }} 
              style={styles.productImage}
              resizeMode="cover"
            />
          )}
          <View style={styles.arrowContainer}>
            <Text style={styles.arrow}>›</Text>
          </View>
        </View>
      </View>
      
      {/* Progress indicator */}
      <View style={styles.progressContainer}>
        <View style={styles.progressBar}>
          <View 
            style={[
              styles.progressFill, 
              { 
                width: activeRental.status === 'returned' ? '100%' : activeRental.status === 'paid' ? '40%' : '60%',
                backgroundColor: statusInfo.color 
              }
            ]} 
          />
        </View>
        <Text style={styles.progressText}>
          {activeRental.status === 'returned' ? 'Completed' : 'In Progress'}
        </Text>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  banner: {
    marginHorizontal: 16,
    marginVertical: 8,
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  bannerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  leftSection: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  statusIcon: {
    fontSize: 24,
  },
  textContainer: {
    flex: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 2,
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 6,
  },
  detailsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  detailText: {
    fontSize: 12,
    color: '#888',
  },
  otpContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.6)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  otpLabel: {
    fontSize: 12,
    color: '#666',
    marginRight: 4,
  },
  otpCode: {
    fontSize: 14,
    fontWeight: '700',
    color: '#333',
    letterSpacing: 1,
  },
  rightSection: {
    alignItems: 'center',
    gap: 8,
  },
  productImage: {
    width: 60,
    height: 60,
    borderRadius: 12,
  },
  arrowContainer: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrow: {
    fontSize: 16,
    color: '#666',
    fontWeight: '600',
  },
  progressContainer: {
    marginTop: 12,
    alignItems: 'center',
  },
  progressBar: {
    width: '100%',
    height: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.5)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
  progressText: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
});

export default RentalBanner;
