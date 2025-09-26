import API_CONFIG from '../config/api';

const BASE_URL = API_CONFIG.BASE_URL;

// Export BASE_URL for use in other components
export { BASE_URL };

class ApiService {
  constructor() {
    this.token = null;
  }

  setToken(token) {
    this.token = token;
  }

  getToken() {
    return this.token;
  }

  getHeaders() {
    const headers = {
      'Content-Type': 'application/json',
    };

    if (this.token) {
      headers.Authorization = `Bearer ${this.token}`;
    }

    return headers;
  }

  async request(endpoint, options = {}) {
    const url = `${BASE_URL}${endpoint}`;
    const config = {
      headers: this.getHeaders(),
      ...options,
    };

    try {
      console.log('[API] Request →', (config.method || 'GET').toUpperCase(), url);
      const response = await fetch(url, config);
      const data = await response.json();
      console.log(data);
      if (!response.ok) {
        console.log('[API] Response ERROR ←', response.status, url, data?.message || '');
        console.log(data);
        throw new Error(data.message || 'API request failed');
      }

      console.log('[API] Response OK ←', response.status, url);
      return data;
    } catch (error) {
      console.error('API Error:', error);
      console.error('Error details:', {
        message: error.message,
        status: error.status,
        url: url,
        config: config
      });
      throw error;
    }
  }

  // Auth endpoints
  async register(userData) {
    return this.request('/auth/register', {
      method: 'POST',
      body: JSON.stringify(userData),
    });
  }

