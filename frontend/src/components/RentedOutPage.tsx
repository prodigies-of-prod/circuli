import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
  RefreshControl,
  Dimensions,
  Modal,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../contexts/AuthContext';
import ApiService from '../services/api';
import Icon from 'react-native-vector-icons/FontAwesome5';

const { width } = Dimensions.get('window');

interface RentedOutItem {
  id: string;
  product_name: string;
  product_image: string;
  start_date: string;
  end_date: string;
  status: string;
  renter_name: string;
  total_price: number;
  otp_code?: string;
  return_otp_code?: string;
  created_at: string;
}

interface RentedOutPageProps {
  onBack: () => void;
}

const RentedOutPage: React.FC<RentedOutPageProps> = ({ onBack }) => {
  const { isAuthenticated } = useAuth();
  const [rentedOutItems, setRentedOutItems] = useState<RentedOutItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showDisputeModal, setShowDisputeModal] = useState(false);
  const [disputeReason, setDisputeReason] = useState('');
  const [disputeDescription, setDisputeDescription] = useState('');
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
  const [submittingDispute, setSubmittingDispute] = useState(false);

  useEffect(() => {
    if (isAuthenticated) {
      loadRentedOutItems();
    }
  }, [isAuthenticated]);

  const loadRentedOutItems = async () => {
    try {
      setLoading(true);
      const response = await ApiService.getRentedOutItems();
      setRentedOutItems(response.data || []);
    } catch (error) {
      console.error('Error loading rented out items:', error);
      Alert.alert('Error', 'Failed to load rented out items');
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadRentedOutItems();
    setRefreshing(false);
  };

  const openDispute = (requestId: string) => {
    setSelectedRequestId(requestId);
    setDisputeReason('');
    setDisputeDescription('');
    setShowDisputeModal(true);
  };

  const submitDispute = async () => {
    if (!selectedRequestId || !disputeReason.trim()) {
      Alert.alert('Error', 'Please enter a reason');
      return;
    }
    try {
      setSubmittingDispute(true);
      await ApiService.createDispute(selectedRequestId, { reason: disputeReason.trim(), description: disputeDescription.trim() });
      setShowDisputeModal(false);
      await loadRentedOutItems();
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Failed to create dispute');
    } finally {
      setSubmittingDispute(false);
    }
  };

  const handleItemPress = (item: RentedOutItem) => {
    // Navigate to item details or show more info
    Alert.alert(
      'Rented Out Item',
      `Product: ${item.product_name}\nRenter: ${item.renter_name}\nPeriod: ${item.start_date} to ${item.end_date}\nStatus: ${item.status}`,
      [{ text: 'OK' }]
    );
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return '#FFA500';
      case 'accepted': return '#4CAF50';
      case 'declined': return '#F44336';
      case 'paid': return '#2196F3';
      case 'rented_out': return '#9C27B0';
      default: return '#666';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'pending': return 'Pending';
      case 'accepted': return 'Accepted';
      case 'declined': return 'Declined';
      case 'paid': return 'Paid';
      case 'rented_out': return 'Rented Out';
      default: return status;
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const renderRentedOutItem = (item: RentedOutItem) => (
    <TouchableOpacity
      key={item.id}
      style={styles.itemCard}
    >
      <Image
        source={{ uri: item.product_image || 'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?w=400&h=300&fit=crop' }}
        style={styles.itemImage}
      />
      <View style={styles.itemInfo}>
        <Text style={styles.itemName}>{item.product_name}</Text>
        <Text style={styles.renterName}>Rented to: {item.renter_name}</Text>
        <View style={styles.dateContainer}>
          <Text style={styles.dateText}>
            {formatDate(item.start_date)} - {formatDate(item.end_date)}
          </Text>
        </View>
        <View style={styles.statusContainer}>
          <View style={[styles.statusBadge, { backgroundColor: getStatusColor(item.status) }]}>
            <Text style={styles.statusText}>{getStatusText(item.status)}</Text>
          </View>
          <Text style={styles.priceText}>₹{item.total_price}</Text>
        </View>
        {/* Pickup OTP (initial) */}
        {item.otp_code && (
          <View style={styles.otpContainer}>
            <Text style={styles.otpLabel}>OTP:</Text>
            <Text style={styles.otpCode}>{item.otp_code}</Text>
          </View>
        )}
        {/* Return OTP (generated after rentee initiates return) */}
        {item.return_otp_code && (
          <View style={styles.otpContainer}>
            <Text style={styles.otpLabel}>Return OTP:</Text>
            <Text style={styles.otpCode}>{item.return_otp_code}</Text>
          </View>
        )}
        {item.status === 'rented_out' && (
          <View style={{ marginTop: 10, flexDirection: 'row', justifyContent: 'space-between' }}>
            <TouchableOpacity style={{ backgroundColor: '#fef3c7', paddingVertical: 10, paddingHorizontal: 12, borderRadius: 8 }} onPress={() => openDispute(item.id)}>
              <Text style={{ color: '#a16207', fontWeight: '700' }}>Raise Dispute</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );

  if (!isAuthenticated) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centerContainer}>
          <Text style={styles.loginMessage}>Please log in to view your rented out items</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView
        style={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {loading ? (
          <View style={styles.centerContainer}>
            <Text style={styles.loadingText}>Loading...</Text>
          </View>
        ) : rentedOutItems.length === 0 ? (
          <View style={styles.centerContainer}>
            <Text style={styles.emptyMessage}>No items rented out yet</Text>
            <Text style={styles.emptySubtext}>
              Items you rent out to others will appear here
            </Text>
          </View>
        ) : (
          <View style={styles.itemsContainer}>
            {rentedOutItems.map(renderRentedOutItem)}
          </View>
        )}
      </ScrollView>

      {/* Dispute Modal */}
      <Modal visible={showDisputeModal} transparent animationType="fade" onRequestClose={() => setShowDisputeModal(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', alignItems: 'center' }}>
          <View style={{ backgroundColor: '#fff', marginHorizontal: 24, borderRadius: 12, padding: 16, width: '85%' }}>
            <Text style={{ fontWeight: '700', fontSize: 16, marginBottom: 8 }}>Raise Dispute</Text>
            <TextInput
              style={{ borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 8 }}
              placeholder="Reason (required)"
              value={disputeReason}
              onChangeText={setDisputeReason}
            />
            <TextInput
              style={{ borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, height: 90, textAlignVertical: 'top' }}
              placeholder="Description (optional)"
              value={disputeDescription}
              onChangeText={setDisputeDescription}
              multiline
            />
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 12 }}>
              <TouchableOpacity style={{ paddingVertical: 10, paddingHorizontal: 14, marginRight: 8 }} onPress={() => setShowDisputeModal(false)}>
                <Text style={{ color: '#374151', fontWeight: '600' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{ backgroundColor: '#ef4444', borderRadius: 8, paddingVertical: 10, paddingHorizontal: 14, opacity: submittingDispute ? 0.7 : 1 }}
                onPress={submitDispute}
                disabled={submittingDispute}
              >
                <Text style={{ color: '#fff', fontWeight: '700' }}>{submittingDispute ? 'Submitting...' : 'Submit'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  backButton: {
    marginRight: 16,
  },
  backButtonText: {
    fontSize: 16,
    color: '#007AFF',
    fontWeight: '500',
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  content: {
    flex: 1,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  loadingText: {
    fontSize: 16,
    color: '#666',
  },
  loginMessage: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
  },
  emptyMessage: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    textAlign: 'center',
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
  itemsContainer: {
    padding: 16,
  },
  itemCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    overflow: 'hidden',
  },
  itemImage: {
    width: '100%',
    height: 200,
    resizeMode: 'cover',
  },
  itemInfo: {
    padding: 16,
  },
  itemName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  renterName: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  dateContainer: {
    marginBottom: 12,
  },
  dateText: {
    fontSize: 14,
    color: '#333',
    fontWeight: '500',
  },
  statusContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  statusText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  priceText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#4CAF50',
  },
  otpContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0f0f0',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    marginTop: 8,
  },
  otpLabel: {
    fontSize: 12,
    color: '#666',
    marginRight: 8,
  },
  otpCode: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    letterSpacing: 2,
  },
});

export default RentedOutPage;

