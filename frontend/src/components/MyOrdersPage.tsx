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
  Linking,
  Modal,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import LoadingOverlay from './common/LoadingOverlay';
import { useAuth } from '../contexts/AuthContext';
import ApiService from '../services/api';
import PaymentPage from './PaymentPage';
import ChatWindow from './ChatWindow';
import Icon from 'react-native-vector-icons/FontAwesome5';

interface RentalRequest {
  id: string;
  product_id: string;
  product_name: string;
  product_images: string;
  daily_rate: number;
  security_deposit?: number;
  start_date: string;
  end_date: string;
  total_price: number;
  status: 'pending' | 'accepted' | 'declined' | 'paid' | 'rented_out';
  message?: string;
  owner_message?: string;
  pickup_time_slot?: string;
  created_at: string;
  owner_first_name: string;
  owner_last_name: string;
  owner_image?: string;
  is_paid?: boolean;
  rental_status?: string;
  latitude?: number;
  longitude?: number;
  otp_code?: string;
}

interface MyOrdersPageProps {
  onBack: () => void;
}

const MyOrdersPage: React.FC<MyOrdersPageProps> = ({ onBack }) => {
  const { isAuthenticated } = useAuth();
  const [requests, setRequests] = useState<RentalRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedTab, setSelectedTab] = useState('all');
  const [showPaymentPage, setShowPaymentPage] = useState(false);
  const [pendingRentalRequest, setPendingRentalRequest] = useState<RentalRequest | null>(null);
  const [showChatWindow, setShowChatWindow] = useState(false);
  const [chatProductId, setChatProductId] = useState<string | null>(null);
  const [showReturnModal, setShowReturnModal] = useState(false);
  const [returnOtp, setReturnOtp] = useState('');
  const [returnRequestId, setReturnRequestId] = useState<string | null>(null);
  const [verifyingReturn, setVerifyingReturn] = useState(false);

  const openMapsApp = (latitude: number, longitude: number) => {
    const url = `maps:?q=${latitude},${longitude}`;
    const fallbackUrl = `https://www.google.com/maps?q=${latitude},${longitude}`;
    
    Linking.canOpenURL(url)
      .then((supported) => {
        if (supported) {
          return Linking.openURL(url);
        } else {
          return Linking.openURL(fallbackUrl);
        }
      })
      .catch((err) => {
        console.error('Error opening maps:', err);
        // Fallback to Google Maps web
        Linking.openURL(fallbackUrl);
      });
  };

  const openChat = (productId: string) => {
    setChatProductId(productId);
    setShowChatWindow(true);
  };

  const [tabs, setTabs] = useState([
    { key: 'all', label: 'All', count: 0 },
    { key: 'pending', label: 'Pending', count: 0 },
    { key: 'accepted', label: 'Accepted', count: 0 },
    { key: 'paid', label: 'Paid', count: 0 },
    { key: 'rented_out', label: 'Rented', count: 0 },
    { key: 'returned', label: 'Returned', count: 0 },
    { key: 'declined', label: 'Declined', count: 0 },
  ]);

  const getRequestStatus = (r: RentalRequest) => {
    // Priority 1: Check if item is rented out (OTP verified and rental_status is set)
    if (r.rental_status === 'rented_out') return 'rented_out';
    
    // Priority 2: Check if item is returned
    if (r.rental_status === 'returned') return 'returned';
    
    // Priority 3: If payment is completed but not yet rented out, status should be 'paid'
    if (r.is_paid && !r.rental_status) return 'paid';
    
    // Priority 4: If owner accepted and renter hasn't paid yet, we want 'accepted'
    if (r.status === 'accepted' && !r.is_paid) return 'accepted';
    
    // Priority 5: Handle other rental_status values
    if (r.rental_status) return r.rental_status as any;
    
    // Priority 6: Fallback to legacy status
    return r.status;
  };

  useEffect(() => {
    if (isAuthenticated) {
      loadRequests();
    }
  }, [isAuthenticated]);

  // Update tab counts whenever requests change
  useEffect(() => {
    if (requests.length > 0) {
      const counts = {
        all: requests.length,
        pending: requests.filter((r: RentalRequest) => getRequestStatus(r) === 'pending').length,
        accepted: requests.filter((r: RentalRequest) => getRequestStatus(r) === 'accepted').length,
        paid: requests.filter((r: RentalRequest) => getRequestStatus(r) === 'paid').length,
        rented_out: requests.filter((r: RentalRequest) => getRequestStatus(r) === 'rented_out').length,
        returned: requests.filter((r: RentalRequest) => getRequestStatus(r) === 'returned').length,
        declined: requests.filter((r: RentalRequest) => getRequestStatus(r) === 'declined').length,
      };
      
      console.log('Updating tab counts:', counts);
      
      setTabs(prevTabs => 
        prevTabs.map(tab => ({
          ...tab,
          count: counts[tab.key as keyof typeof counts]
        }))
      );
    }
  }, [requests]);

  const loadRequests = async () => {
    try {
      setLoading(true);
      console.log('Loading rental requests...');
      const response = await ApiService.getRentalRequests('sent', 'all');
      console.log('Rental requests response:', response);
      console.log('Sample request with coordinates:', response.data[0]);
      setRequests(response.data);
      
      // Debug logging
      console.log('Tab counts debug:', {
        totalRequests: response.data.length,
        requestStatuses: response.data.map((r: RentalRequest) => ({
          id: r.id,
          product_name: r.product_name,
          status: r.status,
          is_paid: r.is_paid,
          rental_status: r.rental_status,
          calculatedStatus: getRequestStatus(r)
        }))
      });
    } catch (error: any) {
      console.error('Error loading requests:', error);
      const errorMessage = error.message || 'Failed to load rental requests';
      Alert.alert('Error', errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadRequests();
    setRefreshing(false);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return '#FFA500';
      case 'accepted': return '#4CAF50';
      case 'declined': return '#F44336';
      case 'paid': return '#2196F3';
      case 'rented_out': return '#9C27B0';
      case 'returned': return '#4CAF50';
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
      case 'returned': return 'Returned';
      default: return status;
    }
  };

  const handlePayment = (request: RentalRequest) => {
    setPendingRentalRequest(request);
    setShowPaymentPage(true);
  };

  const handlePaymentComplete = () => {
    setShowPaymentPage(false);
    setPendingRentalRequest(null);
    loadRequests(); // Refresh the list
  };

  const handleInitiateReturn = async (request: RentalRequest) => {
    try {
      await ApiService.initiateReturn(request.id);
      setReturnRequestId(request.id);
      setReturnOtp('');
      setShowReturnModal(true);
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Failed to initiate return');
    }
  };

  const handleVerifyReturn = async () => {
    if (!returnRequestId || returnOtp.length !== 6) {
      Alert.alert('Error', 'Enter a valid 6-digit OTP');
      return;
    }
    try {
      setVerifyingReturn(true);
      await ApiService.verifyReturn(returnRequestId, returnOtp);
      setShowReturnModal(false);
      setReturnOtp('');
      setReturnRequestId(null);
      await loadRequests();
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Failed to verify return');
    } finally {
      setVerifyingReturn(false);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const getTimeAgo = (dateString: string) => {
    const now = new Date();
    const date = new Date(dateString);
    const diffInMs = now.getTime() - date.getTime();
    
    const diffInMinutes = Math.floor(diffInMs / (1000 * 60));
    const diffInHours = Math.floor(diffInMs / (1000 * 60 * 60));
    const diffInDays = Math.floor(diffInMs / (1000 * 60 * 60 * 24));
    const diffInWeeks = Math.floor(diffInDays / 7);
    const diffInMonths = Math.floor(diffInDays / 30);
    
    if (diffInMinutes < 1) return 'Just now';
    if (diffInMinutes < 60) return `${diffInMinutes} minute${diffInMinutes > 1 ? 's' : ''} ago`;
    if (diffInHours < 24) return `${diffInHours} hour${diffInHours > 1 ? 's' : ''} ago`;
    if (diffInDays < 7) return `${diffInDays} day${diffInDays > 1 ? 's' : ''} ago`;
    if (diffInWeeks < 4) return `${diffInWeeks} week${diffInWeeks > 1 ? 's' : ''} ago`;
    if (diffInMonths < 12) return `${diffInMonths} month${diffInMonths > 1 ? 's' : ''} ago`;
    
    const diffInYears = Math.floor(diffInDays / 365);
    return `${diffInYears} year${diffInYears > 1 ? 's' : ''} ago`;
  };

  const filteredRequests = selectedTab === 'all' 
    ? requests 
    : requests.filter(request => getRequestStatus(request) === selectedTab);

  const renderRequest = (request: RentalRequest) => {
    const statusVal = getRequestStatus(request);
    const productImages = request.product_images 
      ? (typeof request.product_images === 'string' ? JSON.parse(request.product_images) : request.product_images)
      : ['https://images.unsplash.com/photo-1606983340126-99ab4feaa64a?w=400&h=300&fit=crop'];
    
    const startDate = formatDate(request.start_date);
    const endDate = formatDate(request.end_date);
    const days = Math.ceil((new Date(request.end_date).getTime() - new Date(request.start_date).getTime()) / (1000 * 60 * 60 * 24)) + 1;

    return (
      <View key={request.id} style={styles.requestCard}>
        <View style={styles.requestHeader}>
          <Image 
            source={{ uri: productImages[0] }} 
            style={styles.productImage}
          />
          <View style={styles.requestInfo}>
            <Text style={styles.productName}>{request.product_name}</Text>
            <Text style={styles.priceText}>₹{((days * Number(request.daily_rate)) + (Number(request.security_deposit) || 0)).toLocaleString()} for {days} day{days > 1 ? 's' : ''}</Text>
            {request.security_deposit && request.security_deposit > 0 && (
              <Text style={styles.breakdownText}>
                Rent: ₹{(days * Number(request.daily_rate)).toLocaleString()} + Deposit: ₹{Number(request.security_deposit).toLocaleString()}
              </Text>
            )}
            <Text style={styles.dateText}>{startDate} - {endDate}</Text>
            <Text style={styles.timeText}>Requested {getTimeAgo(request.created_at)}</Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: getStatusColor(statusVal) }]}>
            <Text style={styles.statusText}>{getStatusText(statusVal)}</Text>
          </View>
        </View>
        
        
        {statusVal === 'accepted' && request.pickup_time_slot && (
          <View style={styles.pickupTimeContainer}>
            <View style={styles.pickupTimeContent}>
              <View style={styles.pickupTimeInfo}>
                <Text style={styles.pickupTimeLabel}>Pickup Time:</Text>
                <Text style={styles.pickupTimeText}>
                  {request.pickup_time_slot === 'morning' ? 'Morning (9 AM - 12 PM)' :
                   request.pickup_time_slot === 'afternoon' ? 'Afternoon (12 PM - 5 PM)' :
                   request.pickup_time_slot === 'evening' ? 'Evening (5 PM - 8 PM)' :
                   request.pickup_time_slot}
                </Text>
              </View>
              {request.latitude && request.longitude && (
                <TouchableOpacity 
                  style={styles.locationButton}
                  onPress={() => openMapsApp(request.latitude!, request.longitude!)}
                >
                  <Icon name="map-marker-alt" size={14} color="#333" />
                  <Text style={styles.locationText}>View Location</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}
        
        {/* Chat button for pending requests */}
        {statusVal === 'pending' && (
          <View style={styles.chatButtonContainer}>
            
          </View>
        )}

        {/* Chat button for declined requests */}
        {statusVal === 'declined' && (
          <View style={styles.chatButtonContainer}>
            <TouchableOpacity 
              style={styles.chatButton}
              onPress={() => openChat(request.product_id)}
            >
              <Icon name="comments" size={18} color="#4A90E2" />
            </TouchableOpacity>
            <Text style={styles.chatLabel}>Chat with Owner</Text>
          </View>
        )}
        
        {statusVal === 'accepted' && !request.is_paid && (
          <View style={styles.actionButtons}>
            <TouchableOpacity 
              style={styles.payButton}
              onPress={() => handlePayment(request)}
            >
              <Text style={styles.payButtonText}>Pay Now</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={styles.chatButton}
              onPress={() => openChat(request.product_id)}
            >
              <Icon name="comments" size={18} color="#4A90E2" />
            </TouchableOpacity>
          </View>
        )}

        {request.is_paid && statusVal !== 'rented_out' && statusVal !== 'returned' && (
          <View style={styles.paymentCompleteContainer}>
            <Text style={styles.paymentCompleteText}>✅ Payment Complete</Text>
            <Text style={styles.otpText}>OTP: {request.otp_code || '123456'}</Text>
            <Text style={styles.otpInstruction}>Share this OTP with the lender when collecting the item</Text>
          </View>
        )}

        {/* Chat button for paid requests */}
        {request.is_paid && statusVal !== 'rented_out' && (
          <View style={styles.chatButtonContainer}>
            <TouchableOpacity 
              style={styles.chatButton}
              onPress={() => openChat(request.product_id)}
            >
              <Icon name="comments" size={18} color="#4A90E2" />
            </TouchableOpacity>
            <Text style={styles.chatLabel}>Chat with Owner</Text>
          </View>
        )}

        {/* Actions for rented out items */}
        {statusVal === 'rented_out' && (
          <View style={styles.actionButtons}>
            <TouchableOpacity 
              style={styles.returnButton}
              onPress={() => handleInitiateReturn(request)}
            >
              <Text style={styles.returnButtonText}>Return</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={styles.chatButton}
              onPress={() => openChat(request.product_id)}
            >
              <Icon name="comments" size={18} color="#4A90E2" />
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  };

  if (!isAuthenticated) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centerContainer}>
          <Text style={styles.loginMessage}>Please log in to view your orders</Text>
        </View>
      </SafeAreaView>
    );
  }

  // Fullscreen loader when bootstrapping list
  if (loading && requests.length === 0) {
    return (
      <SafeAreaView style={styles.container}>
        <LoadingOverlay visible={true} />
      </SafeAreaView>
    );
  }

  if (showPaymentPage && pendingRentalRequest) {
    return (
      <PaymentPage
        rentalRequest={{
          id: pendingRentalRequest.id,
          product_name: pendingRentalRequest.product_name,
          start_date: pendingRentalRequest.start_date,
          end_date: pendingRentalRequest.end_date,
          total_price: pendingRentalRequest.total_price,
          daily_rate: pendingRentalRequest.daily_rate,
          security_deposit: pendingRentalRequest.security_deposit,
          owner_name: `${pendingRentalRequest.owner_first_name} ${pendingRentalRequest.owner_last_name}`,
          status: pendingRentalRequest.status,
          is_paid: pendingRentalRequest.is_paid,
        }}
        onBack={() => setShowPaymentPage(false)}
        onPaymentComplete={handlePaymentComplete}
      />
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
        {/* Tabs */}
      <View style={styles.tabsContainer}>
        {tabs.map((tab) => (
          <TouchableOpacity
            key={tab.key}
              style={[styles.tabButton, selectedTab === tab.key && styles.activeTab]}
            onPress={() => setSelectedTab(tab.key)}
          >
              <Text style={[styles.tabText, selectedTab === tab.key && styles.activeTabText]}>
                {tab.label} ({tab.count})
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Requests List */}
        {loading ? (
          <View style={styles.centerContainer}>
            <Text style={styles.loadingText}>Loading...</Text>
          </View>
        ) : filteredRequests.length === 0 ? (
          <View style={styles.centerContainer}>
            <Text style={styles.emptyMessage}>No requests found</Text>
          </View>
        ) : (
          <View style={styles.requestsList}>
            {filteredRequests.map(renderRequest)}
          </View>
        )}

        {/* Chat Window */}
      {showChatWindow && chatProductId && (
        <ChatWindow
          productId={chatProductId}
            onBack={() => setShowChatWindow(false)}
        />
      )}
      </ScrollView>

      {/* Return OTP Modal */}
      <Modal
        visible={showReturnModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowReturnModal(false)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', alignItems: 'center' }}>
          <View style={{ backgroundColor: '#fff', marginHorizontal: 24, borderRadius: 12, padding: 16, width: '85%' }}>
            <Text style={{ fontWeight: '700', fontSize: 16, marginBottom: 8 }}>Return Item</Text>
            <Text style={{ color: '#555', marginBottom: 12 }}>Enter the 6-digit OTP provided by the owner to complete the return.</Text>
            <TextInput
              style={{ borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, letterSpacing: 2, textAlign: 'center', fontWeight: '700' }}
              keyboardType="number-pad"
              maxLength={6}
              value={returnOtp}
              onChangeText={setReturnOtp}
              placeholder="XXXXXX"
            />
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 12 }}>
              <TouchableOpacity style={{ paddingVertical: 10, paddingHorizontal: 14, marginRight: 8 }} onPress={() => setShowReturnModal(false)}>
                <Text style={{ color: '#374151', fontWeight: '600' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{ backgroundColor: '#5A47EB', borderRadius: 8, paddingVertical: 10, paddingHorizontal: 14, opacity: verifyingReturn ? 0.7 : 1 }}
                onPress={handleVerifyReturn}
                disabled={verifyingReturn}
              >
                <Text style={{ color: '#fff', fontWeight: '700' }}>{verifyingReturn ? 'Verifying...' : 'Verify'}</Text>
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
    justifyContent: 'space-between',
  },
  backButton: {
    padding: 6,
  },
  backButtonText: {
    fontSize: 18,
    color: '#007AFF',
    fontWeight: '600',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  refreshButton: {
    padding: 6,
  },
  refreshButtonText: {
    fontSize: 16,
    color: '#007AFF',
    fontWeight: '600',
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
  tabsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 4,
    backgroundColor: '#fff',
    borderBottomColor: '#eee',
    borderBottomWidth: 1,
  },
  tabButton: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: '#f2f2f2',
    borderRadius: 16,
    marginRight: 8,
  },
  activeTab: {
    backgroundColor: '#e5e7ff',
  },
  tabText: {
    color: '#666',
    fontWeight: '600',
  },
  activeTabText: {
    color: '#5A47EB',
  },
  requestsList: {
    padding: 12,
  },
  requestCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#eee',
  },
  requestHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  productImage: {
    width: 64,
    height: 64,
    borderRadius: 8,
    marginRight: 12,
  },
  requestInfo: {
    flex: 1,
  },
  productName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#333',
  },
  priceText: {
    fontSize: 13,
    color: '#444',
  },
  breakdownText: {
    fontSize: 12,
    color: '#666',
    fontStyle: 'italic',
    marginTop: 2,
  },
  dateText: {
    fontSize: 12,
    color: '#666',
  },
  timeText: {
    fontSize: 12,
    color: '#888',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 12,
  },
  pickupTimeContainer: {
    marginTop: 8,
    padding: 10,
    backgroundColor: '#f9fafb',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#f1f5f9',
  },
  pickupTimeContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pickupTimeInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  pickupTimeLabel: {
    color: '#374151',
    fontWeight: '700',
    marginRight: 6,
  },
  pickupTimeText: {
    color: '#111827',
    fontWeight: '600',
  },
  locationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eef2ff',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  locationText: {
    marginLeft: 6,
    color: '#333',
    fontWeight: '600',
  },
  chatButtonContainer: {
    alignItems: 'center',
    marginTop: 10,
  },
  chatButton: {
    backgroundColor: '#eef2ff',
    borderRadius: 20,
    padding: 10,
  },
  chatLabel: {
    color: '#4A90E2',
    marginTop: 6,
    fontWeight: '600',
  },
  actionButtons: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  payButton: {
    backgroundColor: '#10B981',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  payButtonText: {
    color: '#fff',
    fontWeight: '700',
  },
  returnButton: {
    backgroundColor: '#5A47EB',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    width: 290,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  returnButtonText: {
    color: '#fff',
    fontWeight: '700',
  },
  paymentCompleteContainer: {
    backgroundColor: '#f9fafb',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    marginTop: 10,
  },
  paymentCompleteText: {
    color: '#059669',
    fontWeight: '700',
  },
  otpText: {
    marginTop: 6,
    color: '#374151',
    fontWeight: '600',
  },
  otpInstruction: {
    color: '#6b7280',
  },
  emptyMessage: {
    color: '#666',
  },
});

export default MyOrdersPage;
