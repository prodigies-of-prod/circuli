import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, RefreshControl, Dimensions, Image, ActivityIndicator, Alert, Modal, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import LoadingOverlay from './common/LoadingOverlay';
import ApiService from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import Icon from 'react-native-vector-icons/FontAwesome';
import Svg, { Rect, Text as SvgText, Polyline, Line, Circle } from 'react-native-svg';
import AppHeader from './common/AppHeader';

interface OwnerDashboardProps {
  onBack: () => void;
}

interface ProductStatItem {
  product_id: string;
  product_name: string;
  product_image?: string | null;
  total_revenue: number;
  total_booked_days: number;
  bookings_count: number;
}

interface OwnerRentedOutItem {
  id: string;
  product_name: string;
  product_image?: string | null;
  start_date: string;
  end_date: string;
  status: string;
  renter_name: string;
  otp_code?: string | null;
  return_otp_code?: string | null;
  total_price: number;
  created_at: string;
}

interface TimePoint { date: string; revenue: number }

const ranges = [
  { key: '1d', label: '1 Day' },
  { key: '7d', label: '7 Days' },
  { key: '30d', label: '1 Month' },
  { key: '90d', label: '3 Months' },
];

const { width: screenWidth } = Dimensions.get('window');

const OwnerDashboard: React.FC<OwnerDashboardProps> = ({ onBack }) => {
  const { isAuthenticated } = useAuth();
  const [selectedRange, setSelectedRange] = useState<string>('7d');
  const [summary, setSummary] = useState<{ total_revenue: number; total_booked_days: number; total_bookings: number }>({ total_revenue: 0, total_booked_days: 0, total_bookings: 0 });
  const [products, setProducts] = useState<ProductStatItem[]>([]);
  const [timeseries, setTimeseries] = useState<TimePoint[]>([]);
  const [funnel, setFunnel] = useState<{ requests: number; accepted: number; paid: number; rented_out: number }>({ requests: 0, accepted: 0, paid: 0, rented_out: 0 });
  const [averages, setAverages] = useState<{ avg_duration_days: number; avg_daily_rate: number }>({ avg_duration_days: 0, avg_daily_rate: 0 });
  const [repeatRenters, setRepeatRenters] = useState<{ repeat: number; fresh: number }>({ repeat: 0, fresh: 0 });
  const [deposits, setDeposits] = useState<{ outstanding: number; returned: number }>({ outstanding: 0, returned: 0 });
  const [upcomingReturns, setUpcomingReturns] = useState<Array<{ id: string; product_name: string; renter_name: string; due_date: string }>>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);

  const [rentedOutItems, setRentedOutItems] = useState<OwnerRentedOutItem[]>([]);
  const [showDisputeModal, setShowDisputeModal] = useState(false);
  const [disputeReason, setDisputeReason] = useState('');
  const [disputeDescription, setDisputeDescription] = useState('');
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
  const [submittingDispute, setSubmittingDispute] = useState(false);

  useEffect(() => {
    if (isAuthenticated) {
      loadStats(selectedRange);
      loadRentedOutItems();
    }
  }, [isAuthenticated, selectedRange]);

  const loadStats = async (range: string) => {
    try {
      setLoading(true);
      const response = await ApiService.getOwnerRentalStats({ range });
      const data = response.data || response; // backend returns { success, data }
      const payload = data.data || data; // normalize if nested
      setSummary(payload.summary || { total_revenue: 0, total_booked_days: 0, total_bookings: 0 });
      setProducts(payload.products || []);
      setTimeseries(payload.timeseries || []);
      setFunnel(payload.funnel || { requests: 0, accepted: 0, paid: 0, rented_out: 0 });
      setAverages(payload.averages || { avg_duration_days: 0, avg_daily_rate: 0 });
      setRepeatRenters(payload.repeat_renters || { repeat: 0, fresh: 0 });
      setDeposits(payload.deposits || { outstanding: 0, returned: 0 });
      setUpcomingReturns(payload.upcoming_returns || []);
    } catch (error) {
      console.error('Failed to load stats:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadRentedOutItems = async () => {
    try {
      const response = await ApiService.getRentedOutItems();
      setRentedOutItems(response.data || []);
    } catch (error) {
      console.error('Failed to load current rentals:', error);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadStats(selectedRange), loadRentedOutItems()]);
    setRefreshing(false);
  };

  const formatCurrency = (amount: number) => `₹${Number(amount || 0).toLocaleString(undefined, { minimumFractionDigits: 0 })}`;

  const RevenueBarChart = ({ data }: { data: ProductStatItem[] }) => {
    const maxValue = Math.max(1, ...data.map(d => d.total_revenue));
    return (
      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>Revenue by Product</Text>
        {data.map((d) => {
          const percent = Math.min(100, Math.max(0, Math.round((d.total_revenue / maxValue) * 100)));
          const label = d.product_name.length > 18 ? `${d.product_name.slice(0, 17)}…` : d.product_name;
          return (
            <View key={d.product_id} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8, paddingRight: 8 }}>
              <Text style={{ width: 70, color: '#666', fontSize: 12 }}>{label}</Text>
              <View style={{ flex: 1, height: 14, backgroundColor: '#eef2f7', borderRadius: 7, overflow: 'hidden' }}>
                <View style={{ width: `${percent}%`, height: 14, backgroundColor: '#5A47EB', borderRadius: 7 }} />
              </View>
              <Text style={{ marginLeft: 8, paddingRight: 4, color: '#333', fontSize: 12, minWidth: 30, textAlign: 'right' }}>{formatCurrency(d.total_revenue)}</Text>
            </View>
          );
        })}
      </View>
    );
  };

  const RevenueLineChart = ({ points }: { points: TimePoint[] }) => {
    const w = screenWidth - 32;
    const h = 160;
    const padding = 16;
    if (!points || points.length === 0) return null;
    const maxRevenue = Math.max(1, ...points.map(p => p.revenue));
    const minRevenue = 0;
    const totalRevenue = points.reduce((s, p) => s + (p.revenue || 0), 0);
    if (totalRevenue === 0) {
      return (
        <View style={styles.chartCard}>
          <Text style={styles.chartTitle}>Revenue Trend</Text>
          <Text style={{ color: '#666' }}>No revenue in the selected period</Text>
        </View>
      );
    }
    const xStep = (w - padding * 2) / Math.max(1, points.length - 1);
    const yScale = (h - padding * 2) / (maxRevenue - minRevenue);
    const toX = (i: number) => padding + i * xStep;
    const toY = (rev: number) => h - padding - (rev - minRevenue) * yScale;
    const polyPoints = points.map((p, i) => `${toX(i)},${toY(p.revenue)}`).join(' ');

    // Axis labels: first, middle, last
    const first = points[0]?.date;
    const mid = points[Math.floor(points.length / 2)]?.date;
    const last = points[points.length - 1]?.date;

    return (
      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>Revenue Trend</Text>
        <Svg width={w} height={h}>
          {/* Grid */}
          {[0.25, 0.5, 0.75, 1].map((g, idx) => (
            <Line key={idx} x1={padding} y1={padding + g * (h - 2 * padding)} x2={w - padding} y2={padding + g * (h - 2 * padding)} stroke="#eee" strokeWidth={1} />
          ))}
          {/* Axes */}
          <Line x1={padding} y1={h - padding} x2={w - padding} y2={h - padding} stroke="#ddd" strokeWidth={1} />
          <Line x1={padding} y1={padding} x2={padding} y2={h - padding} stroke="#ddd" strokeWidth={1} />
          {/* Line */}
          <Polyline points={polyPoints} fill="none" stroke="#10b981" strokeWidth={2} />
          {/* Points */}
          {points.map((p, i) => (
            <Circle key={i} cx={toX(i)} cy={toY(p.revenue)} r={3} fill="#10b981" />
          ))}
          {/* X labels */}
          <SvgText x={padding} y={h - padding + 12} fill="#666" fontSize={10}>{first}</SvgText>
          {points.length > 2 && <SvgText x={padding + (w - 2 * padding) / 2} y={h - padding + 12} fill="#666" fontSize={10} textAnchor="middle">{mid}</SvgText>}
          <SvgText x={w - padding} y={h - padding + 12} fill="#666" fontSize={10} textAnchor="end">{last}</SvgText>
        </Svg>
      </View>
    );
  };

  const FunnelBars = ({ data }: { data: { requests: number; accepted: number; paid: number; rented_out: number } }) => {
    const stages = [
      { key: 'requests', label: 'Requests', color: '#94a3b8' },
      { key: 'accepted', label: 'Accepted', color: '#60a5fa' },
      { key: 'paid', label: 'Paid', color: '#34d399' },
      { key: 'rented_out', label: 'Rented', color: '#a78bfa' },
    ] as const;
    const maxVal = Math.max(1, data.requests);
    return (
      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>Conversion Funnel</Text>
        {stages.map((s) => {
          const value = (data as any)[s.key] as number;
          const percent = Math.min(100, Math.max(0, Math.round((value / maxVal) * 100)));
          return (
            <View key={s.key} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8, paddingRight: 8 }}>
              <Text style={{ width: 70, color: '#666', fontSize: 12 }}>{s.label}</Text>
              <View style={{ flex: 1, height: 14, backgroundColor: '#eef2f7', borderRadius: 7, overflow: 'hidden' }}>
                <View style={{ width: `${percent}%`, height: 14, backgroundColor: s.color, borderRadius: 7 }} />
              </View>
              <Text style={{ marginLeft: 8, paddingRight: 4, color: '#333', fontSize: 12, minWidth: 30, textAlign: 'right' }}>{value}</Text>
            </View>
          );
        })}
      </View>
    );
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

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <LoadingOverlay visible={true} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView style={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>        
        <View style={styles.filtersRow}>
          {ranges.map(r => (
            <TouchableOpacity key={r.key} onPress={() => setSelectedRange(r.key)} style={[styles.filterChip, selectedRange === r.key && styles.filterChipActive]}>
              <Text style={[styles.filterChipText, selectedRange === r.key && styles.filterChipTextActive]}>{r.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* KPI cards */}
        <View style={styles.cardsRow}>          
          <View style={styles.card}>
            <Text style={styles.cardLabel}>Revenue</Text>
            <Text style={styles.cardValue}>{formatCurrency(summary.total_revenue)}</Text>
          </View>
          <View style={styles.card}>
            <Text style={styles.cardLabel}>Booked Days</Text>
            <Text style={styles.cardValue}>{summary.total_booked_days}</Text>
          </View>
          <View style={[styles.card, styles.cardLast]}>
            <Text style={styles.cardLabel}>Bookings</Text>
            <Text style={styles.cardValue}>{summary.total_bookings}</Text>
          </View>
        </View>

        <View style={styles.cardsRow}>          
          <View style={styles.card}>            
            <Text style={styles.cardLabel}>Avg Duration</Text>
            <Text style={styles.cardValue}>{averages.avg_duration_days.toFixed(1)} days</Text>
          </View>
          <View style={styles.card}>            
            <Text style={styles.cardLabel}>Avg Daily Rate</Text>
            <Text style={styles.cardValue}>{formatCurrency(averages.avg_daily_rate)}</Text>
          </View>
          <View style={[styles.card, styles.cardLast]}>            
            <Text style={styles.cardLabel}>Repeat vs New</Text>
            <Text style={styles.cardValue}>{repeatRenters.repeat}/{repeatRenters.fresh}</Text>
          </View>
        </View>

        {/* Deposits */}
        <View style={styles.cardsRow}>          
          <View style={styles.card}>            
            <Text style={styles.cardLabel}>Outstanding Deposits</Text>
            <Text style={styles.cardValue}>{formatCurrency(deposits.outstanding)}</Text>
          </View>
          <View style={[styles.card, styles.cardLast]}>            
            <Text style={styles.cardLabel}>Returned Deposits</Text>
            <Text style={styles.cardValue}>{formatCurrency(deposits.returned)}</Text>
          </View>
        </View>

        {/* Charts */}
        {timeseries.length > 0 && <RevenueLineChart points={timeseries} />}
        {products.length > 0 && <RevenueBarChart data={products} />}
        <FunnelBars data={funnel} />

        {/* Current Rentals (owner) */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Current Rentals</Text>
        </View>
        {rentedOutItems.length === 0 ? (
          <View style={styles.centerContainer}><Text style={styles.loadingText}>No current rentals</Text></View>
        ) : (
          <View style={styles.list}>
            {rentedOutItems.map(item => (
              <View key={item.id} style={styles.listItem}>
                <View style={styles.listItemLeft}>
                  {item.product_image ? (
                    <Image source={{ uri: item.product_image }} style={styles.productThumb} />
                  ) : (
                    <View style={styles.placeholderAvatar} />
                  )}
                  <View>
                    <Text style={styles.productName}>{item.product_name}</Text>
                    <Text style={styles.subLine}>To {item.renter_name}</Text>
                    {!!item.otp_code && (
                      <Text style={[styles.subLine, { fontWeight: '700', color: '#1f2937' }]}>OTP: {item.otp_code}</Text>
                    )}
                    {!!item.return_otp_code && (
                      <Text style={[styles.subLine, { fontWeight: '700', color: '#1f2937' }]}>Return OTP: {item.return_otp_code}</Text>
                    )}
                  </View>
                </View>
                
              </View>
            ))}
          </View>
        )}

        {/* Product Comparison list */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>By Product</Text>
        </View>
        {loading ? (
          <View style={styles.centerContainer}><Text style={styles.loadingText}>Loading…</Text></View>
        ) : products.length === 0 ? (
          <View style={styles.centerContainer}>
            <Text style={styles.emptyMessage}>No rentals in this period</Text>
            <Text style={styles.emptySubtext}>Try expanding the date range</Text>
          </View>
        ) : (
          <View style={styles.list}>
            {products.map(item => (
              <View key={item.product_id} style={styles.listItem}>
                <View style={styles.listItemLeft}>
                  {item.product_image ? (
                    <Image source={{ uri: item.product_image }} style={styles.productThumb} />
                  ) : (
                    <View style={styles.placeholderAvatar} />
                  )}
                  <View>
                    <Text style={styles.productName}>{item.product_name}</Text>
                    <Text style={styles.subLine}>{item.bookings_count} bookings • {item.total_booked_days} days</Text>
                  </View>
                </View>
                <View style={styles.listItemRight}>
                  <Text style={styles.revenueText}>{formatCurrency(item.total_revenue)}</Text>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Upcoming returns */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Upcoming Returns</Text>
        </View>
        {upcomingReturns.length === 0 ? (
          <View style={styles.centerContainer}><Text style={styles.loadingText}>No upcoming returns</Text></View>
        ) : (
          <View style={styles.list}>
            {upcomingReturns.map(u => (
              <View key={u.id} style={styles.listItem}>
                <View>
                  <Text style={styles.productName}>{u.product_name}</Text>
                  <Text style={styles.subLine}>By {u.renter_name} • Due {u.due_date}</Text>
                </View>
              </View>
            ))}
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

      {loading && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color="#5A47EB" />
        </View>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  content: { flex: 1 },
  filtersRow: { flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 12 },
  filterChip: { paddingHorizontal: 12, paddingVertical: 8, backgroundColor: '#eee', borderRadius: 16, marginRight: 8 },
  filterChipActive: { backgroundColor: '#5A47EB' },
  filterChipText: { color: '#333', fontSize: 13, fontWeight: '500' },
  filterChipTextActive: { color: '#fff' },
  cardsRow: { flexDirection: 'row', paddingHorizontal: 16, marginBottom: 12 },
  card: { flex: 1, backgroundColor: '#fff', borderRadius: 12, padding: 16, marginRight: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 4, elevation: 2 },
  cardLast: { marginRight: 0 },
  cardLabel: { fontSize: 12, color: '#666', marginBottom: 6 },
  cardValue: { fontSize: 18, fontWeight: '700', color: '#333' },
  chartCard: { backgroundColor: '#fff', borderRadius: 12, marginHorizontal: 16, marginTop: 12, padding: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 4, elevation: 2 },
  chartTitle: { fontSize: 14, fontWeight: '700', color: '#333', marginBottom: 8 },
  sectionHeader: { paddingHorizontal: 16, paddingTop: 16 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#333' },
  centerContainer: { padding: 24, alignItems: 'center' },
  loadingText: { color: '#666' },
  emptyMessage: { fontSize: 16, fontWeight: '600', color: '#333' },
  emptySubtext: { fontSize: 13, color: '#666', marginTop: 4 },
  list: { paddingHorizontal: 16, paddingVertical: 8 },
  listItem: { backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 4, elevation: 2 },
  listItemLeft: { flexDirection: 'row', alignItems: 'center' },
  placeholderAvatar: { width: 36, height: 36, borderRadius: 8, backgroundColor: '#eaeaea', marginRight: 12 },
  productThumb: { width: 36, height: 36, borderRadius: 8, marginRight: 12, backgroundColor: '#f0f0f0' },
  productName: { fontSize: 15, fontWeight: '600', color: '#333' },
  subLine: { fontSize: 12, color: '#666', marginTop: 2 },
  listItemRight: {},
  revenueText: { fontSize: 16, fontWeight: '700', color: '#4CAF50' },
  loadingOverlay: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.6)' },
});

export default OwnerDashboard; 