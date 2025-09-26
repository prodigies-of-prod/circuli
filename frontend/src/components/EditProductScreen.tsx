import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, Alert, ActivityIndicator, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import ApiService from '../services/api';

interface EditProductScreenProps {
  onBack: () => void;
  productId: string;
}

const EditProductScreen: React.FC<EditProductScreenProps> = ({ onBack, productId }) => {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: '', description: '', daily_rate: '', security_deposit: '' });

  const load = async () => {
    try {
      setLoading(true);
      const res = await ApiService.getProductById(productId);
      const p = res.data || res; // service returns {success,data}? fallback
      const data = p.data || p; // be cautious
      setForm({
        name: data.name || '',
        description: data.description || '',
        daily_rate: String(data.daily_rate ?? ''),
        security_deposit: data.security_deposit != null ? String(data.security_deposit) : '',
      });
    } catch (e: any) {
      console.error('Failed to load product', e?.message || e);
      Alert.alert('Error', e?.message || 'Failed to load product');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [productId]);

  const update = async () => {
    try {
      setSaving(true);
      const payload: any = {
        name: form.name.trim(),
        description: form.description.trim(),
        daily_rate: Number(form.daily_rate) || 0,
        security_deposit: form.security_deposit !== '' ? Number(form.security_deposit) : null,
      };
      await ApiService.updateProduct(productId, payload);
      onBack();
    } catch (e: any) {
      console.error('Failed to update product', e?.message || e);
      Alert.alert('Error', e?.message || 'Failed to update product');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }} edges={['bottom']}>
      {loading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.container}>
          <Text style={styles.label}>Name</Text>
          <TextInput style={styles.input} value={form.name} onChangeText={(v) => setForm({ ...form, name: v })} />
          <Text style={styles.label}>Description</Text>
          <TextInput
            style={[styles.input, { height: 80, textAlignVertical: 'top' }]}
            multiline
            value={form.description}
            onChangeText={(v) => setForm({ ...form, description: v })}
          />
          <Text style={styles.label}>Daily Rate (₹)</Text>
          <TextInput keyboardType="numeric" style={styles.input} value={form.daily_rate} onChangeText={(v) => setForm({ ...form, daily_rate: v })} />
          <Text style={styles.label}>Security Deposit (₹)</Text>
          <TextInput keyboardType="numeric" style={styles.input} value={form.security_deposit} onChangeText={(v) => setForm({ ...form, security_deposit: v })} />

          <TouchableOpacity style={styles.saveButton} onPress={update} disabled={saving}>
            <Text style={styles.saveButtonText}>{saving ? 'Saving...' : 'Save Changes'}</Text>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.saveButton, { backgroundColor: '#eee' }]} onPress={onBack}>
            <Text style={[styles.saveButtonText, { color: '#333' }]}>Cancel</Text>
          </TouchableOpacity>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    backgroundColor: '#fff',
  },
  label: {
    marginBottom: 6,
    color: '#333',
    fontWeight: '700',
  },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#eee',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  saveButton: {
    marginTop: 4,
    backgroundColor: '#5A47EB',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginBottom: 8,
  },
  saveButtonText: {
    color: '#fff',
    fontWeight: '700',
  },
});

export default EditProductScreen; 