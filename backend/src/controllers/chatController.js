const db = require('../config/database');

class ChatController {
  // Get or create a chat for a specific product between renter and owner
  static async getOrCreateChat(req, res) {
    try {
      const { productId } = req.params;
      const userId = req.user.id;

      // Get product details to determine owner
      const product = await db('products')
        .where({ id: productId })
        .select('id', 'owner_id', 'name')
        .first();

      if (!product) {
        return res.status(404).json({
          success: false,
          message: 'Product not found'
        });
      }

      // Determine if user is renter or owner
      let renterId, ownerId;
      if (product.owner_id === userId) {
        // User is the owner, need to get renter from rental request or parameter
        const { renterId: paramRenterId } = req.query;
        if (!paramRenterId) {
          return res.status(400).json({
            success: false,
            message: 'Renter ID required when owner initiates chat'
          });
        }
        renterId = paramRenterId;
        ownerId = userId;
      } else {
        // User is the renter
        renterId = userId;
        ownerId = product.owner_id;
      }

      // Check if chat already exists
      let chat = await db('chats')
        .where({
          product_id: productId,
          renter_id: renterId,
          owner_id: ownerId
        })
        .first();

      // Create chat if it doesn't exist
      if (!chat) {
        const [newChat] = await db('chats')
          .insert({
            product_id: productId,
            renter_id: renterId,
            owner_id: ownerId
          })
          .returning('*');
        chat = newChat;
      }

      // Get chat with user details
      const chatWithDetails = await db('chats')
        .leftJoin('users as renter', 'chats.renter_id', 'renter.id')
        .leftJoin('users as owner', 'chats.owner_id', 'owner.id')
        .leftJoin('products', 'chats.product_id', 'products.id')
        .where('chats.id', chat.id)
        .select(
          'chats.*',
          'renter.first_name as renter_first_name',
          'renter.last_name as renter_last_name',
          'renter.profile_image_url as renter_image',
          'owner.first_name as owner_first_name',
          'owner.last_name as owner_last_name',
          'owner.profile_image_url as owner_image',
          'products.name as product_name',
          'products.images as product_images'
        )
        .first();

      res.json({
        success: true,
        data: chatWithDetails
      });

    } catch (error) {
      console.error('Error getting/creating chat:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to get or create chat'
      });
    }
  }

  // Get chat messages
  static async getChatMessages(req, res) {
    try {
      const { chatId } = req.params;
      const { page = 1, limit = 50 } = req.query;
      const userId = req.user.id;
      const offset = (page - 1) * limit;

      // Verify user has access to this chat
      const chat = await db('chats')
        .where({ id: chatId })
        .where(function() {
          this.where('renter_id', userId).orWhere('owner_id', userId);
        })
        .first();

      if (!chat) {
        return res.status(404).json({
          success: false,
          message: 'Chat not found or access denied'
        });
      }

      // Get messages with sender details
      const messages = await db('chat_messages')
        .leftJoin('users', 'chat_messages.sender_id', 'users.id')
        .where('chat_messages.chat_id', chatId)
        .select(
          'chat_messages.*',
          'users.first_name as sender_first_name',
          'users.last_name as sender_last_name',
          'users.profile_image_url as sender_image'
        )
        .orderBy('chat_messages.created_at', 'desc')
        .limit(limit)
        .offset(offset);

      // Mark messages as read for the current user
      await db('chat_messages')
        .where('chat_id', chatId)
        .where('sender_id', '!=', userId)
        .where('is_read', false)
        .update({ 
          is_read: true, 
          read_at: new Date()
        });

      // Update unread count for current user
      const unreadField = chat.renter_id === userId ? 'unread_count_renter' : 'unread_count_owner';
      await db('chats')
        .where('id', chatId)
        .update({ [unreadField]: 0 });

      res.json({
        success: true,
        data: messages.reverse(), // Reverse to show oldest first
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          hasMore: messages.length === parseInt(limit)
        }
      });

    } catch (error) {
      console.error('Error getting chat messages:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to get chat messages'
      });
    }
  }

  // Send a message
  static async sendMessage(req, res) {
    try {
      const { chatId } = req.params;
      const { message, messageType = 'text' } = req.body;
      const userId = req.user.id;

      // Verify user has access to this chat
      const chat = await db('chats')
        .where({ id: chatId })
        .where(function() {
          this.where('renter_id', userId).orWhere('owner_id', userId);
        })
        .first();

      if (!chat) {
        return res.status(404).json({
          success: false,
          message: 'Chat not found or access denied'
        });
      }

      // Create message
      const [newMessage] = await db('chat_messages')
        .insert({
          chat_id: chatId,
          sender_id: userId,
          message,
          message_type: messageType
        })
        .returning('*');

      // Update chat's last message info
      const otherUserUnreadField = chat.renter_id === userId ? 'unread_count_owner' : 'unread_count_renter';
      await db('chats')
        .where('id', chatId)
        .update({
          last_message_at: new Date(),
          last_message_preview: message.substring(0, 100),
          last_message_by: userId,
          [otherUserUnreadField]: db.raw(`${otherUserUnreadField} + 1`)
        });

      // Get message with sender details
      const messageWithSender = await db('chat_messages')
        .leftJoin('users', 'chat_messages.sender_id', 'users.id')
        .where('chat_messages.id', newMessage.id)
        .select(
          'chat_messages.*',
          'users.first_name as sender_first_name',
          'users.last_name as sender_last_name',
          'users.profile_image_url as sender_image'
        )
        .first();

      res.status(201).json({
        success: true,
        data: messageWithSender,
        message: 'Message sent successfully'
      });

    } catch (error) {
      console.error('Error sending message:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to send message'
      });
    }
  }

  // Get user's chat list
  static async getUserChats(req, res) {
    try {
      const userId = req.user.id;
      const { page = 1, limit = 20 } = req.query;
      const offset = (page - 1) * limit;

      const chats = await db('chats')
        .leftJoin('users as renter', 'chats.renter_id', 'renter.id')
        .leftJoin('users as owner', 'chats.owner_id', 'owner.id')
        .leftJoin('products', 'chats.product_id', 'products.id')
        .leftJoin('users as last_sender', 'chats.last_message_by', 'last_sender.id')
        .where(function() {
          this.where('chats.renter_id', userId).orWhere('chats.owner_id', userId);
        })
        .select(
          'chats.*',
          'renter.first_name as renter_first_name',
          'renter.last_name as renter_last_name',
          'renter.profile_image_url as renter_image',
          'owner.first_name as owner_first_name',
          'owner.last_name as owner_last_name',
          'owner.profile_image_url as owner_image',
          'products.name as product_name',
          'products.images as product_images',
          'last_sender.first_name as last_sender_first_name'
        )
        .orderBy('chats.last_message_at', 'desc')
        .limit(limit)
        .offset(offset);

      res.json({
        success: true,
        data: chats,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          hasMore: chats.length === parseInt(limit)
        }
      });

    } catch (error) {
      console.error('Error getting user chats:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to get chats'
      });
    }
  }
}

module.exports = ChatController;
