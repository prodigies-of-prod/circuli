import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, Image, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import LoadingOverlay from './common/LoadingOverlay';
import ApiService from '../services/api';
import SvgIcon from './common/SvgIcon';
// import AppHeader from './common/AppHeader';

interface MyListingsPageProps {
  onBack: () => void;
  onAddProduct?: () => void;
  onEditProduct?: (productId: string) => void;
  onViewBookings?: (productId: string) => void;
}

interface ProductItem {
  id: string;
  name: string;
  description?: string;
  daily_rate: number;
  security_deposit?: number | null;
  images?: string[] | string | null;
}

const getFirstImage = (images?: string[] | string | null): string | null => {
  try {
    if (!images) return null;
    if (Array.isArray(images)) return images[0] || null;
    if (typeof images === 'string') {
      const trimmed = images.trim();
      if (!trimmed) return null;
      if (trimmed.startsWith('[')) {
        const arr = JSON.parse(trimmed);
        return Array.isArray(arr) ? (arr[0] || null) : null;
      }
      return trimmed;
    }
    return null;
  } catch {
    return null;
  }
};

const formatCurrency = (n: any) => {
  const num = Number(n);
  const safe = Number.isFinite(num) ? num : 0;
  return `₹${safe.toFixed(0)}`;
};

const MyListingsPage: React.FC<MyListingsPageProps> = ({ onBack, onAddProduct, onEditProduct, onViewBookings }) => {
  const [items, setItems] = useState<ProductItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const load = async (nextPage = 1) => {
    try {
      if (loading) return;
      setLoading(true);
      const res = await ApiService.getMyProducts(nextPage, 20);
      const data = res.data || [];
      setItems(prev => (nextPage === 1 ? data : [...prev, ...data]));
      const pagination = res.pagination || { page: nextPage, pages: nextPage };
      setHasMore(pagination.page < pagination.pages);
      setPage(pagination.page);
    } catch (e: any) {
      console.error('Failed to load listings', e?.message || e);
      Alert.alert('Error', e?.message || 'Failed to load your listings');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(1);
  }, []);

  const handleDelete = async (item: ProductItem) => {
    Alert.alert(
      'Delete Item',
      `Are you sure you want to delete "${item.name}"? This action cannot be undone.`,
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              setDeletingId(item.id);
              await ApiService.deleteProduct(item.id);
              setItems(prev => prev.filter(i => i.id !== item.id));
              Alert.alert('Success', 'Item deleted successfully');
            } catch (e: any) {
              console.error('Failed to delete item', e?.message || e);
              Alert.alert('Error', e?.message || 'Failed to delete item');
            } finally {
              setDeletingId(null);
            }
          },
        },
      ]
    );
  };

  const renderItem = ({ item }: { item: ProductItem }) => {
    const uri = getFirstImage(item.images) || undefined;
    return (
      <View style={styles.card}>
        <View style={styles.row}>
          <View style={styles.thumbWrap}>
            {uri ? (
              <Image source={{ uri }} style={styles.thumb} />
            ) : (
              <View style={styles.placeholderThumb}>
                <SvgIcon name="listings" size={20} color="#9ca3af" />
              </View>
            )}
          </View>
          <View style={styles.info}>
            <Text style={styles.name} numberOfLines={1}>{item.name}</Text>
            <Text style={styles.price}>{formatCurrency(item.daily_rate)}/day</Text>
            {item.security_deposit != null && (
              <Text style={styles.subtext}>Deposit: {formatCurrency(Number(item.security_deposit))}</Text>
            )}
          </View>
          <View style={styles.actions}>
            <TouchableOpacity style={styles.iconBtn} onPress={() => onEditProduct && onEditProduct(item.id)}>
              <Text style={{ color: '#5A47EB', fontWeight: '700' }}>Edit</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.iconBtn} onPress={() => onViewBookings && onViewBookings(item.id)}>
              <Text style={{ color: '#5A47EB', fontWeight: '700' }}>Bookings</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.iconBtn, deletingId === item.id && styles.deletingBtn]} 
              onPress={() => handleDelete(item)}
              disabled={deletingId === item.id}
            >
              <Text style={{ 
                color: deletingId === item.id ? '#9ca3af' : '#ef4444', 
                fontWeight: '700' 
              }}>
                {deletingId === item.id ? 'Deleting...' : 'Delete'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {onAddProduct && (
        <TouchableOpacity style={styles.addButton} onPress={onAddProduct}>
          <Text style={styles.addButtonText}>+</Text>
        </TouchableOpacity>
      )}

      {loading && items.length === 0 ? (
        <View style={styles.loaderWrap}><ActivityIndicator size="large" color="#5A47EB" /></View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(it) => it.id}
          renderItem={renderItem}
          contentContainerStyle={{ padding: 12 }}
          onEndReachedThreshold={0.5}
          onEndReached={() => hasMore && load(page + 1)}
          ListFooterComponent={hasMore ? (
            <View style={{ paddingVertical: 12 }}>
              {loading ? <ActivityIndicator color="#5A47EB" /> : null}
            </View>
          ) : null}
          ListEmptyComponent={!loading ? (
            <View style={{ padding: 24, alignItems: 'center' }}>
              <SvgIcon name="listings" size={28} color="#9ca3af" />
              <Text style={{ marginTop: 8, color: '#6b7280' }}>No listings yet</Text>
            </View>
          ) : null}
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  addButton: {
    position: 'absolute',
    bottom: 20,
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#6366f1',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    zIndex: 1000,
  },
  addButtonText: {
    fontSize: 24,
    color: 'white',
    fontWeight: 'bold',
  },
  loaderWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#f0f1f5',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  row: { flexDirection: 'row', alignItems: 'center' },
  thumbWrap: { width: 64, height: 64, borderRadius: 8, overflow: 'hidden', backgroundColor: '#f3f4f6' },
  thumb: { width: '100%', height: '100%' },
  placeholderThumb: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  info: { flex: 1, paddingHorizontal: 10 },
  name: { fontSize: 16, fontWeight: '700', color: '#111827', marginBottom: 4 },
  price: { fontSize: 14, fontWeight: '600', color: '#5A47EB' },
  subtext: { fontSize: 12, color: '#6b7280', marginTop: 2 },
  actions: { flexDirection: 'row' },
  iconBtn: { padding: 8 },
  deletingBtn: { opacity: 0.6 },
});

export default MyListingsPage;
