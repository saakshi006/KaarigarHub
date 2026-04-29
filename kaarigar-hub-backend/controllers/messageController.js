const pool = require('../config/db');

// HELPER FUNCTION
const generateConversationId = (userId1, userId2) => {
  const id1 = parseInt(userId1);
  const id2 = parseInt(userId2);
  return id1 < id2 ? `${id1}_${id2}` : `${id2}_${id1}`;
};

// FUNCTION 1 — getConversations
const getConversations = async (req, res) => {
  try {
    const user_id = req.user.id;

    // Get unique conversations where user is a participant
    const convRes = await pool.query(`
      SELECT m.conversation_id, MAX(m.created_at) as last_activity
      FROM messages m
      WHERE m.sender_id = $1 OR m.receiver_id = $1
      GROUP BY m.conversation_id
      ORDER BY last_activity DESC
    `, [user_id]);

    const conversations = [];

    for (const row of convRes.rows) {
      const conv_id = row.conversation_id;
      
      const lastMsgRes = await pool.query(`
        SELECT * FROM messages 
        WHERE conversation_id = $1 
        ORDER BY created_at DESC LIMIT 1
      `, [conv_id]);
      
      const lastMsg = lastMsgRes.rows[0];

      const other_user_id = lastMsg.sender_id === user_id ? lastMsg.receiver_id : lastMsg.sender_id;

      const userRes = await pool.query('SELECT id, full_name, profile_image, role FROM users WHERE id = $1', [other_user_id]);
      const other_user = userRes.rows[0];

      let product = null;
      if (lastMsg.product_id) {
        const prodRes = await pool.query(`
          SELECT p.id, p.title, pi.image_url as primary_image
          FROM products p
          LEFT JOIN product_images pi ON p.id = pi.product_id AND pi.is_primary = true
          WHERE p.id = $1
        `, [lastMsg.product_id]);
        if (prodRes.rows.length > 0) {
          product = prodRes.rows[0];
        }
      }

      const unreadRes = await pool.query(`
        SELECT COUNT(*) FROM messages 
        WHERE conversation_id = $1 AND receiver_id = $2 AND is_read = false
      `, [conv_id, user_id]);

      conversations.push({
        conversation_id: conv_id,
        other_user,
        product,
        last_message: {
          text: lastMsg.message_text,
          created_at: lastMsg.created_at,
          is_mine: lastMsg.sender_id === user_id
        },
        unread_count: parseInt(unreadRes.rows[0].count)
      });
    }

    res.status(200).json({ conversations });

  } catch (err) {
    res.status(500).json({ error: "Server error", details: err.message });
  }
};

// FUNCTION 2 — getMessages
const getMessages = async (req, res) => {
  try {
    const { conversation_id } = req.params;
    const user_id = req.user.id;
    let { page, limit } = req.query;
    page = parseInt(page) || 1;
    limit = parseInt(limit) || 50;
    const offset = (page - 1) * limit;

    const ids = conversation_id.split('_');
    if (!ids.includes(user_id.toString())) {
      return res.status(403).json({ error: "Not authorized" });
    }

    await pool.query(`
      UPDATE messages 
      SET is_read = true 
      WHERE conversation_id = $1 AND receiver_id = $2 AND is_read = false
    `, [conversation_id, user_id]);

    const countRes = await pool.query('SELECT COUNT(*) FROM messages WHERE conversation_id = $1', [conversation_id]);
    const total = parseInt(countRes.rows[0].count);

    const msgRes = await pool.query(`
      SELECT m.*, u.full_name as sender_name, u.profile_image as sender_image
      FROM messages m
      JOIN users u ON m.sender_id = u.id
      WHERE m.conversation_id = $1
      ORDER BY m.created_at ASC
      LIMIT $2 OFFSET $3
    `, [conversation_id, limit, offset]);

    const messages = msgRes.rows.map(m => ({
      id: m.id,
      conversation_id: m.conversation_id,
      sender_id: m.sender_id,
      receiver_id: m.receiver_id,
      message_text: m.message_text,
      is_read: m.is_read,
      created_at: m.created_at,
      sender: {
        id: m.sender_id,
        full_name: m.sender_name,
        profile_image: m.sender_image
      },
      is_mine: m.sender_id === user_id
    }));

    let product = null;
    const prodCheck = await pool.query('SELECT product_id FROM messages WHERE conversation_id = $1 AND product_id IS NOT NULL ORDER BY created_at DESC LIMIT 1', [conversation_id]);
    if (prodCheck.rows.length > 0) {
      const prodRes = await pool.query(`
        SELECT p.id, p.title, pi.image_url as primary_image
        FROM products p
        LEFT JOIN product_images pi ON p.id = pi.product_id AND pi.is_primary = true
        WHERE p.id = $1
      `, [prodCheck.rows[0].product_id]);
      if (prodRes.rows.length > 0) {
        product = prodRes.rows[0];
      }
    }

    res.status(200).json({
      messages,
      total,
      page,
      product
    });

  } catch (err) {
    res.status(500).json({ error: "Server error", details: err.message });
  }
};

