import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Image,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  AppState,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../contexts/AuthContext';
import ApiService from '../services/api';

interface ChatMessage {
  id: string;
  chat_id: string;
  sender_id: string;
  message: string;
  message_type: 'text' | 'image' | 'system';
  is_read: boolean;
  created_at: string;
  sender_first_name: string;
  sender_last_name: string;
  sender_image?: string;
}

interface Chat {
  id: string;
  product_id: string;
  renter_id: string;
  owner_id: string;
  product_name: string;
  product_images: string;
  renter_first_name: string;
  renter_last_name: string;
  renter_image?: string;
  owner_first_name: string;
  owner_last_name: string;
  owner_image?: string;
}

interface ChatWindowProps {
  productId: string;
  renterId?: string | null;
  onBack: () => void;
}

const ChatWindow: React.FC<ChatWindowProps> = ({ productId, renterId, onBack }) => {
  const { user } = useAuth();
  const [chat, setChat] = useState<Chat | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [appState, setAppState] = useState(AppState.currentState);
  const scrollViewRef = useRef<ScrollView>(null);
  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    initializeChat();
  }, [productId, renterId]);

  useEffect(() => {
    if (messages.length > 0) {
      scrollToBottom();
    }
  }, [messages]);

  // Handle app state changes
  useEffect(() => {
    const handleAppStateChange = (nextAppState: string) => {
      setAppState(nextAppState);
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);
    return () => subscription?.remove();
  }, []);

  // Auto-refresh messages every 5 seconds (only when app is active)
  useEffect(() => {
    if (chat && appState === 'active') {
      const startPolling = () => {
        pollIntervalRef.current = setInterval(() => {
          if (AppState.currentState === 'active') {
            refreshMessages(false); // Silent refresh without loading indicator
          }
        }, 5000); // Poll every 5 seconds (reduced frequency)
      };

      startPolling();

      return () => {
        if (pollIntervalRef.current) {
          clearInterval(pollIntervalRef.current);
        }
      };
    } else if (pollIntervalRef.current) {
      // Stop polling when app is not active
      clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }
  }, [chat, appState]); // React to app state changes

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
      }
    };
  }, []);

  const initializeChat = async () => {
    try {
      setLoading(true);
      
      // Get or create chat
      const chatResponse = await ApiService.getOrCreateChat(productId, renterId);
      setChat(chatResponse.data);

      // Load messages
      const messagesResponse = await ApiService.getChatMessages(chatResponse.data.id);
      setMessages(messagesResponse.data);

    } catch (error) {
      console.error('Error initializing chat:', error);
      Alert.alert('Error', 'Failed to load chat');
    } finally {
      setLoading(false);
    }
  };

  const refreshMessages = async (showLoading = false) => {
    if (!chat || refreshing) return;
    
    try {
      if (showLoading) {
        setRefreshing(true);
      }
      
      const messagesResponse = await ApiService.getChatMessages(chat.id);
      
      // Compare message content, not just length to detect new messages
      const newMessages = messagesResponse.data;
      const hasNewMessages = newMessages.length !== messages.length || 
        (newMessages.length > 0 && messages.length > 0 && 
         newMessages[newMessages.length - 1].id !== messages[messages.length - 1].id);
      
      // Only update if we actually have new messages
      if (hasNewMessages) {
        setMessages(newMessages);
      }
    } catch (error) {
      console.error('Error refreshing messages:', error);
      // Don't show alert for background refresh errors
    } finally {
      if (showLoading) {
        setRefreshing(false);
      }
    }
  };

  const scrollToBottom = () => {
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 100);
  };

  const sendMessage = async () => {
    if (!newMessage.trim() || !chat || sending) return;

    const messageText = newMessage.trim();
    setNewMessage('');
    setSending(true);

    try {
      const response = await ApiService.sendMessage(chat.id, messageText);
      setMessages(prev => [...prev, response.data]);
      scrollToBottom();
      
      // Refresh messages silently to get any new messages from the other user
      setTimeout(() => {
        refreshMessages(false);
      }, 500);
    } catch (error) {
      console.error('Error sending message:', error);
      Alert.alert('Error', 'Failed to send message');
      setNewMessage(messageText); // Restore message
    } finally {
      setSending(false);
    }
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === today.toDateString()) {
      return 'Today';
    } else if (date.toDateString() === yesterday.toDateString()) {
      return 'Yesterday';
    } else {
      return date.toLocaleDateString();
    }
  };

  const renderMessage = (message: ChatMessage, index: number) => {
    const isMyMessage = message.sender_id === user?.id;
    const showDate = index === 0 || 
      formatDate(message.created_at) !== formatDate(messages[index - 1].created_at);

    const otherUser = isMyMessage 
      ? { 
          name: `${chat?.owner_first_name} ${chat?.owner_last_name}`, 
          image: chat?.owner_image 
        }
      : { 
          name: `${chat?.renter_first_name} ${chat?.renter_last_name}`, 
          image: chat?.renter_image 
        };

    return (
      <View key={message.id}>
        {showDate && (
          <View style={styles.dateContainer}>
            <Text style={styles.dateText}>{formatDate(message.created_at)}</Text>
          </View>
        )}
        <View style={[
          styles.messageContainer,
          isMyMessage ? styles.myMessage : styles.otherMessage
        ]}>
          {!isMyMessage && (
            <Image 
              source={{ uri: message.sender_image || 'https://via.placeholder.com/30' }}
              style={styles.avatarSmall}
            />
          )}
          <View style={[
            styles.messageBubble,
            isMyMessage ? styles.myMessageBubble : styles.otherMessageBubble
          ]}>
            <Text style={[
              styles.messageText,
              isMyMessage ? styles.myMessageText : styles.otherMessageText
            ]}>
              {message.message}
            </Text>
            <Text style={[
              styles.timeText,
              isMyMessage ? styles.myTimeText : styles.otherTimeText
            ]}>
              {formatTime(message.created_at)}
            </Text>
          </View>
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#007AFF" />
          <Text style={styles.loadingText}>Loading chat...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!chat) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>Chat not found</Text>
          <TouchableOpacity style={styles.backButton} onPress={onBack}>
            <Text style={styles.backButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const otherUser = chat.renter_id === user?.id 
    ? { 
        name: `${chat.owner_first_name} ${chat.owner_last_name}`, 
        image: chat.owner_image 
      }
    : { 
        name: `${chat.renter_first_name} ${chat.renter_last_name}`, 
        image: chat.renter_image 
      };

  const productImages = chat.product_images 
    ? (typeof chat.product_images === 'string' ? JSON.parse(chat.product_images) : chat.product_images)
    : [];

  return (
    <View style={styles.fullScreen}>
      <SafeAreaView style={styles.container}>
        <KeyboardAvoidingView 
          style={styles.keyboardContainer} 
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
        >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity style={styles.backIconButton} onPress={onBack}>
            <Text style={styles.backIcon}>←</Text>
          </TouchableOpacity>
          
          <Image 
            source={{ uri: otherUser.image || 'https://via.placeholder.com/40' }}
            style={styles.avatar}
          />
          
          <View style={styles.headerInfo}>
            <Text style={styles.userName}>{otherUser.name}</Text>
            <Text style={styles.productName}>{chat.product_name}</Text>
          </View>

          {productImages.length > 0 && (
            <Image 
              source={{ uri: productImages[0] }}
              style={styles.productImage}
            />
          )}
        </View>

        {/* Messages */}
        <ScrollView 
          ref={scrollViewRef}
          style={styles.messagesContainer}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => refreshMessages(true)}
              tintColor="#007AFF"
              colors={['#007AFF']}
            />
          }
        >
          {messages.map((message, index) => renderMessage(message, index))}
        </ScrollView>

        {/* Input */}
        <View style={styles.inputContainer}>
          <TextInput
            style={styles.textInput}
            value={newMessage}
            onChangeText={setNewMessage}
            placeholder="Type a message..."
            placeholderTextColor="#999"
            multiline
            maxLength={1000}
          />
          <TouchableOpacity 
            style={[styles.sendButton, (!newMessage.trim() || sending) && styles.sendButtonDisabled]}
            onPress={sendMessage}
            disabled={!newMessage.trim() || sending}
          >
            {sending ? (
              <ActivityIndicator size="small" color="white" />
            ) : (
              <Text style={styles.sendButtonText}>Send</Text>
            )}
          </TouchableOpacity>
        </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  fullScreen: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#f5f5f5',
    zIndex: 1000,
  },
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  keyboardContainer: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#666',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  errorText: {
    fontSize: 18,
    color: '#333',
    marginBottom: 20,
  },
  backButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  backButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  backIconButton: {
    paddingRight: 12,
  },
  backIcon: {
    fontSize: 24,
    color: '#007AFF',
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 12,
  },
  headerInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  productName: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  productImage: {
    width: 40,
    height: 40,
    borderRadius: 8,
  },
  messagesContainer: {
    flex: 1,
    padding: 16,
  },
  dateContainer: {
    alignItems: 'center',
    marginVertical: 16,
  },
  dateText: {
    fontSize: 12,
    color: '#999',
    backgroundColor: 'white',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  messageContainer: {
    flexDirection: 'row',
    marginBottom: 12,
    alignItems: 'flex-end',
  },
  myMessage: {
    justifyContent: 'flex-end',
  },
  otherMessage: {
    justifyContent: 'flex-start',
  },
  avatarSmall: {
    width: 30,
    height: 30,
    borderRadius: 15,
    marginRight: 8,
  },
  messageBubble: {
    maxWidth: '75%',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
  },
  myMessageBubble: {
    backgroundColor: '#007AFF',
    borderBottomRightRadius: 4,
  },
  otherMessageBubble: {
    backgroundColor: 'white',
    borderBottomLeftRadius: 4,
  },
  messageText: {
    fontSize: 16,
    lineHeight: 20,
  },
  myMessageText: {
    color: 'white',
  },
  otherMessageText: {
    color: '#333',
  },
  timeText: {
    fontSize: 11,
    marginTop: 4,
  },
  myTimeText: {
    color: 'rgba(255, 255, 255, 0.7)',
  },
  otherTimeText: {
    color: '#999',
  },
  inputContainer: {
    flexDirection: 'row',
    padding: 16,
    backgroundColor: 'white',
    alignItems: 'flex-end',
    paddingBottom: Platform.OS === 'ios' ? 16 : 20,
    minHeight: 60,
  },
  textInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    maxHeight: 120,
    minHeight: 40,
    marginRight: 12,
    textAlignVertical: 'top',
  },
  sendButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: 60,
    minHeight: 40,
  },
  sendButtonDisabled: {
    backgroundColor: '#ccc',
  },
  sendButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default ChatWindow;
