import React from 'react';
import { View, TouchableOpacity, StyleSheet, Image, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import SvgIcon from './SvgIcon';

export type BottomTabKey = 'home' | 'cart' | 'requests' | 'dashboard' | 'listings' | 'profile' | undefined;

interface BottomNavBarProps {
  active?: BottomTabKey;
  onPressHome: () => void;
  onPressCart: () => void;
  onPressRequests: () => void;
  onPressDashboard: () => void;
  onPressListings: () => void;
  onPressProfile: () => void;
  profileImageUrl?: string;
}

const BottomNavBar: React.FC<BottomNavBarProps> = ({
  active,
  onPressHome,
  onPressCart,
  onPressRequests,
  onPressDashboard,
  onPressListings,
  onPressProfile,
  profileImageUrl,
}) => {
  const insets = useSafeAreaInsets();

  const getColor = (key: Exclude<BottomTabKey, undefined>) => (active === key ? '#7274f3' : '#ffff');
  const getLabelColor = (key: Exclude<BottomTabKey, undefined>) => (active === key ? '#7274f3' : '#9ca3af');

  return (
    <View
      style={[
        styles.container,
        {
          paddingBottom: insets.bottom,
          height: 60 + insets.bottom,
        },
      ]}
    >
      <TouchableOpacity accessibilityRole="button" onPress={onPressHome} style={styles.item}>
        <SvgIcon name="home" size={22} color={getColor('home')} />
        <Text style={[styles.label, { color: getLabelColor('home') }]}>home</Text>
      </TouchableOpacity>
      <TouchableOpacity accessibilityRole="button" onPress={onPressCart} style={styles.item}>
        <SvgIcon name="cart" size={22} color={getColor('cart')} />
        <Text style={[styles.label, { color: getLabelColor('cart') }]}>Rentals</Text>
      </TouchableOpacity>
      <TouchableOpacity accessibilityRole="button" onPress={onPressRequests} style={styles.item}>
        <SvgIcon name="requests" size={22} color={getColor('requests')} />
        <Text style={[styles.label, { color: getLabelColor('requests') }]}>Requests</Text>
      </TouchableOpacity>
      <TouchableOpacity accessibilityRole="button" onPress={onPressDashboard} style={styles.item}>
        <SvgIcon name="dashboard" size={22} color={getColor('dashboard')} />
        <Text style={[styles.label, { color: getLabelColor('dashboard') }]}>Analytics</Text>
      </TouchableOpacity>
      <TouchableOpacity accessibilityRole="button" onPress={onPressListings} style={styles.item}>
        <SvgIcon name="listings" size={22} color={getColor('listings')} />
        <Text style={[styles.label, { color: getLabelColor('listings') }]}>Inventory</Text>
      </TouchableOpacity>
      <TouchableOpacity accessibilityRole="button" onPress={onPressProfile} style={styles.item}>
        {profileImageUrl ? (
          <Image
            source={{ uri: profileImageUrl }}
            style={[styles.avatar, active === 'profile' && styles.avatarActive]}
          />
        ) : (
          <SvgIcon name="user" size={22} color={getColor('profile')} />
        )}
        <Text style={[styles.label, { color: getLabelColor('profile') }]}>Profile</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#eee',
    paddingTop: 10,
    elevation: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  avatar: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#ddd',
  },
  avatarActive: {
    borderWidth: 2,
    borderColor: '#5A47EB',
  },
  label: {
    fontSize: 11,
    marginTop: 4,
    textAlign: 'center',
    includeFontPadding: false,
    // matches muted gray used elsewhere
    color: '#9ca3af',
  },
});

export default BottomNavBar; 