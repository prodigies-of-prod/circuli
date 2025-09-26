import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';

interface Props {
  score: number;
  onPress?: () => void;
}

const TrustScoreDisplay: React.FC<Props> = ({ score, onPress }) => {
  const normalized = Math.max(0, Math.min(100, score));

  return (
    <TouchableOpacity style={styles.container} onPress={onPress} disabled={!onPress}>
      <View style={styles.circle}>
        <Text style={styles.scoreText}>{normalized}</Text>
      </View>
      <View style={styles.labelWrap}>
        <Text style={styles.label}>Trust Score</Text>
        <Text style={styles.subLabel}>Higher is better</Text>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
  },
  circle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#f3f4f6',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  scoreText: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
  },
  labelWrap: {
    flexDirection: 'column',
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111827',
  },
  subLabel: {
    fontSize: 12,
    color: '#6b7280',
  },
});

export default TrustScoreDisplay;
