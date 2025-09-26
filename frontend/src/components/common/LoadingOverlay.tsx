import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Easing, ImageSourcePropType } from 'react-native';

interface LoadingOverlayProps {
  visible: boolean;
  message?: string;
  source?: ImageSourcePropType;
}

const LoadingOverlay: React.FC<LoadingOverlayProps> = ({ visible, message = 'Loading...', source }) => {
  const spinAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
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
  }, [visible]);

  if (!visible) return null;

  return (
    <View style={styles.overlay} pointerEvents="auto">
      <Animated.Image
        source={source || require('../../assets/loader.png')}
        style={[
          styles.image,
          { transform: [{ rotate: spinAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] },
        ]}
      />
      {!!message && <Text style={styles.text}>{message}</Text>}
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(248,249,250,0.85)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  image: {
    width: 96,
    height: 96,
    opacity: 0.95,
    marginBottom: 8,
  },
  text: {
    color: '#4b5563',
    fontWeight: '700',
  },
});

export default LoadingOverlay; 