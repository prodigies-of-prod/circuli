import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, Image, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import ApiService from '../services/api';
import Icon from 'react-native-vector-icons/FontAwesome5';

interface ProductBookingsPageProps {
  onBack: () => void;
  productId: string;
}

const formatDate = (d: string) => new Date(d).toDateString();

const ProductBookingsPage: React.FC<ProductBookingsPageProps> = ({ onBack, productId }) => {
  const [tab, setTab] = useState<'requests' | 'rentals'>('requests');
  const [requests, setRequests] = useState<any[]>([]);
  const [rentals, setRentals] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    try {
      setLoading(true);
      const res = await ApiService.getProductBookings(productId);
      setRequests(res.data?.requests || []);
      setRentals(res.data?.rentals || []);
    } catch (e: any) {
      console.error('Failed to load bookings', e?.message || e);
      Alert.alert('Error', e?.message || 'Failed to load bookings');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [productId]);

  const renderRequest = ({ item }: { item: any }) => (
    <View style={styles.card}>
      <View style={styles.row}>
        <View style={styles.avatar}>
          <Icon name="user" size={16} color="#9ca3af" />
        </View>
        <View style={{ flex: 1, paddingHorizontal: 8 }}>
          <Text style={styles.title}>{item.renter_first_name} {item.renter_last_name}</Text>
          <Text style={styles.sub}>{formatDate(item.start_date)} → {formatDate(item.end_date)}</Text>
          <Text style={styles.badge}>Status: {item.status}</Text>
        </View>
      </View>
    </View>
  );

  const renderRental = ({ item }: { item: any }) => (
    <View style={styles.card}>
      <View style={styles.row}>
        <View style={styles.avatar}>
          <Icon name="user-check" size={16} color="#9ca3af" />
        </View>
        <View style={{ flex: 1, paddingHorizontal: 8 }}>
          <Text style={styles.title}>{item.renter_first_name} {item.renter_last_name}</Text>
          <Text style={styles.sub}>{formatDate(item.start_date)} → {formatDate(item.end_date)}</Text>
          <Text style={styles.badge}>Status: {item.status}</Text>
        </View>
      </View>
    </View>
  );

  const currentData = tab === 'requests' ? requests : rentals;
  const renderItem = tab === 'requests' ? renderRequest : renderRental;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }} edges={['bottom']}>
      <View style={styles.tabs}>
        <TouchableOpacity style={[styles.tabBtn, tab === 'requests' && styles.tabActive]} onPress={() => setTab('requests')}>
          <Text style={[styles.tabText, tab === 'requests' && styles.tabTextActive]}>Requests</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.tabBtn, tab === 'rentals' && styles.tabActive]} onPress={() => setTab('rentals')}>
          <Text style={[styles.tabText, tab === 'rentals' && styles.tabTextActive]}>Rentals</Text>
        </TouchableOpacity>
      </View>
      {loading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator size="large" color="#5A47EB" />
        </View>
      ) : (
        <FlatList
          data={currentData}
          keyExtractor={(it) => it.id}
          renderItem={renderItem}
          contentContainerStyle={{ padding: 12 }}
          ListEmptyComponent={<Text style={{ textAlign: 'center', color: '#6b7280', marginTop: 24 }}>No items</Text>}
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', padding: 8, backgroundColor: '#f8fafc' },
  tabBtn: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 8 },
  tabActive: { backgroundColor: '#eef2ff' },
  tabText: { color: '#6b7280', fontWeight: '600' },
  tabTextActive: { color: '#5A47EB' },
  card: { backgroundColor: '#fff', borderRadius: 10, padding: 10, marginBottom: 12, borderWidth: 1, borderColor: '#f0f1f5' },
  row: { flexDirection: 'row', alignItems: 'center' },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#f3f4f6', alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 15, fontWeight: '700', color: '#111827' },
  sub: { fontSize: 12, color: '#6b7280', marginTop: 2 },
  badge: { marginTop: 6, fontSize: 12, color: '#374151' },
});

export default ProductBookingsPage; 