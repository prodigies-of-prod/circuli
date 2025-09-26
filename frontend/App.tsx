/**
 * RentHub - Equipment Rental App
 * https://github.com/facebook/react-native
 *
 * @format
 */

import React, { useState, useEffect } from 'react';
import { StatusBar, View, ActivityIndicator } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from './src/contexts/AuthContext';
import RentHubHomepage from './src/components/RentHubHomepage';
import ProductDetailPage from './src/components/ProductDetailPage';
import AuthScreen from './src/components/AuthScreen';
import ProfileScreen from './src/components/ProfileScreen';
import AddProductScreen from './src/components/AddProductScreen';
import MyOrdersPage from './src/components/MyOrdersPage';
import RentalRequestsPage from './src/components/RentalRequestsPage';
import OwnerDashboard from './src/components/OwnerDashboard';
import MyListingsPage from './src/components/MyListingsPage';
import ProductBookingsPage from './src/components/ProductBookingsPage';
import EditProductScreen from './src/components/EditProductScreen';
import BottomNavBar, { BottomTabKey } from './src/components/common/BottomNavBar';
import AppHeader from './src/components/common/AppHeader';

interface Product {
  id: string;
  name: string;
  daily_rate: number;
  rating: number;
  images: string[];
  security_deposit?: number;
  distance: string;
  discount?: number;
}

