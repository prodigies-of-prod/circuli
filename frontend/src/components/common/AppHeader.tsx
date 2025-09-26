import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, TextInput } from 'react-native';
import SvgIcon from './SvgIcon';

interface AppHeaderProps {
  title: string;
  onBack?: () => void;
  right?: React.ReactNode;
  showSearch?: boolean;
  searchText?: string;
  onChangeSearchText?: (text: string) => void;
  onSubmitSearch?: () => void;
  centerTitle?: boolean;
}

const AppHeader: React.FC<AppHeaderProps> = ({ title, onBack, right, showSearch, searchText, onChangeSearchText, onSubmitSearch, centerTitle }) => {
  const hasBack = !!onBack;
  const showInlineSearch = !!showSearch;

  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        <View style={[styles.left, { width: hasBack ? 48 : 0 }]}>
          {hasBack && (
            <TouchableOpacity onPress={onBack} style={styles.backButton}>
              <SvgIcon name="back" size={25} color="#fff" />
            </TouchableOpacity>
          )}
        </View>

        {/* Title */}
        <Text
          style={[
            styles.title,
            showInlineSearch ? styles.titleLeft : (centerTitle ? styles.titleCenter : styles.titleLeft),
            showInlineSearch ? { flex: 0, marginRight: 8, maxWidth: 160 } : { flex: 1 },
          ]}
          numberOfLines={1}
        >
          {title}
        </Text>

        {/* Right side: inline search or right content */}
        <View style={[styles.right, showInlineSearch ? styles.rightFlex : styles.rightFixed]}>
          {showInlineSearch ? (
            <View style={styles.searchBar}>
              <SvgIcon name="search" size={16} color="#fff" style={styles.searchIcon as any} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search"
                placeholderTextColor="#999"
                value={searchText}
                onChangeText={onChangeSearchText}
                returnKeyType="search"
                onSubmitEditing={onSubmitSearch}
              />
              <TouchableOpacity onPress={onSubmitSearch} style={styles.searchGoButton}>
                <SvgIcon name="arrow-right" size={16} color="#5A47EB" />
              </TouchableOpacity>
            </View>
          ) : (
            right || <View style={styles.rightPlaceholder} />
          )}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#5A47EB',
    paddingHorizontal: 12,
    paddingTop: 35,
    paddingBottom: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  topRow: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
  },
  left: { alignItems: 'flex-start', justifyContent: 'center' },
  backButton: { padding: 10, paddingBottom: 2},
  title: { color: '#fff', fontSize: 28, fontWeight: '700', paddingTop: 3, paddingRight: 8 },
  titleCenter: { textAlign: 'center' },
  titleLeft: { textAlign: 'left' },
  right: { alignItems: 'flex-end', justifyContent: 'center' },
  rightFixed: { width: 40 },
  rightFlex: { flex: 1 },
  rightPlaceholder: { width: 28 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#eee',
  },
  searchIcon: {
    marginRight: 6,
    color: '#666',
    width: 20,  
    height: 20,
  },
  searchInput: {
    flex: 1,
    height: 30,
    paddingVertical: 0,
    color: '#333',
  },
  searchGoButton: {
    marginLeft: 6,
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#eef2ff',
  },
});

export default AppHeader; 