// FUNCTION 3 — sendMessage
const sendMessage = async (req, res) => {
  try {
    const sender_id = req.user.id;
    const { receiver_id, message_text, product_id } = req.body;

    if (!message_text || message_text.trim() === '') {
      return res.status(400).json({ error: "Message text cannot be empty" });
    }

    if (parseInt(receiver_id) === parseInt(sender_id)) {
      return res.status(400).json({ error: "Cannot send message to yourself" });
    }

    const recRes = await pool.query('SELECT id FROM users WHERE id = $1', [receiver_id]);
    if (recRes.rows.length === 0) {
      return res.status(404).json({ error: "Recipient not found" });
    }

    const conversation_id = generateConversationId(sender_id, receiver_id);

    const mRes = await pool.query(`
      INSERT INTO messages (conversation_id, sender_id, receiver_id, message_text, product_id, is_read)
      VALUES ($1, $2, $3, $4, $5, false)
      RETURNING *
    `, [conversation_id, sender_id, receiver_id, message_text, product_id || null]);
    
    const insertedMessage = mRes.rows[0];

    const senderRes = await pool.query('SELECT full_name, profile_image FROM users WHERE id = $1', [sender_id]);
    
    const message = {
      ...insertedMessage,
      sender: {
        id: sender_id,
        full_name: senderRes.rows[0].full_name,
        profile_image: senderRes.rows[0].profile_image
      },
      is_mine: true
    };

    req.app.get('io').to(conversation_id).emit('receive_message', message);

    res.status(201).json({ message });

  } catch (err) {
    res.status(500).json({ error: "Server error", details: err.message });
  }
};

// FUNCTION 4 — markAsRead
const markAsRead = async (req, res) => {
  try {
    const { conversation_id } = req.params;
    const user_id = req.user.id;

    const upRes = await pool.query(`
      UPDATE messages 
      SET is_read = true 
      WHERE conversation_id = $1 AND receiver_id = $2 AND is_read = false
    `, [conversation_id, user_id]);

    res.status(200).json({
      message: "Messages marked as read",
      updated_count: upRes.rowCount
    });

  } catch (err) {
    res.status(500).json({ error: "Server error", details: err.message });
  }
};

// FUNCTION 5 — getUnreadCount
const getUnreadCount = async (req, res) => {
  try {
    const user_id = req.user.id;

    const cRes = await pool.query('SELECT COUNT(*) FROM messages WHERE receiver_id = $1 AND is_read = false', [user_id]);
    
    res.status(200).json({
      unread_count: parseInt(cRes.rows[0].count)
    });

  } catch (err) {
    res.status(500).json({ error: "Server error", details: err.message });
  }
};

// FUNCTION 6 — deleteMessage
const deleteMessage = async (req, res) => {
  try {
    const { message_id } = req.params;
    const user_id = req.user.id;

    const checkRes = await pool.query('SELECT sender_id FROM messages WHERE id = $1', [message_id]);
    
    if (checkRes.rows.length === 0) {
      return res.status(404).json({ error: "Message not found" });
    }

    if (checkRes.rows[0].sender_id !== user_id) {
      return res.status(403).json({ error: "Not authorized" });
    }

    await pool.query('DELETE FROM messages WHERE id = $1', [message_id]);

    res.status(200).json({ message: "Message deleted" });

  } catch (err) {
    res.status(500).json({ error: "Server error", details: err.message });
  }
};

module.exports = {
  getConversations, getMessages, sendMessage, markAsRead, getUnreadCount, deleteMessage
};
