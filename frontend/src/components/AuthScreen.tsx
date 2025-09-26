import React, { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import LoginScreen from './LoginScreen';
import SignupScreen from './SignupScreen';

const AuthScreen: React.FC = () => {
  const [isLogin, setIsLogin] = useState(true);

  const handleNavigateToSignup = () => {
    setIsLogin(false);
  };

  const handleNavigateToLogin = () => {
    setIsLogin(true);
  };

  return (
    <View style={styles.container}>
      {isLogin ? (
        <LoginScreen onNavigateToSignup={handleNavigateToSignup} />
      ) : (
        <SignupScreen onNavigateToLogin={handleNavigateToLogin} />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});

export default AuthScreen;