function AppContent() {
  const { isAuthenticated, isLoading, user } = useAuth();
  const insets = useSafeAreaInsets();
  const [currentScreen, setCurrentScreen] = useState<'home' | 'product' | 'profile' | 'addProduct' | 'myOrders' | 'rentalRequests' | 'ownerDashboard' | 'myListings' | 'productBookings' | 'editProduct' | 'debug'>('home');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);

  // Home header search state
  const [homeSearchText, setHomeSearchText] = useState('');
  const [homeSearchTrigger, setHomeSearchTrigger] = useState(0);

  // Ensure content sits above BottomNavBar (60 + insets.bottom)
  const contentBottomPadding = 60 + insets.bottom;

  // Ensure we land on home after successful authentication
  useEffect(() => {
    if (isAuthenticated) {
      setCurrentScreen('home');
      setSelectedProduct(null);
    }
  }, [isAuthenticated]);

  const handleProductPress = (product: Product) => {
    setSelectedProduct(product);
    setCurrentScreen('product');
  };

  const handleBackToHome = () => {
    setCurrentScreen('home');
    setSelectedProduct(null);
  };

  const handleShowProfile = () => {
    setCurrentScreen('profile');
  };

  const handleBackFromProfile = () => {
    setCurrentScreen('home');
  };

  const handleAddProduct = () => {
    console.log('Add product button pressed!');
    setCurrentScreen('addProduct');
  };

  const handleBackFromAddProduct = () => {
    // After adding a product, show the user's inventory/listings so they can see the new item
    setCurrentScreen('myListings');
  };

  const handleShowMyOrders = () => {
    setCurrentScreen('myOrders');
  };

  const handleBackFromMyOrders = () => {
    setCurrentScreen('home');
  };

  const handleShowRentalRequests = () => {
    setCurrentScreen('rentalRequests');
  };

  const handleBackFromRentalRequests = () => {
    setCurrentScreen('home');
  };

  const handleShowOwnerDashboard = () => {
    setCurrentScreen('ownerDashboard');
  };

  const handleBackFromOwnerDashboard = () => {
    setCurrentScreen('home');
  };

  const handleShowMyListings = () => {
    setCurrentScreen('myListings');
  };

  const handleBackFromMyListings = () => {
    setCurrentScreen('home');
  };

  const handleViewBookings = (productId: string) => {
    setSelectedProductId(productId);
    setCurrentScreen('productBookings');
  };

  const handleBackFromBookings = () => {
    setCurrentScreen('myListings');
  };

  const handleEditProduct = (productId: string) => {
    setSelectedProductId(productId);
    setCurrentScreen('editProduct');
  };

  const handleBackFromEditProduct = () => {
    setCurrentScreen('myListings');
  };

  const activeTab: BottomTabKey =
    currentScreen === 'home' ? 'home' :
    currentScreen === 'myOrders' ? 'cart' :
    currentScreen === 'rentalRequests' ? 'requests' :
    currentScreen === 'ownerDashboard' ? 'dashboard' :
    currentScreen === 'myListings' ? 'listings' :
    currentScreen === 'profile' ? 'profile' : undefined;

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f8f9fa' }}>
        <ActivityIndicator size="large" color="#5A47EB" />
      </View>
    );
  }

  if (!isAuthenticated) {
    return <AuthScreen />;
  }

  const showBack = currentScreen !== 'home';
  const showSearch = currentScreen === 'home';

  return (
    <>
      <StatusBar barStyle="dark-content" backgroundColor="#f8f9fa" />
      <AppHeader
        title="Circuli"
        onBack={showBack ? () => {
          if (currentScreen === 'product') return handleBackToHome();
          if (currentScreen === 'profile') return handleBackFromProfile();
          if (currentScreen === 'addProduct') return handleBackFromAddProduct();
          if (currentScreen === 'myOrders') return handleBackFromMyOrders();
          if (currentScreen === 'rentalRequests') return handleBackFromRentalRequests();
          if (currentScreen === 'ownerDashboard') return handleBackFromOwnerDashboard();
          if (currentScreen === 'myListings') return handleBackFromMyListings();
          if (currentScreen === 'productBookings') return handleBackFromBookings();
          if (currentScreen === 'editProduct') return handleBackFromEditProduct();
        } : undefined}
        centerTitle={showBack}
        showSearch={showSearch}
        searchText={homeSearchText}
        onChangeSearchText={setHomeSearchText}
        onSubmitSearch={() => setHomeSearchTrigger(t => t + 1)}
      />
      <View style={{ flex: 1, paddingBottom: contentBottomPadding }}>
      {currentScreen === 'home' && (
        <RentHubHomepage 
          onProductPress={handleProductPress} 
          onShowProfile={handleShowProfile}
          onAddProduct={handleAddProduct}
          onShowMyOrders={handleShowMyOrders}
          onShowRentalRequests={handleShowRentalRequests}
          onShowRentedOut={handleShowOwnerDashboard}
          onShowMyListings={handleShowMyListings}
            searchText={homeSearchText}
            searchTrigger={homeSearchTrigger}
        />
      )}
      {currentScreen === 'product' && (
        <ProductDetailPage onBack={handleBackToHome} onNavigateToMyOrders={handleShowMyOrders} productId={selectedProduct?.id} />
      )}
      {currentScreen === 'profile' && (
        <ProfileScreen onBack={handleBackFromProfile} />
      )}
      {currentScreen === 'addProduct' && (
        <AddProductScreen onBack={handleBackFromAddProduct} />
      )}
      {currentScreen === 'myOrders' && (
        <MyOrdersPage onBack={handleBackFromMyOrders} />
      )}
      {currentScreen === 'rentalRequests' && (
        <RentalRequestsPage onBack={handleBackFromRentalRequests} />
      )}
      {currentScreen === 'ownerDashboard' && (
        <OwnerDashboard onBack={handleBackFromOwnerDashboard} />
      )}
      {currentScreen === 'myListings' && (
        <MyListingsPage onBack={handleBackFromMyListings} onAddProduct={handleAddProduct} onViewBookings={handleViewBookings} onEditProduct={handleEditProduct} />
      )}
      {currentScreen === 'productBookings' && selectedProductId && (
        <ProductBookingsPage onBack={handleBackFromBookings} productId={selectedProductId} />
      )}
      {currentScreen === 'editProduct' && selectedProductId && (
        <EditProductScreen onBack={handleBackFromEditProduct} productId={selectedProductId} />
      )}
      </View>
      <BottomNavBar
        active={activeTab}
        onPressHome={() => setCurrentScreen('home')}
        onPressCart={handleShowMyOrders}
        onPressRequests={handleShowRentalRequests}
        onPressDashboard={handleShowOwnerDashboard}
        onPressListings={handleShowMyListings}
        onPressProfile={handleShowProfile}
        profileImageUrl={user?.profile_image_url}
      />
    </>
  );
}

function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </SafeAreaProvider>
  );
}

export default App;
