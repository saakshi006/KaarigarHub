const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const {
  getConversations,
  getMessages,
  sendMessage,
  markAsRead,
  getUnreadCount,
  deleteMessage
} = require('../controllers/messageController');

router.get('/conversations', protect, getConversations);
router.get('/conversations/:conversation_id', protect, getMessages);
router.post('/send', protect, sendMessage);
router.patch('/conversations/:conversation_id/read', protect, markAsRead);
router.get('/unread-count', protect, getUnreadCount);
router.delete('/:message_id', protect, deleteMessage);

module.exports = router;
