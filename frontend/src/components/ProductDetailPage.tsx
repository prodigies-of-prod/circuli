import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Dimensions,
  FlatList,
  Alert,
  Modal,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import LoadingOverlay from './common/LoadingOverlay';
import { useAuth } from '../contexts/AuthContext';
import ApiService from '../services/api';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Platform } from 'react-native';
import PaymentPage from './PaymentPage';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import Icon from 'react-native-vector-icons/FontAwesome5';

const { width } = Dimensions.get('window');

interface Review {
  id: string;
  userName: string;
  userImage: string;
  rating: number;
  comment: string;
  date: string;
}

interface ProductDetailPageProps {
  onBack: () => void;
  onNavigateToMyOrders?: () => void;
  productId?: string;
}

const ProductDetailPage: React.FC<ProductDetailPageProps> = ({ onBack, onNavigateToMyOrders, productId }) => {
  const { isAuthenticated } = useAuth();
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const scrollViewRef = useRef<ScrollView>(null);
  const [activeTab, setActiveTab] = useState('Description');
  const [product, setProduct] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [reviews, setReviews] = useState<any[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  
  // Date selection state
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [datePickerMode, setDatePickerMode] = useState<'start' | 'end'>('start');
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [isRequestingRental, setIsRequestingRental] = useState(false);
  const [currentMonth, setCurrentMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });
  const [isSelectingRange, setIsSelectingRange] = useState(false);
  const [unavailableDates, setUnavailableDates] = useState<string[]>([]);
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  
  // Review form state
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [reviewRating, setReviewRating] = useState(0);
  const [reviewComment, setReviewComment] = useState('');
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  
  // Payment and rental request state
  const [showPaymentPage, setShowPaymentPage] = useState(false);
  const [pendingRentalRequest, setPendingRentalRequest] = useState<any>(null);
  
  // Profile modal state
  const [showOwnerProfile, setShowOwnerProfile] = useState(false);

  // Load product data only when authenticated
  useEffect(() => {
    if (isAuthenticated && productId) {
      loadProduct();
      loadReviews();
    }
  }, [isAuthenticated, productId]);

  const loadProduct = async () => {
    try {
      setLoading(true);
      const response = await ApiService.getProductById(productId!);
      setProduct(response.data);
      
      // Load unavailable dates
      await loadUnavailableDates();
    } catch (error) {
      console.error('Error loading product:', error);
      Alert.alert('Error', 'Failed to load product details');
    } finally {
      setLoading(false);
    }
  };

  const loadUnavailableDates = async () => {
    try {
      setAvailabilityLoading(true);
      // Get a wide date range to check availability (next 3 months)
      const today = new Date();
      const futureDate = new Date();
      futureDate.setMonth(today.getMonth() + 3);
      
      const response = await ApiService.checkDateRangeAvailability(
        productId!,
        today.toISOString().split('T')[0],
        futureDate.toISOString().split('T')[0]
      );
      
      setUnavailableDates(response.data.unavailable_dates || []);
    } catch (error) {
      console.error('Error loading unavailable dates:', error);
      // Don't show alert as this is not critical for basic functionality
    } finally {
      setAvailabilityLoading(false);
    }
  };

  const loadReviews = async () => {
    try {
      setReviewsLoading(true);
      const response = await ApiService.getProductReviews(productId!);
      setReviews(response.data);
    } catch (error) {
      console.error('Error loading reviews:', error);
      // Don't show alert for reviews as it's not critical
    } finally {
      setReviewsLoading(false);
    }
  };

  const handleSubmitReview = async () => {
    if (reviewRating === 0) {
      Alert.alert('Error', 'Please select a rating');
      return;
    }

    if (!reviewComment.trim()) {
      Alert.alert('Error', 'Please write a review comment');
      return;
    }

    try {
      setIsSubmittingReview(true);
      await ApiService.createReview(productId!, {
        rating: reviewRating,
        comment: reviewComment.trim()
      });

      // Success: review submitted (silent)
      
      // Reset form
      setReviewRating(0);
      setReviewComment('');
      setShowReviewForm(false);
      
      // Reload reviews
      await loadReviews();
      
    } catch (error: any) {
      console.error('Error submitting review:', error);
      Alert.alert('Error', error.message || 'Failed to submit review');
    } finally {
      setIsSubmittingReview(false);
    }
  };

  const handleDatePicker = (mode: 'start' | 'end' | 'range') => {
    if (mode === 'range') {
      setIsSelectingRange(true);
      setDatePickerMode('start'); // Start with start date selection
    } else {
      setIsSelectingRange(false);
      setDatePickerMode(mode);
    }
    setShowDatePicker(true);
  };

  const onDateChange = (event: any, selectedDate?: Date) => {
    // Handle dismissal
    if (event && event.type === 'dismissed') {
      setShowDatePicker(false);
      return;
    }
    
    // Handle date selection
    if (selectedDate) {
      if (datePickerMode === 'start') {
        setStartDate(selectedDate);
        // If end date is before start date, clear it
        if (endDate && selectedDate > endDate) {
          setEndDate(null);
        }
      } else {
        setEndDate(selectedDate);
      }
      setShowDatePicker(false);
    }
  };

  const handleCalendarDateSelect = (selectedDate: Date) => {
    // Normalize the selected date to start of day
    const normalizedDate = new Date(selectedDate);
    normalizedDate.setHours(0, 0, 0, 0);
    
    // Check if the selected date is unavailable
    const dateString = normalizedDate.toISOString().split('T')[0];
    if (unavailableDates.includes(dateString)) {
      Alert.alert('Date Unavailable', 'This date is already booked and cannot be selected.');
      return;
    }
    
    if (isSelectingRange) {
      // Range selection logic
      if (!startDate) {
        // First click - set start date
        setStartDate(normalizedDate);
        setEndDate(null);
        setDatePickerMode('end'); // Next click will be end date
      } else if (!endDate) {
        // Second click - set end date
        if (normalizedDate >= startDate) {
          // Check if there are any unavailable dates in the range
          const hasUnavailableDates = checkRangeAvailability(startDate, normalizedDate);
          if (hasUnavailableDates) {
            Alert.alert(
              'Range Not Available', 
              'The selected date range contains unavailable dates. Please select a continuous range of available dates.',
              [
                { text: 'OK', onPress: () => {
                  // Reset selection
                  setStartDate(normalizedDate);
                  setEndDate(null);
                  setDatePickerMode('end');
                }}
              ]
            );
            return;
          }
          setEndDate(normalizedDate);
          setShowDatePicker(false); // Close picker when range is complete
        } else {
          // If selected date is before start date, make it the new start date
          setStartDate(normalizedDate);
          setEndDate(null);
          setDatePickerMode('end');
        }
      } else {
        // Reset and start new selection
        setStartDate(normalizedDate);
        setEndDate(null);
        setDatePickerMode('end');
      }
    } else {
      // Single date selection (legacy mode)
      if (datePickerMode === 'start') {
        setStartDate(normalizedDate);
        if (endDate && normalizedDate > endDate) {
          setEndDate(null);
        }
      } else {
        setEndDate(normalizedDate);
      }
      setShowDatePicker(false);
    }
  };

  const checkRangeAvailability = (start: Date, end: Date) => {
    const startDate = new Date(start);
    const endDate = new Date(end);
    
    for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
      const dateString = d.toISOString().split('T')[0];
      if (unavailableDates.includes(dateString)) {
        return true;
      }
    }
    return false;
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const renderCalendarDays = () => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    
    // Get first day of month and number of days
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();
    
    const days = [];
    
    // Add empty cells for days before the first day of the month
    for (let i = 0; i < startingDayOfWeek; i++) {
      days.push(
        <View key={`empty-${i}`} style={styles.calendarDay} />
      );
    }
    
    // Add days of the month
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(year, month, day);
      date.setHours(0, 0, 0, 0); // Normalize to start of day
      
      const isStartDate = startDate && startDate.toDateString() === date.toDateString();
      const isEndDate = endDate && endDate.toDateString() === date.toDateString();
      const isInRange = startDate && endDate && date > startDate && date < endDate;
      
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const isPastDate = date < today;
      
      // Check if this date is unavailable
      const dateString = date.toISOString().split('T')[0];
      const isUnavailable = unavailableDates.includes(dateString);
      
      const isDisabled = isPastDate || isUnavailable;
      
      days.push(
        <TouchableOpacity
          key={day}
          style={[
            styles.calendarDay,
            isStartDate && styles.startDateDay,
            isEndDate && styles.endDateDay,
            isInRange && styles.rangeDay,
            isDisabled && styles.disabledDay,
            isUnavailable && styles.unavailableDay
          ]}
          onPress={() => {
            if (!isDisabled) {
              handleCalendarDateSelect(date);
            }
          }}
          disabled={isDisabled}
        >
          <Text style={[
            styles.calendarDayText,
            isStartDate && styles.startDateDayText,
            isEndDate && styles.endDateDayText,
            isInRange && styles.rangeDayText,
            isDisabled && styles.disabledDayText,
            isUnavailable && styles.unavailableDayText
          ]}>
            {day}
          </Text>
        </TouchableOpacity>
      );
    }
    
    return days;
  };

  const calculateTotalDays = () => {
    if (startDate && endDate) {
      const diffTime = Math.abs(endDate.getTime() - startDate.getTime());
      return Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
    }
    return 0;
  };

  const calculateTotalPrice = () => {
    const days = calculateTotalDays();
    return days * (product?.daily_rate || 0);
  };

  const handleRequestRental = async () => {
    if (!startDate || !endDate) {
      Alert.alert('Error', 'Please select both start and end dates');
      return;
    }

    if (startDate > endDate) {
      Alert.alert('Error', 'End date must be after start date');
      return;
    }

    try {
      setIsRequestingRental(true);
      
      const response = await ApiService.createRentalRequest(productId!, {
        start_date: startDate.toISOString().split('T')[0], // Format as YYYY-MM-DD
        end_date: endDate.toISOString().split('T')[0], // Format as YYYY-MM-DD
        total_price: calculateTotalPrice(),
        security_deposit: product?.security_deposit || 0
      });

      // Navigate to My Orders after successful request creation
      if (onNavigateToMyOrders) {
        onNavigateToMyOrders();
      } else {
        onBack();
      }

    } catch (error: any) {
      console.error('Error requesting rental:', error);
      Alert.alert('Error', error.message || 'Failed to send rental request. Please try again.');
    } finally {
      setIsRequestingRental(false);
    }
  };

  const handlePaymentComplete = () => {
    setShowPaymentPage(false);
    setPendingRentalRequest(null);
    Alert.alert(
      'Rental Request Sent!',
      `Your rental request for ${calculateTotalDays()} days has been sent to the owner. You can track it in "My Orders".`,
      [{ 
        text: 'OK', 
        onPress: () => {
          if (onNavigateToMyOrders) {
            onNavigateToMyOrders();
          } else {
            onBack();
          }
        }
      }]
    );
  };

  const handleViewProfile = () => {
    if (product?.owner_id) {
      setShowOwnerProfile(true);
    } else {
      Alert.alert('Error', 'Owner information not available');
    }
  };

  const productImages = product?.images ? (typeof product.images === 'string' ? JSON.parse(product.images) : product.images) : [
    'https://images.unsplash.com/photo-1606983340126-99ab4feaa64a?w=400&h=300&fit=crop',
    'https://images.unsplash.com/photo-1502920917128-1aa500764cbd?w=400&h=300&fit=crop',
  ];

  const tabs = ['Description', 'Specs', 'Terms'];

  const renderImageItem = ({ item, index }: { item: string; index: number }) => (
    <Image source={{ uri: item }} style={styles.productImage} />
  );


  const renderReview = (review: any) => (
    <View key={review.id} style={styles.reviewItem}>
      <View style={styles.reviewHeader}>
        <Image 
          source={{ 
            uri: review.reviewer_image || 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=50&h=50&fit=crop&crop=face' 
          }} 
          style={styles.reviewerImage} 
        />
        <View style={styles.reviewerInfo}>
          <Text style={styles.reviewerName}>
            {review.reviewer_first_name} {review.reviewer_last_name}
          </Text>
          <View style={styles.reviewRating}>
            {[1, 2, 3, 4, 5].map((star) => (
              <Text key={star} style={styles.star}>
                {star <= review.rating ? '⭐' : '☆'}
              </Text>
            ))}
            <Text style={styles.reviewDate}>
              {new Date(review.created_at).toLocaleDateString()}
            </Text>
          </View>
        </View>
      </View>
      {review.comment && (
        <Text style={styles.reviewComment}>{review.comment}</Text>
      )}
    </View>
  );

  const renderTabContent = () => {
    switch (activeTab) {
      case 'Description':
        return (
          <View style={styles.tabContent}>
            <Text style={styles.descriptionText}>
              {product?.description || 'No description available'}
            </Text>
            <View style={styles.conditionBadge}>
              <Text style={styles.conditionText}>
                {product?.condition ? `${product.condition.charAt(0).toUpperCase() + product.condition.slice(1)} Condition` : 'Good Condition'}
              </Text>
            </View>
          </View>
        );
      case 'Specs':
        return (
          <View style={styles.tabContent}>
            {product?.specifications ? (
              <Text style={styles.specText}>{product.specifications}</Text>
            ) : (
              <Text style={styles.specItem}>• No specifications available</Text>
            )}
          </View>
        );
      case 'Terms':
        return (
          <View style={styles.tabContent}>
            <Text style={styles.termItem}>• Security deposit required</Text>
            <Text style={styles.termItem}>• Valid ID proof mandatory</Text>
            <Text style={styles.termItem}>• Return in same condition</Text>
            <Text style={styles.termItem}>• Late return charges apply</Text>
            <Text style={styles.termItem}>• Damage charges as per assessment</Text>
          </View>
        );
      default:
        return null;
    }
  };

  // Don't render if not authenticated
  if (!isAuthenticated) {
    return null;
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <LoadingOverlay visible={true} />
      </SafeAreaView>
    );
  }

  if (!product) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>Product not found</Text>
        </View>
      </SafeAreaView>
    );
  }

  // Show payment page if needed
  if (showPaymentPage && pendingRentalRequest) {
    return (
      <PaymentPage
        onBack={handlePaymentComplete}
        rentalRequest={{
          ...pendingRentalRequest,
          daily_rate: product?.daily_rate || 0,
          security_deposit: product?.security_deposit || 0,
        }}
      />
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView showsVerticalScrollIndicator={false}>
        
        {/* Product Title */}
        <View style={styles.productTitleContainer}>
          <Text style={styles.productTitle}>{product.name}</Text>
          <View style={styles.headerRight}>
            <Text style={styles.paginationText}>V{currentImageIndex + 1}/{productImages.length}</Text>
            <TouchableOpacity style={styles.favoriteButton}>
              <Text style={styles.favoriteIcon}>♡</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Product Image Gallery */}
        <View style={styles.imageContainer}>
          <ScrollView 
            ref={scrollViewRef}
            horizontal 
            pagingEnabled 
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(event) => {
              const newIndex = Math.round(event.nativeEvent.contentOffset.x / width);
              setCurrentImageIndex(newIndex);
            }}
            style={styles.imageScrollView}
          >
            {productImages.map((imageUri: string, index: number) => (
              <Image 
                key={index} 
                source={{ uri: imageUri }} 
                style={styles.productImage} 
              />
            ))}
          </ScrollView>
          
          {/* Navigation Arrows */}
          {productImages.length > 1 && (
            <>
              {currentImageIndex > 0 && (
                <TouchableOpacity 
                  style={[styles.navArrow, styles.leftArrow]}
                  onPress={() => {
                    const newIndex = currentImageIndex - 1;
                    setCurrentImageIndex(newIndex);
                    scrollViewRef.current?.scrollTo({ x: newIndex * width, animated: true });
                  }}
                >
                  <Text style={styles.arrowText}>‹</Text>
                </TouchableOpacity>
              )}
              {currentImageIndex < productImages.length - 1 && (
                <TouchableOpacity 
                  style={[styles.navArrow, styles.rightArrow]}
                  onPress={() => {
                    const newIndex = currentImageIndex + 1;
                    setCurrentImageIndex(newIndex);
                    scrollViewRef.current?.scrollTo({ x: newIndex * width, animated: true });
                  }}
                >
                  <Text style={styles.arrowText}>›</Text>
                </TouchableOpacity>
              )}
            </>
          )}
          
          {/* Image Navigation Dots */}
          {productImages.length > 1 && (
            <View style={styles.imageDots}>
              {productImages.map((_: any, index: number) => (
                <View
                  key={index}
                  style={[
                    styles.dot,
                    index === currentImageIndex && styles.activeDot
                  ]}
                />
              ))}
            </View>
          )}
        </View>

        {/* Price and Rating */}
        <View style={styles.priceSection}>
          <View style={styles.priceRow}>
            <Text style={styles.price}>₹{product.daily_rate}</Text>
            <Text style={styles.priceUnit}>/day</Text>
            {product.security_deposit && (
              <Text style={styles.security}>Security: ₹{product.security_deposit.toLocaleString()}</Text>
            )}
          </View>
          <View style={styles.ratingRow}>
            <Text style={styles.ratingText}>★{product.rating || 0}</Text>
            <Text style={styles.reviewCount}>{product.review_count || 0} reviews</Text>
          </View>
        </View>

        {/* Date Selection */}
        <View style={styles.dateSection}>
          <Text style={styles.sectionTitle}>Select Rental Dates</Text>
          <TouchableOpacity 
            style={[styles.dateRangeButton, (startDate || endDate) && styles.dateRangeButtonSelected]} 
            onPress={() => handleDatePicker('range')}
          >
            <Text style={[styles.dateRangeButtonText, (startDate || endDate) && styles.dateRangeButtonTextSelected]}>
              {startDate && endDate 
                ? `${formatDate(startDate)} - ${formatDate(endDate)}`
                : startDate 
                ? `${formatDate(startDate)} - Select End Date`
                : 'Select Date Range'
              }
            </Text>
          </TouchableOpacity>
          {startDate && endDate && (
            <View style={styles.dateSummary}>
              <Text style={styles.dateSummaryText}>
                {calculateTotalDays()} days • Total: ₹{calculateTotalPrice().toLocaleString()}
              </Text>
            </View>
          )}
        </View>

                {/* Owner Profile */}
                <View style={styles.ownerSection}>
          <View style={styles.ownerInfo}>
            <Image
              source={{ 
                uri: product.owner_image || 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=50&h=50&fit=crop&crop=face' 
              }}
              style={styles.ownerImage}
            />
            <View style={styles.ownerDetails}>
              <View style={styles.ownerNameRow}>
                <Text style={styles.ownerName}>
                  {product.owner_first_name} {product.owner_last_name}
                </Text>
                <View style={styles.verifiedBadge}>
                  <Text style={styles.verifiedIcon}>✓</Text>
                </View>
              </View>
              <Text style={styles.ownerStatus}>Verified owner</Text>
            </View>
            <TouchableOpacity 
              style={styles.viewProfileButton}
              onPress={handleViewProfile}
            >
              <Text style={styles.viewProfileText}>View Profile</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Pickup Location */}
        <View style={styles.locationSection}>
          <Text style={styles.sectionTitle}>Pickup Location</Text>
          <View style={styles.mapContainer}>
            {product.latitude && product.longitude && !isNaN(Number(product.latitude)) && !isNaN(Number(product.longitude)) ? (
              <MapView
                provider={PROVIDER_GOOGLE}
                style={styles.mapImage}
                region={{
                  latitude: Number(product.latitude),
                  longitude: Number(product.longitude),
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
                    latitude: Number(product.latitude),
                    longitude: Number(product.longitude),
                  }}
                  title="Pickup Location"
                  pinColor="#5A47EB"
                />
              </MapView>
            ) : (
              <View style={styles.mapPlaceholder}>
                <Text style={styles.mapPlaceholderText}>📍</Text>
                <Text style={styles.mapPlaceholderLabel}>Location not available</Text>
              </View>
            )}
          </View>
          <View style={styles.locationInfo}>
            <Text style={styles.locationText}>
              {typeof product.location === 'string' 
                ? product.location 
                : product.location?.address || 'Location not specified'}
            </Text>
            {product.latitude && product.longitude && !isNaN(Number(product.latitude)) && !isNaN(Number(product.longitude)) && (
              <Text style={styles.locationCoordinates}>
                {Number(product.latitude).toFixed(6)}, {Number(product.longitude).toFixed(6)}
              </Text>
            )}
            <TouchableOpacity>
              <Text style={styles.mapLink}>Tap to view full map</Text>
            </TouchableOpacity>
          </View>
        </View>



        {/* Tabs */}
        <View style={styles.tabsSection}>
          <View style={styles.tabsHeader}>
            {tabs.map((tab) => (
              <TouchableOpacity
                key={tab}
                style={[styles.tab, activeTab === tab && styles.activeTab]}
                onPress={() => setActiveTab(tab)}
              >
                <Text style={[styles.tabText, activeTab === tab && styles.activeTabText]}>
                  {tab}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          {renderTabContent()}
        </View>

        {/* Reviews */}
        <View style={styles.reviewsSection}>
          <View style={styles.reviewsHeader}>
            <Text style={styles.sectionTitle}>Reviews ({product?.review_count || 0})</Text>
            {isAuthenticated && (
              <TouchableOpacity 
                style={styles.writeReviewButton}
                onPress={() => setShowReviewForm(!showReviewForm)}
              >
                <Text style={styles.writeReviewButtonText}>
                  {showReviewForm ? 'Cancel' : 'Write Review'}
                </Text>
              </TouchableOpacity>
            )}
          </View>
          
          {reviewsLoading ? (
            <Text style={styles.loadingText}>Loading reviews...</Text>
          ) : reviews.length > 0 ? (
            reviews.map(renderReview)
          ) : (
            <Text style={styles.noReviewsText}>No reviews yet</Text>
          )}
          
          {/* Review Form */}
          {isAuthenticated && showReviewForm && (
            <View style={styles.reviewForm}>
              <Text style={styles.reviewFormTitle}>Write a Review</Text>
              
              {/* Star Rating */}
              <View style={styles.ratingContainer}>
                <Text style={styles.ratingLabel}>Rating:</Text>
                <View style={styles.starsContainer}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <TouchableOpacity
                      key={star}
                      onPress={() => setReviewRating(star)}
                      style={styles.starButton}
                    >
                      <Text style={[
                        styles.reviewStar,
                        star <= reviewRating ? styles.starFilled : styles.starEmpty
                      ]}>
                        ★
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
              
              {/* Comment Input */}
              <TextInput
                style={styles.reviewCommentInput}
                placeholder="Write your review here..."
                value={reviewComment}
                onChangeText={setReviewComment}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
              />
              
              {/* Submit Button */}
              <TouchableOpacity
                style={[
                  styles.submitReviewButton,
                  (reviewRating === 0 || !reviewComment.trim()) && styles.submitReviewButtonDisabled
                ]}
                onPress={handleSubmitReview}
                disabled={reviewRating === 0 || !reviewComment.trim() || isSubmittingReview}
              >
                <Text style={styles.submitReviewButtonText}>
                  {isSubmittingReview ? 'Submitting...' : 'Submit Review'}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Bottom Action */}
      <View style={styles.bottomAction}>
        {/* Date Selection Button */}
        
        {/* Rental Request Button */}
        <TouchableOpacity 
          style={[
            styles.rentalButton,
            (!startDate || !endDate) && styles.rentalButtonDisabled
          ]}
          onPress={handleRequestRental}
          disabled={!startDate || !endDate || isRequestingRental}
        >
          <Text style={[
            styles.rentalButtonText,
            (!startDate || !endDate) && styles.rentalButtonTextDisabled
          ]}>
            {isRequestingRental 
              ? 'Sending Request...' 
              : (!startDate || !endDate) 
                ? 'Select dates to request rental'
                : `Request Rental - ₹${calculateTotalPrice().toLocaleString()}`
            }
          </Text>
        </TouchableOpacity>
      </View>

      {/* Date Picker Modal */}
      {showDatePicker && (
        <Modal
          transparent={true}
          animationType="slide"
          visible={showDatePicker}
          onRequestClose={() => setShowDatePicker(false)}
        >
          <View style={styles.datePickerOverlay}>
            <View style={styles.datePickerContainer}>
              <View style={styles.datePickerHeader}>
                <Text style={styles.datePickerTitle}>
                  Select {datePickerMode === 'start' ? 'Start' : 'End'} Date
                </Text>
                <TouchableOpacity 
                  onPress={() => setShowDatePicker(false)}
                  style={styles.datePickerCloseButton}
                >
                  <Text style={styles.datePickerCloseText}>✕</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.datePickerContent}>
                <Text style={styles.datePickerInstruction}>
                  {isSelectingRange 
                    ? startDate && !endDate 
                      ? 'Select your end date'
                      : 'Select your start date'
                    : 'Select your rental dates'
                  }
                </Text>
                
                {/* Date Selection Status */}
                <View style={styles.dateSelectionStatus}>
                  <View style={styles.dateStatusItem}>
                    <Text style={styles.dateStatusLabel}>Start Date:</Text>
                    <Text style={[styles.dateStatusValue, startDate && styles.dateStatusSelected]}>
                      {startDate ? formatDate(startDate) : 'Not selected'}
                    </Text>
                  </View>
                  <View style={styles.dateStatusItem}>
                    <Text style={styles.dateStatusLabel}>End Date:</Text>
                    <Text style={[styles.dateStatusValue, endDate && styles.dateStatusSelected]}>
                      {endDate ? formatDate(endDate) : 'Not selected'}
                    </Text>
                  </View>
                </View>
                
                {/* Range Selection Instructions */}
                {isSelectingRange && (
                  <View style={styles.rangeInstructions}>
                    <Text style={styles.rangeInstructionsText}>
                      {!startDate 
                        ? 'Tap a date to select start date'
                        : !endDate 
                        ? 'Tap a date to select end date'
                        : 'Tap a date to start a new selection'
                      }
                    </Text>
                  </View>
                )}
                
                {/* Calendar */}
                <View style={styles.calendarContainer}>
                  {/* Availability Loading Indicator */}
                  {availabilityLoading && (
                    <View style={styles.availabilityLoadingContainer}>
                      <Text style={styles.availabilityLoadingText}>Loading availability...</Text>
                    </View>
                  )}
                  
                  {/* Calendar Header */}
                  <View style={styles.calendarHeader}>
                    <TouchableOpacity 
                      style={styles.calendarNavButton}
                      onPress={() => {
                        const newMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1);
                        newMonth.setHours(0, 0, 0, 0);
                        setCurrentMonth(newMonth);
                      }}
                    >
                      <Text style={styles.calendarNavText}>‹</Text>
                    </TouchableOpacity>
                    <Text style={styles.calendarMonthYear}>
                      {currentMonth.toLocaleDateString('en-US', { 
                        month: 'long', 
                        year: 'numeric' 
                      })}
                    </Text>
                    <TouchableOpacity 
                      style={styles.calendarNavButton}
                      onPress={() => {
                        const newMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1);
                        newMonth.setHours(0, 0, 0, 0);
                        setCurrentMonth(newMonth);
                      }}
                    >
                      <Text style={styles.calendarNavText}>›</Text>
                    </TouchableOpacity>
                  </View>
                  
                  {/* Days of Week */}
                  <View style={styles.daysOfWeek}>
                    {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(day => (
                      <Text key={day} style={styles.dayOfWeekText}>{day}</Text>
                    ))}
                  </View>
                  
                  {/* Calendar Grid */}
                  <View style={styles.calendarGrid}>
                    {renderCalendarDays()}
                  </View>
                </View>
                
                <TouchableOpacity 
                  style={styles.datePickerDoneButton}
                  onPress={() => setShowDatePicker(false)}
                >
                  <Text style={styles.datePickerDoneText}>Done</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      )}

      {/* Owner Profile Modal */}
      {showOwnerProfile && (
        <Modal
          visible={showOwnerProfile}
          animationType="slide"
          presentationStyle="overFullScreen"
          transparent={true}
          onRequestClose={() => setShowOwnerProfile(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.profileModal}>
              <View style={styles.profileHeader}>
                <Text style={styles.profileTitle}>Owner Profile</Text>
                <TouchableOpacity 
                  style={styles.closeButton}
                  onPress={() => setShowOwnerProfile(false)}
                >
                  <Text style={styles.closeButtonText}>✕</Text>
                </TouchableOpacity>
              </View>
              
              <ScrollView style={styles.profileContent}>
                <View style={styles.profileImageContainer}>
                  <Image
                    source={{ 
                      uri: product?.owner_image || 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=100&h=100&fit=crop&crop=face' 
                    }}
                    style={styles.profileImage}
                  />
                  <View style={styles.verifiedBadgeLarge}>
                    <Text style={styles.verifiedIconLarge}>✓</Text>
                  </View>
                </View>
                
                <Text style={styles.profileName}>
                  {product?.owner_first_name} {product?.owner_last_name}
                </Text>
                <Text style={styles.profileStatus}>Verified Owner</Text>
                
                <View style={styles.profileDetails}>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Email:</Text>
                    <Text style={styles.detailValue}>
                      {product?.owner_email || 'Not available'}
                    </Text>
                  </View>
                  
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Phone:</Text>
                    <Text style={styles.detailValue}>
                      {product?.owner_phone || 'Not available'}
                    </Text>
                  </View>
                  
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Member Since:</Text>
                    <Text style={styles.detailValue}>
                      {product?.owner_created_at ? new Date(product.owner_created_at).toLocaleDateString() : 'Not available'}
                    </Text>
                  </View>
                </View>
                
              </ScrollView>
            </View>
          </View>
        </Modal>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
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
    flex: 1,
    textAlign: 'center',
  },
  pagination: {
    backgroundColor: '#5A47EB',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    marginRight: 8,
  },
  paginationText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '600',
  },
  nextButton: {
    padding: 8,
  },
  nextIcon: {
    fontSize: 20,
    color: '#333',
  },
  productHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  productBackButton: {
    padding: 8,
    marginRight: 8,
  },
  productBackIcon: {
    fontSize: 20,
    color: '#333',
  },
  favoriteButton: {
    padding: 8,
  },
  favoriteIcon: {
    fontSize: 24,
    color: '#333',
  },
  imageGallery: {
    position: 'relative',
  },
  imageIndicators: {
    position: 'absolute',
    bottom: 16,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  indicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.5)',
  },
  activeIndicator: {
    backgroundColor: 'white',
  },
  priceSection: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: 8,
  },
  price: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
  },
  priceUnit: {
    fontSize: 16,
    color: '#666',
    marginLeft: 4,
    marginRight: 16,
  },
  security: {
    fontSize: 14,
    color: '#666',
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ratingText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  reviewCount: {
    fontSize: 14,
    color: '#666',
  },
  calendarSection: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 16,
  },
  calendarHeaderDay: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
    width: 40,
    textAlign: 'center',
  },
  disabledDay: {
    opacity: 0.3,
  },
  disabledDayText: {
    color: '#ccc',
  },
  unavailableDay: {
    backgroundColor: '#ffebee',
    opacity: 0.6,
  },
  unavailableDayText: {
    color: '#d32f2f',
    textDecorationLine: 'line-through',
  },
  locationSection: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  mapContainer: {
    position: 'relative',
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 12,
  },
  mapImage: {
    width: '100%',
    height: 150,
    resizeMode: 'cover',
  },
  mapPin: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: [{ translateX: -15 }, { translateY: -30 }],
  },
  mapPinIcon: {
    fontSize: 30,
  },
  locationInfo: {
    gap: 8,
  },
  locationText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  locationCoordinates: {
    fontSize: 12,
    color: '#6b7280',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  mapLink: {
    fontSize: 14,
    color: '#5A47EB',
  },
  mapPlaceholder: {
    width: '100%',
    height: 150,
    backgroundColor: '#f3f4f6',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
  },
  mapPlaceholderText: {
    fontSize: 32,
    marginBottom: 8,
  },
  mapPlaceholderLabel: {
    fontSize: 14,
    color: '#6b7280',
    fontWeight: '500',
  },
  mapPlaceholderCoordinates: {
    fontSize: 11,
    color: '#9ca3af',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    marginTop: 4,
  },
  ownerSection: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  ownerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ownerImage: {
    width: 50,
    height: 50,
    borderRadius: 25,
    marginRight: 12,
  },
  ownerDetails: {
    flex: 1,
  },
  ownerNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ownerName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  verifiedBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#10b981',
    justifyContent: 'center',
    alignItems: 'center',
  },
  verifiedIcon: {
    color: 'white',
    fontSize: 12,
    fontWeight: 'bold',
  },
  ownerStatus: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  viewProfileButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  viewProfileText: {
    fontSize: 14,
    color: '#5A47EB',
    fontWeight: '600',
  },
  tabsSection: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  tabsHeader: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  tab: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginRight: 24,
  },
  activeTab: {
    borderBottomWidth: 2,
    borderBottomColor: '#5A47EB',
  },
  tabText: {
    fontSize: 16,
    color: '#666',
  },
  activeTabText: {
    color: '#5A47EB',
    fontWeight: '600',
  },
  tabContent: {
    paddingTop: 16,
  },
  descriptionText: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
    marginBottom: 16,
  },
  conditionBadge: {
    backgroundColor: '#dcfce7',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    alignSelf: 'flex-start',
  },
  conditionText: {
    fontSize: 12,
    color: '#16a34a',
    fontWeight: '600',
  },
  specItem: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  termItem: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  reviewsSection: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    marginBottom: 20,
  },
  reviewItem: {
    marginBottom: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  reviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  reviewerImage: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 12,
  },
  reviewerInfo: {
    flex: 1,
  },
  reviewerName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 2,
  },
  reviewRating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  star: {
    fontSize: 12,
  },
  reviewDate: {
    fontSize: 12,
    color: '#666',
    marginLeft: 8,
  },
  reviewComment: {
    fontSize: 14,
    color: '#666',
    lineHeight: 18,
  },
  // New styles for updated design
  productTitleContainer: {
    paddingHorizontal: 20,
    paddingVertical: 6,
    flexDirection: 'row',
    height: 50,
    justifyContent: 'space-between',
  },
  productTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
  },
  imageContainer: {
    width: width,
    height: 300,
    backgroundColor: '#f5f5f5',
    position: 'relative',
  },
  imageScrollView: {
    width: '100%',
    height: '100%',
  },
  productImage: {
    width: width,
    height: '100%',
    resizeMode: 'cover',
  },
  imageDots: {
    position: 'absolute',
    bottom: 16,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.5)',
  },
  activeDot: {
    backgroundColor: '#fff',
  },
  navArrow: {
    position: 'absolute',
    top: '50%',
    transform: [{ translateY: -20 }],
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1,
  },
  leftArrow: {
    left: 16,
  },
  rightArrow: {
    right: 16,
  },
  arrowText: {
    color: '#fff',
    fontSize: 24,
    fontWeight: 'bold',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dateSection: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#fafafa',
    marginTop: 8,
  },
  dateRangeButton: {
    backgroundColor: 'white',
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
    alignItems: 'center',
  },
  dateRangeButtonSelected: {
    borderColor: '#007AFF',
    backgroundColor: '#f0f8ff',
  },
  dateRangeButtonText: {
    fontSize: 16,
    color: '#666',
    fontWeight: '500',
  },
  dateRangeButtonTextSelected: {
    color: '#007AFF',
    fontWeight: '600',
  },
  dateSummary: {
    marginTop: 12,
    padding: 12,
    backgroundColor: '#f0f9ff',
    borderRadius: 8,
  },
  dateSummaryText: {
    fontSize: 14,
    color: '#0369a1',
    textAlign: 'center',
    fontWeight: '500',
  },
  datePickerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  datePickerContainer: {
    backgroundColor: 'white',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: 34, // Safe area for iPhone
  },
  datePickerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  datePickerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  datePickerCloseButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f5f5f5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  datePickerCloseText: {
    fontSize: 16,
    color: '#666',
    fontWeight: '600',
  },
  datePickerContent: {
    paddingHorizontal: 20,
    paddingVertical: 20,
    alignItems: 'center',
  },
  datePickerInstruction: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginBottom: 20,
    paddingHorizontal: 20,
  },
  datePicker: {
    height: 200,
    marginVertical: 20,
    width: '100%',
  },
  datePickerDoneButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 30,
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 20,
  },
  datePickerDoneText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  calendarContainer: {
    width: '100%',
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    marginVertical: 20,
  },
  calendarHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  calendarNavButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f5f5f5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  calendarNavText: {
    fontSize: 18,
    color: '#333',
    fontWeight: '600',
  },
  calendarMonthYear: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  daysOfWeek: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
    paddingHorizontal: 6,
  },
  dayOfWeekText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
    width: 44,
    textAlign: 'center',
  },
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  calendarDay: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
    borderRadius: 22,
    marginHorizontal: 2,
  },
  calendarDayText: {
    fontSize: 16,
    color: '#333',
    fontWeight: '500',
  },
  selectedDay: {
    backgroundColor: '#007AFF',
  },
  selectedDayText: {
    color: 'white',
    fontWeight: '600',
  },
  startDateDay: {
    backgroundColor: '#007AFF',
    borderRadius: 20,
  },
  startDateDayText: {
    color: 'white',
    fontWeight: '600',
  },
  endDateDay: {
    backgroundColor: '#007AFF',
    borderRadius: 20,
  },
  endDateDayText: {
    color: 'white',
    fontWeight: '600',
  },
  rangeDay: {
    backgroundColor: '#e3f2fd',
  },
  rangeDayText: {
    color: '#1976d2',
  },
  dateSelectionStatus: {
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    padding: 16,
    marginVertical: 16,
  },
  dateStatusItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  dateStatusLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  dateStatusValue: {
    fontSize: 16,
    color: '#666',
  },
  dateStatusSelected: {
    color: '#007AFF',
    fontWeight: '600',
  },
  rangeInstructions: {
    backgroundColor: '#fff3cd',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
    marginVertical: 8,
    alignItems: 'center',
  },
  rangeInstructionsText: {
    fontSize: 14,
    color: '#856404',
    fontWeight: '500',
    textAlign: 'center',
  },
  rentalButton: {
    backgroundColor: '#5A47EB',
    paddingVertical: 16,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  rentalButtonDisabled: {
    backgroundColor: '#9ca3af',
  },
  rentalButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  rentalButtonTextDisabled: {
    color: '#d1d5db',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#666',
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
  noReviewsText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    paddingVertical: 20,
    fontStyle: 'italic',
  },
  specText: {
    fontSize: 14,
    color: '#333',
    lineHeight: 20,
  },
  bottomAction: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    backgroundColor: 'white',
  },
  dateSelectionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f8f9fa',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  dateSelectionButtonText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
  },
  dateSelectionButtonIcon: {
    fontSize: 18,
  },
  availabilityLoadingContainer: {
    paddingVertical: 8,
    alignItems: 'center',
  },
  availabilityLoadingText: {
    fontSize: 12,
    color: '#666',
    fontStyle: 'italic',
  },
  // Review form styles
  reviewsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  writeReviewButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  writeReviewButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  reviewForm: {
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    padding: 16,
    marginTop: 16,
  },
  reviewFormTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 16,
  },
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  ratingLabel: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
    marginRight: 12,
  },
  starsContainer: {
    flexDirection: 'row',
  },
  starButton: {
    padding: 4,
  },
  reviewStar: {
    fontSize: 24,
  },
  starFilled: {
    color: '#FFD700',
  },
  starEmpty: {
    color: '#ddd',
  },
  reviewCommentInput: {
    backgroundColor: 'white',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: '#333',
    borderWidth: 1,
    borderColor: '#ddd',
    marginBottom: 16,
    minHeight: 100,
  },
  submitReviewButton: {
    backgroundColor: '#007AFF',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    alignItems: 'center',
  },
  submitReviewButtonDisabled: {
    backgroundColor: '#ccc',
  },
  submitReviewButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  // Profile Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  profileModal: {
    width: '90%',
    maxWidth: 400,
    maxHeight: '80%',
    backgroundColor: 'white',
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 20,
  },
  profileHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  profileTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#333',
  },
  closeButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeButtonText: {
    fontSize: 18,
    color: '#666',
    fontWeight: '600',
  },
  profileContent: {
    padding: 20,
  },
  profileImageContainer: {
    alignItems: 'center',
    marginBottom: 20,
    position: 'relative',
  },
  profileImage: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 3,
    borderColor: '#e0e0e0',
  },
  verifiedBadgeLarge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#10b981',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: 'white',
  },
  verifiedIconLarge: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  profileName: {
    fontSize: 24,
    fontWeight: '700',
    color: '#333',
    textAlign: 'center',
    marginBottom: 8,
  },
  profileStatus: {
    fontSize: 16,
    color: '#10b981',
    textAlign: 'center',
    marginBottom: 24,
    fontWeight: '600',
  },
  profileDetails: {
    marginBottom: 24,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  detailLabel: {
    fontSize: 16,
    color: '#666',
    fontWeight: '500',
  },
  detailValue: {
    fontSize: 16,
    color: '#333',
    fontWeight: '600',
    flex: 1,
    textAlign: 'right',
  },
});

export default ProductDetailPage;
