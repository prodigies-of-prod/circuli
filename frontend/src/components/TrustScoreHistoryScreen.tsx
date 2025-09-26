import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, Modal, TouchableOpacity, ActivityIndicator } from 'react-native';
import ApiService from '../services/api';

interface EventItem {
  id: number | string;
  event_type: string;
  score_change: number;
  note?: string | null;
  created_at: string;
}

interface Props {
  visible: boolean;
  onClose: () => void;
}

const TrustScoreHistoryScreen: React.FC<Props> = ({ visible, onClose }) => {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [score, setScore] = useState<number>(50);
  const [loading, setLoading] = useState<boolean>(false);

  const fetchData = async () => {
    try {
      setLoading(true);
      const resp = await ApiService.getMyTrustScore(1, 100);
      const data = resp.data || {};
      setScore(data.trust_score ?? 50);
      setEvents(data.events || []);
    } catch (error) {
      console.error('Failed to load trust score history', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (visible) fetchData();
  }, [visible]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Trust Score History</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Text style={styles.closeText}>Close</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.currentScoreWrap}>
          <Text style={styles.currentLabel}>Current Score</Text>
          <Text style={styles.currentScore}>{score}</Text>
        </View>

        {loading ? (
          <ActivityIndicator size="large" color="#5A47EB" style={{ marginTop: 24 }} />
        ) : (
          <FlatList
            data={events}
            keyExtractor={(item) => String(item.id)}
            contentContainerStyle={{ paddingBottom: 40 }}
            renderItem={({ item }) => (
              <View style={styles.eventItem}>
                <View style={styles.eventLeft}>
                  <Text style={styles.eventType}>{formatEventType(item.event_type)}</Text>
                  {item.note ? <Text style={styles.noteText}>{item.note}</Text> : null}
                </View>
                <View style={styles.eventRight}>
                  <Text style={[styles.changeText, item.score_change >= 0 ? styles.positive : styles.negative]}> {item.score_change >= 0 ? '+' : ''}{item.score_change}</Text>
                  <Text style={styles.timeText}>{new Date(item.created_at).toLocaleString()}</Text>
                </View>
              </View>
            )}
          />
        )}
      </View>
    </Modal>
  );
};

function formatEventType(type: string) {
  switch (type) {
    case 'rental_completed':
      return 'Rental completed';
    case 'dispute_filed':
      return 'Dispute filed';
    default:
      return type.replace(/_/g, ' ');
  }
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', paddingTop: 40 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16 },
  title: { fontSize: 18, fontWeight: '700' },
  closeButton: { padding: 8 },
  closeText: { color: '#5A47EB', fontWeight: '700' },
  currentScoreWrap: { alignItems: 'center', marginTop: 24 },
  currentLabel: { fontSize: 14, color: '#6b7280' },
  currentScore: { fontSize: 32, fontWeight: '800', marginTop: 8 },
  eventItem: { flexDirection: 'row', justifyContent: 'space-between', padding: 16, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
  eventLeft: { flex: 1 },
  eventRight: { alignItems: 'flex-end', marginLeft: 8 },
  eventType: { fontWeight: '700', color: '#111827' },
  noteText: { color: '#6b7280', marginTop: 4 },
  changeText: { fontWeight: '700', fontSize: 16 },
  positive: { color: '#059669' },
  negative: { color: '#ef4444' },
  timeText: { fontSize: 12, color: '#6b7280', marginTop: 4 },
});

export default TrustScoreHistoryScreen;
