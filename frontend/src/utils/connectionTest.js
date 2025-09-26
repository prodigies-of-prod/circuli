// Connection Test Utility
import API_CONFIG from '../config/api';

export const testConnection = async () => {
  try {
    console.log('🔍 Testing connection to:', API_CONFIG.BASE_URL);
    
    // Test health endpoint
    const healthResponse = await fetch(`${API_CONFIG.BASE_URL.replace('/api', '')}/health`);
    const healthData = await healthResponse.json();
    
    console.log('✅ Health check response:', healthData);
    
    // Test products endpoint
    const productsResponse = await fetch(`${API_CONFIG.BASE_URL}/products`);
    const productsData = await productsResponse.json();
    
    console.log('✅ Products endpoint response:', productsData);
    
    return {
      success: true,
      health: healthData,
      products: productsData,
      message: 'Connection successful!'
    };
    
  } catch (error) {
    console.error('❌ Connection test failed:', error);
    console.error('Error details:', {
      message: error.message,
      name: error.name,
      stack: error.stack
    });
    
    return {
      success: false,
      error: error.message,
      message: 'Connection failed!'
    };
  }
};

export const testAuthEndpoint = async () => {
  try {
    console.log('🔍 Testing auth endpoint...');
    
    const response = await fetch(`${API_CONFIG.BASE_URL}/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: 'test@example.com',
        password: 'testpassword'
      })
    });
    
    const data = await response.json();
    console.log('✅ Auth endpoint response:', data);
    
    return {
      success: true,
      data: data,
      status: response.status
    };
    
  } catch (error) {
    console.error('❌ Auth endpoint test failed:', error);
    return {
      success: false,
      error: error.message
    };
  }
};
