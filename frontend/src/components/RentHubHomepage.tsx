import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Image,
  Dimensions,
  Alert,
  ActivityIndicator,
  Animated,
  Easing,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import LoadingOverlay from './common/LoadingOverlay';
import { useAuth } from '../contexts/AuthContext';
import ApiService from '../services/api';
import RentalBanner from './RentalBanner';
import SvgIcon from './common/SvgIcon';
import { locationManager, LocationError } from '../utils/locationUtils';
import LocationErrorBanner from './LocationErrorBanner';
import { PermissionsAndroid, Platform } from 'react-native';
import { normalizeCategories, UiCategory } from './common/categoryIcons';

const { width } = Dimensions.get('window');

// Map category names to SVG keys
const getCategoryIconName = (name: string): string => {
  const key = name.toLowerCase();
  if (key.includes('electr')) return 'electronics';
  if (key.includes('camera') || key.includes('dslr') || key.includes('photo')) return 'photography';
  if (key.includes('tool') || key.includes('drill')) return 'tools';
  if (key.includes('sport') || key.includes('fitness')) return 'sports-fitness';
  if (key.includes('home') || key.includes('garden')) return 'home-garden';
  return 'electronics';
};

interface Product {
  id: string;
  name: string;
  daily_rate: number;
  rating: number;
  images: string[];
  security_deposit?: number;
  distance: string;
  discount?: number;
  owner_image?: string;
}

interface RentHubHomepageProps {
  onProductPress?: (product: Product) => void;
  onShowProfile?: () => void;
  onAddProduct?: () => void;
  onShowMyOrders?: () => void;
  onShowRentalRequests?: () => void;
  onShowRentedOut?: () => void;
  onShowMyListings?: () => void;
  searchText?: string;
  searchTrigger?: number;
}