  async login(credentials) {
    return this.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });
  }

  async getProfile() {
    return this.request('/auth/profile');
  }

  // Trust score endpoint for the authenticated user
  async getMyTrustScore(page = 1, limit = 50) {
    const params = new URLSearchParams();
    params.append('page', String(page));
    params.append('limit', String(limit));
    return this.request(`/v1/users/me/trust-score?${params.toString()}`);
  }

  async updateProfile(profileData) {
    return this.request('/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(profileData),
    });
  }

  // Product endpoints
  async getProducts(filters = {}) {
    const queryParams = new URLSearchParams();
    
    Object.keys(filters).forEach(key => {
      if (filters[key] !== undefined && filters[key] !== null && filters[key] !== '') {
        queryParams.append(key, filters[key]);
      }
    });

    const queryString = queryParams.toString();
    const endpoint = queryString ? `/products?${queryString}` : '/products';
    
    return this.request(endpoint);
  }

  async getMyProducts(page = 1, limit = 20) {
    const params = new URLSearchParams();
    params.append('page', String(page));
    params.append('limit', String(limit));
    const qs = params.toString();
    return this.request(`/products/my?${qs}`);
  }

  async getFeaturedProducts() {
    return this.request('/products/featured');
  }

  async getProductById(id) {
    return this.request(`/products/${id}`);
  }

  async getProductBookings(id) {
    return this.request(`/products/${id}/bookings`);
  }

  async checkAvailability(id, startDate, endDate) {
    return this.request(`/products/${id}/availability?start_date=${startDate}&end_date=${endDate}`);
  }

  async createProduct(productData) {
    return this.request('/products', {
      method: 'POST',
      body: JSON.stringify(productData),
    });
  }

  async updateProduct(id, productData) {
    return this.request(`/products/${id}`, {
      method: 'PUT',
      body: JSON.stringify(productData),
    });
  }

  async deleteProduct(id) {
    return this.request(`/products/${id}`, {
      method: 'DELETE',
    });
  }

  // Category endpoints
  async getCategories() {
    return this.request('/categories');
  }

  async getCategoryById(id) {
    return this.request(`/categories/${id}`);
  }

  // Review endpoints
  async getProductReviews(productId, page = 1, limit = 10) {
    return this.request(`/reviews/product/${productId}?page=${page}&limit=${limit}`);
  }

  async createReview(productId, reviewData) {
    return this.request(`/reviews/product/${productId}`, {
      method: 'POST',
      body: JSON.stringify(reviewData),
    });
  }

  // Rental request endpoints
  async createRentalRequest(productId, requestData) {
    return this.request(`/products/${productId}/rental-request`, {
      method: 'POST',
      body: JSON.stringify(requestData),
    });
  }

  async getRentalRequests(type = 'all', status = 'all') {
    const params = new URLSearchParams();
    if (type !== 'all') params.append('type', type);
    if (status !== 'all') params.append('status', status);
    
    const queryString = params.toString();
    const endpoint = queryString ? `/products/rental-requests?${queryString}` : '/products/rental-requests';
    
    console.log('Making request to:', endpoint);
    console.log('Token:', this.token ? 'Present' : 'Missing');
    
    return this.request(endpoint);
  }

  async updateRentalRequest(requestId, status, pickupTimeSlot = null, message = '') {
    const requestData = { status, message };
    if (pickupTimeSlot) {
      requestData.pickup_time_slot = pickupTimeSlot;
    }
    
    return this.request(`/products/rental-requests/${requestId}`, {
      method: 'PUT',
      body: JSON.stringify(requestData),
    });
  }

  // Check availability for a date range
  async checkDateRangeAvailability(productId, startDate, endDate) {
    const params = new URLSearchParams();
    params.append('start_date', startDate);
    params.append('end_date', endDate);
    
    return this.request(`/products/${productId}/availability/range?${params.toString()}`);
  }

  // Payment methods
  async processPayment(rentalRequestId, paymentData) {
    return this.request(`/products/rental-requests/${rentalRequestId}/payment`, {
      method: 'POST',
      body: JSON.stringify(paymentData),
    });
  }

  async verifyOTP(rentalRequestId, otpCode) {
    // Backend verifies OTP and marks as rented_out via this route
    return this.request(`/products/rental-requests/${rentalRequestId}/rent-out`, {
      method: 'POST',
      body: JSON.stringify({ otp_code: otpCode }),
    });
  }

  async rentOutProduct(rentalRequestId, otpCode) {
    return this.request(`/products/rental-requests/${rentalRequestId}/rent-out`, {
      method: 'POST',
      body: JSON.stringify({ otp_code: otpCode }),
    });
  }

  async getActiveRentals() {
    return this.request('/products/rentals/active');
  }

  async getRentedOutItems() {
    return this.request('/products/rentals/rented-out');
  }

  // Return flow
  async initiateReturn(rentalRequestId) {
    return this.request(`/products/rental-requests/${rentalRequestId}/return-initiate`, {
      method: 'POST'
    });
  }

  async verifyReturn(rentalRequestId, otpCode) {
    return this.request(`/products/rental-requests/${rentalRequestId}/return-verify`, {
      method: 'POST',
      body: JSON.stringify({ otp_code: otpCode })
    });
  }

  async createDispute(rentalRequestId, payload) {
    return this.request(`/products/rental-requests/${rentalRequestId}/disputes`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  // Dashboard stats
  async getOwnerRentalStats(params = {}) {
    const queryParams = new URLSearchParams();
    if (params.range) queryParams.append('range', params.range);
    if (params.start_date) queryParams.append('start_date', params.start_date);
    if (params.end_date) queryParams.append('end_date', params.end_date);
    const qs = queryParams.toString();
    const endpoint = qs ? `/products/rentals/stats?${qs}` : '/products/rentals/stats';
    return this.request(endpoint);
  }

  // Chat endpoints
  async getOrCreateChat(productId, renterId) {
    const params = renterId ? `?renterId=${renterId}` : '';
    return this.request(`/chat/product/${productId}${params}`);
  }

  async getChatMessages(chatId, page = 1, limit = 50) {
    return this.request(`/chat/${chatId}/messages?page=${page}&limit=${limit}`);
  }

  async sendMessage(chatId, message, messageType = 'text') {
    return this.request(`/chat/${chatId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ message, messageType }),
    });
  }

  async getUserChats(page = 1, limit = 20) {
    return this.request(`/chat?page=${page}&limit=${limit}`);
  }

  // AI suggestion: send image to backend to get suggested name and category_id
  // Accepts either a base64 string or a File/URI wrapped in FormData under key 'image'
  async aiSuggestProduct({ base64Image = null, formData = null } = {}) {
    const url = `${BASE_URL}/products/ai-suggest`;

    // If FormData is provided (recommended for file uploads), use it
    const token = this.getToken();

    if (formData) {
      const headers = {};
      if (token) headers.Authorization = `Bearer ${token}`;

      const resp = await fetch(url, {
        method: 'POST',
        headers,
        body: formData,
      });

      const data = await resp.json();
      if (!resp.ok) throw new Error(data.message || 'AI suggestion failed');
      return data;
    }

    if (base64Image) {
      return this.request('/products/ai-suggest', {
        method: 'POST',
        body: JSON.stringify({ image: base64Image }),
      });
    }

    throw new Error('aiSuggestProduct requires either base64Image or formData');
  }
}

export default new ApiService();
