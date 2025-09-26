import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Modal,
  Animated,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import ApiService from '../services/api';

interface PaymentPageProps {
  onBack: () => void;
  onPaymentComplete?: () => void;
  rentalRequest: {
    id: string;
    product_name: string;
    start_date: string;
    end_date: string;
    total_price: number;
    daily_rate: number;
    security_deposit?: number;
    owner_name: string;
    status?: string;
    is_paid?: boolean;
  };
}

const PaymentPage: React.FC<PaymentPageProps> = ({ onBack, onPaymentComplete, rentalRequest }) => {
  const [selectedMethod, setSelectedMethod] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [showOTPModal, setShowOTPModal] = useState(false);
  const [otpCode, setOtpCode] = useState<string>('');
  const [fadeAnim] = useState(new Animated.Value(0));

  const paymentMethods = [
    { id: 'card', name: 'Credit/Debit Card', icon: '💳' },
    { id: 'upi', name: 'UPI', icon: '📱' },
    { id: 'wallet', name: 'Digital Wallet', icon: '💰' },
    { id: 'netbanking', name: 'Net Banking', icon: '🏦' },
  ];

  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 500,
      useNativeDriver: true,
    }).start();
  }, []);

  const canPay = (rentalRequest.status === 'accepted') && !rentalRequest.is_paid;

  const handlePayment = async () => {
    if (!selectedMethod) {
      Alert.alert('Error', 'Please select a payment method');
      return;
    }

    if (!canPay) {
      Alert.alert('Not Available', 'Payment is only available after the owner accepts your request.');
      return;
    }

    setIsProcessing(true);
      
      try {
        const response = await ApiService.processPayment(rentalRequest.id, {
          payment_method: selectedMethod,
          amount: calculateTotalAmount(),
        });

        if (response.success) {
          setOtpCode(response.data.otp_code);
          setShowOTPModal(true);
          onPaymentComplete?.();
        } else {
          Alert.alert('Payment Failed', response.message || 'Payment could not be processed');
        }
      } catch (apiError: any) {
      if (apiError.message?.includes('Route not found') || apiError.message?.includes('404')) {
          const mockOtpCode = Math.floor(100000 + Math.random() * 900000).toString();
          setOtpCode(mockOtpCode);
          setShowOTPModal(true);
          onPaymentComplete?.();
        } else {
        Alert.alert('Payment Failed', apiError.message || 'Something went wrong. Please try again.');
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleOTPClose = () => {
    setShowOTPModal(false);
    onPaymentComplete?.();
    onBack();
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const calculateDays = () => {
    const start = new Date(rentalRequest.start_date);
    const end = new Date(rentalRequest.end_date);
    const diffTime = Math.abs(end.getTime() - start.getTime());
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  };

  const calculateRentAmount = () => {
    const days = calculateDays();
    const dailyRate = Number(rentalRequest.daily_rate) || 0;
    return days * dailyRate;
  };

  const calculateSecurityDeposit = () => {
    return Number(rentalRequest.security_deposit) || 0;
  };

  const calculateTotalAmount = () => {
    const rentAmount = calculateRentAmount();
    const securityDeposit = calculateSecurityDeposit();
    const total = rentAmount + securityDeposit;
    return total;
  };

  return (
    <Modal
      visible={true}
      animationType="slide"
      presentationStyle="overFullScreen"
      transparent={true}
      onRequestClose={onBack}
    >
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <Animated.View style={[styles.sheet, { opacity: fadeAnim }]}>
          {/* Header */}
          <View style={styles.headerRow}>
            <Text style={styles.headerTitle}>Payment</Text>
            <TouchableOpacity style={styles.backButton} onPress={onBack} accessibilityLabel="Close payment">
              <Text style={styles.backButtonText}>✕</Text>
            </TouchableOpacity>
          </View>
          <ScrollView 
            contentContainerStyle={styles.scrollContent} 
            showsVerticalScrollIndicator={false}
            bounces={false}
          >
        {/* Payment Methods */}
        <View style={styles.paymentSection}>
          <Text style={styles.sectionTitle}>Select Payment Method</Text>
          {paymentMethods.map((method) => (
            <TouchableOpacity
              key={method.id}
              style={[
                styles.paymentMethod,
                selectedMethod === method.id && styles.selectedMethod,
              ]}
              onPress={() => setSelectedMethod(method.id)}
            >
              <Text style={styles.methodIcon}>{method.icon}</Text>
              <Text style={[
                styles.methodName,
                selectedMethod === method.id && styles.selectedMethodText,
              ]}>
                {method.name}
              </Text>
              {selectedMethod === method.id && (
                <Text style={styles.checkmark}>✓</Text>
              )}
            </TouchableOpacity>
          ))}
        </View>

        {/* Payment Breakdown */}
        <View style={styles.paymentBreakdownSection}>
          <Text style={styles.sectionTitle}>Payment Breakdown</Text>
          <View style={styles.breakdownContainer}>
            <View style={styles.breakdownItem}>
              <Text style={styles.breakdownLabel}>Rental Fee ({calculateDays()} day{calculateDays() > 1 ? 's' : ''})</Text>
              <Text style={styles.breakdownValue}>₹{calculateRentAmount().toLocaleString()}</Text>
            </View>
            {rentalRequest.security_deposit && rentalRequest.security_deposit > 0 && (
              <View style={styles.breakdownItem}>
                <Text style={styles.breakdownLabel}>Security Deposit</Text>
                <Text style={styles.breakdownValue}>₹{calculateSecurityDeposit().toLocaleString()}</Text>
              </View>
            )}
            <View style={styles.breakdownDivider} />
            <View style={styles.breakdownItem}>
              <Text style={styles.totalLabel}>Total Amount</Text>
              <Text style={styles.totalValue}>₹{calculateTotalAmount().toLocaleString()}</Text>
            </View>
          </View>
          
          {rentalRequest.security_deposit && rentalRequest.security_deposit > 0 && (
            <View style={styles.depositNotice}>
              <Text style={styles.depositIcon}>🔒</Text>
              <Text style={styles.depositText}>
                Security deposit will be refunded after successful return of the item
              </Text>
            </View>
          )}
        </View>

          {/* Security Notice */}
          <View style={styles.securityNotice}>
            <Text style={styles.securityIcon}>🔒</Text>
            <Text style={styles.securityText}>
              Your payment is secure and encrypted. This is a mock payment system for demonstration.
            </Text>
          </View>
          {/* Payment Status Notice */}
          {!canPay && (
            <View style={styles.notAvailableNotice}>
              <Text style={styles.notAvailableIcon}>⏳</Text>
              <Text style={styles.notAvailableText}>
                Payment will be available once the owner accepts your rental request.
              </Text>
            </View>
          )}
        </ScrollView>

        {/* Sticky Pay Footer */}
        {canPay && (
          <View style={styles.payFooter}> 
            <TouchableOpacity
              style={[styles.payButton, !selectedMethod && styles.payButtonDisabled]}
              onPress={handlePayment}
              disabled={!selectedMethod || isProcessing}
              activeOpacity={0.8}
            >
              {isProcessing ? (
                <ActivityIndicator color="white" size="small" />
              ) : (
                <Text style={styles.payButtonText}>Pay Now ₹{calculateTotalAmount().toLocaleString()}</Text>
              )}
            </TouchableOpacity>
          </View>
        )}
        </Animated.View>

      {/* OTP Modal */}
      <Modal
        visible={showOTPModal}
        transparent
        animationType="fade"
        onRequestClose={handleOTPClose}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.otpModal}>
            <View style={styles.otpHeader}>
              <Text style={styles.otpTitle}>🎉 Payment Successful!</Text>
              <Text style={styles.otpSubtitle}>Your OTP has been generated</Text>
            </View>
            <View style={styles.otpContainer}>
              <Text style={styles.otpLabel}>Your 6-digit OTP:</Text>
              <View style={styles.otpCodeContainer}>
                <Text style={styles.otpCode}>{otpCode}</Text>
              </View>
              <Text style={styles.otpInstructions}>
                Share this OTP with the lender when you collect the item.
              </Text>
            </View>
            <TouchableOpacity style={styles.closeButton} onPress={handleOTPClose}>
              <Text style={styles.closeButtonText}>Got it!</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  sheet: {
    height: '85%',
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 24,
    paddingTop: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  scrollContent: {
    paddingBottom: 140,
    paddingTop: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#ff4757',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#ff4757',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  backButtonText: {
    fontSize: 20,
    color: '#fff',
    fontWeight: '600',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#2c3e50',
    letterSpacing: -0.5,
  },
  paymentSection: {
    marginBottom: 32,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#2c3e50',
    marginBottom: 20,
  },
  paymentMethod: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    borderWidth: 2,
    borderColor: '#e9ecef',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  selectedMethod: {
    borderColor: '#007AFF',
    backgroundColor: '#f0f8ff',
    borderWidth: 2.5,
    shadowColor: '#007AFF',
    shadowOpacity: 0.15,
  },
  methodIcon: {
    fontSize: 28,
    marginRight: 16,
    width: 32,
    textAlign: 'center',
  },
  methodName: {
    flex: 1,
    fontSize: 17,
    color: '#2c3e50',
    fontWeight: '500',
  },
  selectedMethodText: {
    color: '#007AFF',
    fontWeight: '700',
  },
  checkmark: {
    fontSize: 24,
    color: '#007AFF',
    fontWeight: 'bold',
    marginLeft: 8,
  },
  payFooter: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingTop: 16,
    paddingBottom: 24,
    paddingHorizontal: 24,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 8,
  },
  payButton: {
    backgroundColor: '#007AFF',
    borderRadius: 16,
    padding: 18,
    alignItems: 'center',
    shadowColor: '#007AFF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  payButtonDisabled: {
    backgroundColor: '#adb5bd',
    shadowOpacity: 0,
    elevation: 0,
  },
  payButtonText: {
    fontSize: 18,
    fontWeight: '700',
    color: 'white',
    letterSpacing: 0.5,
  },
  securityNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#e8f5e8',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#d4edda',
  },
  securityIcon: {
    fontSize: 20,
    marginRight: 12,
  },
  securityText: {
    flex: 1,
    fontSize: 14,
    color: '#155724',
    fontWeight: '500',
    lineHeight: 20,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  otpModal: {
    width: '90%',
    maxWidth: 340,
    backgroundColor: 'white',
    borderRadius: 20,
    padding: 28,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 16,
  },
  otpHeader: {
    alignItems: 'center',
    marginBottom: 20,
  },
  otpTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#2c3e50',
    textAlign: 'center',
  },
  otpSubtitle: {
    fontSize: 16,
    color: '#6c757d',
    marginTop: 8,
    textAlign: 'center',
  },
  otpContainer: {
    alignItems: 'center',
    marginVertical: 16,
    width: '100%',
  },
  otpLabel: {
    fontSize: 14,
    color: '#6c757d',
    fontWeight: '500',
  },
  otpCodeContainer: {
    marginTop: 16,
    paddingHorizontal: 24,
    paddingVertical: 16,
    backgroundColor: '#f8f9fa',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#e9ecef',
    minWidth: 180,
  },
  otpCode: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: 4,
    color: '#007AFF',
    textAlign: 'center',
  },
  otpInstructions: {
    fontSize: 14,
    color: '#6c757d',
    marginTop: 16,
    textAlign: 'center',
    lineHeight: 20,
    fontWeight: '500',
  },
  closeButton: {
    marginTop: 24,
    backgroundColor: '#007AFF',
    borderRadius: 16,
    paddingHorizontal: 32,
    paddingVertical: 16,
    minWidth: 120,
    shadowColor: '#007AFF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  closeButtonText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 16,
    textAlign: 'center',
  },
  notAvailableNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff3cd',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#ffeaa7',
  },
  notAvailableIcon: {
    fontSize: 20,
    marginRight: 12,
  },
  notAvailableText: {
    flex: 1,
    fontSize: 14,
    color: '#856404',
    fontWeight: '500',
    lineHeight: 20,
  },
  paymentBreakdownSection: {
    marginBottom: 32,
  },
  breakdownContainer: {
    backgroundColor: '#f8f9fa',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  breakdownItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  breakdownLabel: {
    fontSize: 16,
    color: '#495057',
    fontWeight: '500',
  },
  breakdownValue: {
    fontSize: 16,
    color: '#212529',
    fontWeight: '600',
  },
  breakdownDivider: {
    height: 1,
    backgroundColor: '#dee2e6',
    marginVertical: 12,
  },
  totalLabel: {
    fontSize: 18,
    color: '#212529',
    fontWeight: '700',
  },
  totalValue: {
    fontSize: 20,
    color: '#007AFF',
    fontWeight: '800',
  },
  depositNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#e3f2fd',
    borderRadius: 12,
    padding: 16,
    marginTop: 16,
    borderWidth: 1,
    borderColor: '#bbdefb',
  },
  depositIcon: {
    fontSize: 18,
    marginRight: 12,
  },
  depositText: {
    flex: 1,
    fontSize: 14,
    color: '#1565c0',
    fontWeight: '500',
    lineHeight: 20,
  },
});

export default PaymentPage;