const RentHubHomepage: React.FC<RentHubHomepageProps> = ({ onProductPress, onAddProduct, onShowMyOrders, searchText: headerSearchText, searchTrigger }) => {
  const { isAuthenticated } = useAuth();
  const [searchText, setSearchText] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [currentLocation, setCurrentLocation] = useState<string>('');
  const [radius, setRadius] = useState(5);
  const [products, setProducts] = useState<Product[]>([]);
  const [featuredProducts, setFeaturedProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<UiCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [activeRental, setActiveRental] = useState<any>(null);

  const [locationError, setLocationError] = useState<LocationError | null>(null);
  const [showLocationError, setShowLocationError] = useState(false);

  const spinAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (loading && products.length === 0) {
      const loop = Animated.loop(
        Animated.timing(spinAnim, {
          toValue: 1,
          duration: 1200,
          easing: Easing.linear,
          useNativeDriver: true,
        })
      );
      loop.start();
      return () => loop.stop();
    } else {
      spinAnim.setValue(0);
    }
  }, [loading, products.length]);


  // Update search text from header and run search when trigger changes
  useEffect(() => {
    if (typeof headerSearchText === 'string') {
      setSearchText(headerSearchText);
    }
    if (searchTrigger !== undefined) {
      handleSearch(headerSearchText);
    }
  }, [searchTrigger]);

  // Load data from API only when authenticated
  useEffect(() => {
    if (isAuthenticated) {
      loadData();
    }
    // Get current location immediately
    getCurrentLocation();
  }, [isAuthenticated]);

  const handleLocationError = (error: LocationError) => {
    console.error('Location error:', error);
    setLocationError(error);
    setShowLocationError(true);
    
    // Auto-hide error after 5 seconds
    setTimeout(() => {
      setShowLocationError(false);
    }, 5000);
  };

  const handleLocationRetry = () => {
    setShowLocationError(false);
    setLocationError(null);
    getCurrentLocation();
  };

  const handleLocationDismiss = () => {
    setShowLocationError(false);
  };

  const getCurrentLocation = async () => {
    try {
      const location = await locationManager.getCurrentLocation();
      setCurrentLocation(location.address || 'Location detected');
    } catch (error) {
      const locationError = error as LocationError;
      handleLocationError(locationError);
      
      // Set fallback location
      const fallback = locationManager.getFallbackLocation();
      setCurrentLocation(fallback.address);
    }
  };

  const getAddressFromCoordinates = async (latitude: number, longitude: number): Promise<string> => {
    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=16&addressdetails=1`;
      const response = await fetch(url, {
        headers: {
          'Accept': 'application/json',
          'Accept-Language': 'en',
          'User-Agent': 'renthub-app/1.0 (support@renthub.local)'
        },
      });
      
      if (!response.ok) {
        // Handle rate limit/forbidden gracefully with a fallback label
        if (response.status === 403 || response.status === 429) {
          return 'Location detected';
        }
        throw new Error(`HTTP ${response.status}: Failed to fetch address`);
      }
      
      const data = await response.json();
      
      if (data && data.display_name) {
        const parts = String(data.display_name).split(', ');
        if (parts.length >= 2) {
          return `${parts[0]}, ${parts[parts.length - 1]}`;
        }
        return data.display_name;
      }
      
      return 'Location detected';
    } catch (error) {
      console.error('Error in reverse geocoding:', error);
      const errorMessage = error instanceof Error ? error.message : String(error);
      if (errorMessage.includes('timeout')) {
        return 'Location detected (timeout)';
      } else if (errorMessage.includes('network')) {
        return 'Location detected (no network)';
      }
      return 'Location detected';
    }
  };

  const loadData = async () => {
    try {
      setLoading(true);

      // Load categories
      const categoriesResponse = await ApiService.getCategories();
      setCategories(normalizeCategories(categoriesResponse.data || []));

      // Load featured products
      const featuredResponse = await ApiService.getFeaturedProducts();
      const normalizedFeatured = (featuredResponse.data || []).map((p: any) => ({
        ...p,
        images: typeof p.images === 'string' ? (JSON.parse(p.images || '[]')) : (p.images || []),
      }));
      setFeaturedProducts(normalizedFeatured);

      // Load first page of products
      await loadProducts(1, false);

      // Load active rentals
      try {
        const activeRentalsResponse = await ApiService.getActiveRentals();
        const activeRentals = activeRentalsResponse.data || [];
        setActiveRental(activeRentals.length > 0 ? activeRentals[0] : null);
      } catch (rentalError) {
        console.log('Active rentals endpoint error:', rentalError instanceof Error ? rentalError.message : String(rentalError));
        setActiveRental(null);
      }

    } catch (error: any) {
      console.error('Error loading data:', error);
      console.error('Error details:', error.message);
      Alert.alert('Error', `Failed to load data: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const normalizeProducts = (items: any[]) => items.map((p: any) => ({
    ...p,
    images: typeof p.images === 'string' ? (JSON.parse(p.images || '[]')) : (p.images || []),
  }));

  const loadProducts = async (requestedPage = 1, append = false, overrides: { search?: string, category_id?: string } = {}) => {
    try {
      if (requestedPage === 1) {
        setHasMore(true);
      }

      if (append) {
        setLoadingMore(true);
      } else if (refreshing) {
        // keep refreshing spinner
      } else {
        setLoading(true);
      }

  const query: any = { page: requestedPage, limit };
  const searchVal = overrides.search !== undefined ? overrides.search : searchText;
  const categoryVal = overrides.category_id !== undefined ? overrides.category_id : selectedCategory;
  if (searchVal) query.search = searchVal;
  if (categoryVal) query.category_id = categoryVal;

      const response = await ApiService.getProducts(query);
      // Response expected: { success: true, data: [...], pagination: {...} }
      const items = normalizeProducts(response.data || []);

      if (append) {
        setProducts(prev => [...prev, ...items]);
      } else {
        setProducts(items);
      }

      // Pagination heuristics: prefer explicit pagination object if present
      const pagination = response.pagination || {};
      if (pagination.total_pages !== undefined && pagination.page !== undefined) {
        setHasMore(pagination.page < pagination.total_pages);
        setPage(pagination.page);
      } else {
        // Fallback: if fewer items than limit, we've reached the end
        setHasMore(items.length === limit);
        setPage(requestedPage);
      }

    } catch (error: any) {
      console.error('Error loading products page:', error?.message || error);
      Alert.alert('Error', 'Failed to load products.');
    } finally {
      setLoading(false);
      setLoadingMore(false);
      setRefreshing(false);
    }
  };

  const handleSearch = async (textOverride?: string) => {
    try {
      // Reset to first page on new search
      setRefreshing(true);
      setPage(1);
      const searchOverride = textOverride !== undefined ? textOverride : searchText;
      await loadProducts(1, false, { search: searchOverride, category_id: selectedCategory });
    } catch (error) {
      console.error('Error searching products:', error);
      Alert.alert('Error', 'Search failed. Please try again.');
    } finally {
      // loadProducts will manage loading states
    }
  };

  const handleEndReached = () => {
    if (!loadingMore && hasMore && !loading) {
      loadProducts(page + 1, true);
    }
  };

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    // reload header data and first page
    loadData();
  }, [searchText, selectedCategory]);

  const renderStars = (rating: number) => {
    return '⭐'.repeat(Math.floor(rating)) + (rating % 1 !== 0 ? '⭐' : '');
  };

  const renderFeaturedCard = (product: Product) => (
    <TouchableOpacity 
      key={product.id} 
      style={styles.featuredCard}
      onPress={() => onProductPress?.(product)}
    >
      <View style={styles.featuredImageContainer}>
        <Image 
          source={{ uri: product.images && product.images.length > 0 ? product.images[0] : 'https://via.placeholder.com/300x200' }} 
          style={styles.featuredImage} 
        />
        {product.discount && (
          <View style={styles.discountBadge}>
            <Text style={styles.discountText}>{product.discount}% OFF</Text>
          </View>
        )}
      </View>
      <View style={styles.featuredInfo}>
        <Text style={styles.featuredName}>{product.name}</Text>
        <View style={styles.priceRatingRow}>
          <Text style={styles.featuredPrice}>₹{product.daily_rate}/day</Text>
          <View style={styles.ratingContainer}>
            <Text style={styles.rating}>⭐ {product.rating || 0}</Text>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );

  const renderProductItem = (product: Product) => (
    <TouchableOpacity 
      key={product.id} 
      style={styles.productItem}
      onPress={() => onProductPress?.(product)}
    >
      <Image 
        source={{ uri: product.images && product.images.length > 0 ? product.images[0] : 'https://via.placeholder.com/300x200' }} 
        style={styles.productImage} 
      />
      <View style={styles.productInfo}>
        <Text style={styles.productName}>{product.name}</Text>
        <Text style={[styles.productPrice, { opacity: 0.8, fontSize: 13 }]}>₹{product.daily_rate}/day</Text>
        {product.security_deposit && (
          <Text style={styles.securityText}>Security: ₹{product.security_deposit.toLocaleString()}</Text>
        )}
        <Text style={styles.distanceText}>{product.distance || 'N/A'}</Text>
      </View>
      <View style={styles.productRating}>
        <Text style={styles.ratingText}>⭐ {product.rating || 0}</Text>
      </View>
    </TouchableOpacity>
  );

  // Don't render if not authenticated
  if (!isAuthenticated) return null;

  const ListHeader = () => (
    <>
      {/* Active Rental Banner */}
      {activeRental && (
        <RentalBanner
          activeRental={activeRental}
          onPress={() => {
            if (onShowMyOrders) onShowMyOrders();
          }}
        />
      )}

      {/* Location and Radius - Updated */}
      <View style={styles.locationContainer}>
        <View style={styles.locationRow}>
          <SvgIcon name="location" size={16} color="#333" />
          <Text style={styles.locationText} numberOfLines={1} ellipsizeMode="tail">
            {currentLocation ? `  ${currentLocation}` : 'Getting location...'}
          </Text>
        </View>
      </View>

      {/* Categories */}
      <View style={styles.categoriesContainer}>
        <Text style={styles.sectionTitle}>Categories</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoriesRowHorizontal}>
          {categories.map((category) => (
            <TouchableOpacity
              key={category.id}
              style={[
                styles.categoryButton,
                selectedCategory === category.id && styles.selectedCategory,
              ]}
              onPress={() => {
                    // set selected category for UI
                    setSelectedCategory(category.id);
                    // reload products with new category immediately (pass override to avoid stale state)
                    setPage(1);
                    loadProducts(1, false, { category_id: category.id, search: searchText });
                  }}
            >
              <SvgIcon name={category.iconKey} size={16} color={selectedCategory === category.id ? '#333' : '#ffff'} style={{ marginRight: 8 } as any} />
              <Text
                style={[
                  styles.categoryText,
                  selectedCategory === category.id && styles.selectedCategoryText,
                ]}
              >
                {category.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Featured */}
      <View style={styles.featuredContainer}>
        <Text style={styles.sectionTitle}>Recommended for you</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.featuredScroll}>
          {featuredProducts.map(renderFeaturedCard)}
        </ScrollView>
      </View>
    </>
  );

  const renderFooter = () => {
    if (loadingMore) return <ActivityIndicator style={{ marginVertical: 16 }} />;
    if (!hasMore) return <Text style={{ textAlign: 'center', color: '#666', marginVertical: 12 }}>No more products</Text>;
    return null;
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <LocationErrorBanner
        error={locationError}
        visible={showLocationError}
        onRetry={handleLocationRetry}
        onDismiss={handleLocationDismiss}
      />
      <FlatList
        data={products}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) => renderProductItem(item)}
        ListHeaderComponent={ListHeader}
        ListFooterComponent={renderFooter}
        onEndReached={handleEndReached}
        onEndReachedThreshold={0.5}
        contentContainerStyle={{ paddingBottom: 84 }}
        refreshing={refreshing}
        onRefresh={onRefresh}
      />

      <LoadingOverlay visible={loading && products.length === 0} />

      {/* Floating Add Button */}
      <TouchableOpacity
        style={[styles.floatingButton, { bottom: 14 }]}
        onPress={() => {
          if (onAddProduct) onAddProduct();
        }}
      >
        <Text style={styles.floatingButtonText}>+</Text>
      </TouchableOpacity>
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
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#5A47EB',
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#fff',
  },
  headerButtons: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ordersIcon: {
    marginRight: 12,
  },
  requestsIcon: {
    marginRight: 12,
  },
  rentedOutIcon: {
    marginRight: 12,
  },
  profileIcon: {
    marginLeft: 12,
  },
  myListingsIcon: {    
  },
  searchContainer: {
    padding: 16,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#eee',
  },
  searchIcon: {
    marginRight: 8,
    color: '#fff',
    alignSelf: 'center',
  },
  searchInput: {
    flex: 1,
    height: 36,
    paddingVertical: 0,
    textAlignVertical: 'center',
    color: '#333',
  },
  searchGoButton: {
    marginLeft: 8,
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#eef2ff',
  },
  locationContainer: {
    paddingHorizontal: 16,
    paddingBottom: 8,
    paddingTop: 8,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  locationText: {
    fontSize: 13,
    color: '#666',
    marginLeft: 4,
  },
  categoriesContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 12,
    color: '#333',
  },
  categoriesRowHorizontal: {
    paddingRight: 8,
  },
  categoryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#fff',
    borderRadius: 20,
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#eee',
  },
  selectedCategory: {
    backgroundColor: '#e8e8ff',
    borderColor: '#c9c9ff',
  },
  categoryText: {
    color: '#333',
    fontWeight: '600',
  },
  selectedCategoryText: {
    color: '#333',
  },
  featuredContainer: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  viewAllText: {
    color: '#5A47EB',
  },
  featuredScroll: {
    paddingVertical: 8,
  },
  featuredCard: {
    width: width * 0.75,
    backgroundColor: '#fff',
    borderRadius: 12,
    marginRight: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  featuredImageContainer: {
    position: 'relative',
    height: 160,
  },
  featuredImage: {
    width: '100%',
    height: '100%',
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
  },
  discountBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: '#ff4757',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  discountText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 12,
  },
  featuredInfo: {
    padding: 12,
  },
  featuredName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#333',
  },
  priceRatingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  featuredPrice: {
    fontWeight: '700',
    color: '#333',
  },
  ratingContainer: {
    backgroundColor: '#f2f2f2',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  rating: {
    fontSize: 12,
    color: '#333',
    fontWeight: '600',
  },
  productList: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  loadingText: {
    textAlign: 'center',
    fontSize: 16,
    color: '#666',
    marginTop: 20,
    marginBottom: 20,
  },
  emptyText: {
    textAlign: 'center',
    fontSize: 16,
    color: '#666',
    marginTop: 20,
    marginBottom: 20,
  },
  productItem: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  productImage: {
    width: 72,
    height: 72,
    borderRadius: 8,
    marginRight: 12,
  },
  productInfo: {
    flex: 1,
  },
  productName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#333',
  },
  productPrice: {
    fontSize: 14,
    fontWeight: '600',
    color: '#444',
  },
  securityText: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },
  distanceText: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },
  productRating: {
    alignItems: 'center',
  },
  ratingText: {
    fontWeight: '600',
    color: '#333',
  },
  userAvatar: {
    width: 28,
    height: 28,
    backgroundColor: '#e9e9e9',
    borderRadius: 8,
    marginTop: 6,
  },
  userAvatarImage: {
    width: 28,
    height: 28,
    borderRadius: 14,
    marginTop: 6,
  },
  filtersContainer: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  filtersButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#eee',
  },
  filtersIcon: {
    width: 18,
    height: 18,
    marginRight: 8,
  },
  filtersText: {
    fontWeight: '600',
    color: '#333',
  },
  filtersBadge: {
    marginLeft: 8,
    backgroundColor: '#5A47EB',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  filtersBadgeText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 12,
  },
    floatingButton: {
    position: 'absolute',
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#5A47EB',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  floatingButtonText: {
    color: '#fff',
    fontSize: 24,
    lineHeight: 28,
    fontWeight: '700',
  },
});

export default RentHubHomepage;
