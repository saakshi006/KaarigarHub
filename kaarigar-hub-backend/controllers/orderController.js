const pool = require('../config/db');

const placeOrder = async (req, res) => {
  const buyer_id = req.user.id;
  const { 
    items, payment_method, delivery_type, delivery_name, delivery_phone, 
    delivery_address1, delivery_address2, delivery_city, delivery_state, 
    delivery_pincode, coupon_code 
  } = req.body;

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: "No items in order" });
  }
  if (items.some(item =>
    !item ||
    !Number.isInteger(Number(item.product_id)) ||
    Number(item.product_id) <= 0 ||
    !Number.isInteger(Number(item.quantity)) ||
    Number(item.quantity) <= 0 ||
    Number(item.quantity) > 99
  )) {
    return res.status(400).json({ error: "Each item must have a valid product ID and quantity between 1 and 99" });
  }
  const productIds = items.map(item => Number(item.product_id));
  if (new Set(productIds).size !== productIds.length) {
    return res.status(400).json({ error: "Each product may only appear once in an order" });
  }
  const requiredAddressFields = [delivery_name, delivery_address1, delivery_city, delivery_state];
  if (
    requiredAddressFields.some(value => typeof value !== 'string' || !value.trim()) ||
    !/^\d{10,15}$/.test(String(delivery_phone || '')) ||
    !/^\d{6}$/.test(String(delivery_pincode || ''))
  ) {
    return res.status(400).json({ error: "A valid delivery name, address, phone, city, state, and 6-digit pincode are required" });
  }
  if (payment_method !== 'COD') {
    return res.status(400).json({ error: "Only Cash on Delivery is available in this demo" });
  }
  if (!['standard', 'express'].includes(delivery_type)) {
    return res.status(400).json({ error: "Invalid delivery option" });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    let subtotal = 0;
    const orderItemsProcessed = [];

    for (const item of items) {
      const productId = Number(item.product_id);
      const quantity = Number(item.quantity);
      const pRes = await client.query('SELECT id, title, price, stock, artisan_id, status FROM products WHERE id = $1 FOR UPDATE', [productId]);
      if (pRes.rows.length === 0) {
        throw new Error(`Product not found: ${item.product_id}`);
      }
      const product = pRes.rows[0];
      
      if (product.status !== 'active') {
        throw new Error(`Product not available: ${product.title}`);
      }
      if (product.stock < quantity) {
        throw new Error(`Insufficient stock: ${product.title}`);
      }

      const itemTotal = parseFloat(product.price) * quantity;
      subtotal += itemTotal;

      const artisanRes = await client.query('SELECT full_name FROM users WHERE id = $1', [product.artisan_id]);
      
      orderItemsProcessed.push({
        ...item,
        product_id: productId,
        quantity,
        artisan_id: product.artisan_id,
        price_at_purchase: product.price,
        title: product.title,
        artisan_name: artisanRes.rows[0]?.full_name || 'Unknown'
      });
    }

    let delivery_charge = subtotal >= 500 ? 0 : 99;
    if (delivery_type === 'express') delivery_charge += 150;

    let coupon_discount = 0;
    if (coupon_code === "KAARIGAR10") {
      coupon_discount = subtotal * 0.10;
    }

    const total_amount = subtotal + delivery_charge - coupon_discount;

    const today = new Date();
    const estDate = new Date();
    estDate.setDate(today.getDate() + (delivery_type === 'express' ? 3 : 7));
    
    const order_number = "KH" + Date.now();

    const insertOrderQuery = `
      INSERT INTO orders (
        order_number, buyer_id, total_amount, delivery_charge, coupon_discount, 
        payment_method, delivery_type, estimated_delivery, 
        delivery_name, delivery_phone, delivery_address1, delivery_address2, 
        delivery_city, delivery_state, delivery_pincode, status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, 'pending')
      RETURNING *
    `;
    const orderRes = await client.query(insertOrderQuery, [
      order_number, buyer_id, total_amount, delivery_charge, coupon_discount,
      payment_method, delivery_type, estDate, delivery_name, delivery_phone,
      delivery_address1, delivery_address2, delivery_city, delivery_state, delivery_pincode
    ]);
    const order = orderRes.rows[0];

    order.items = [];

    for (const item of orderItemsProcessed) {
      await client.query(`
        INSERT INTO order_items (order_id, product_id, artisan_id, quantity, price_at_purchase, status)
        VALUES ($1, $2, $3, $4, $5, 'pending')
      `, [order.id, item.product_id, item.artisan_id, item.quantity, item.price_at_purchase]);

      await client.query('UPDATE products SET stock = stock - $1, total_sold = total_sold + $1 WHERE id = $2', [item.quantity, item.product_id]);

      order.items.push({
        product_id: item.product_id,
        title: item.title,
        quantity: item.quantity,
        price_at_purchase: item.price_at_purchase,
        artisan_name: item.artisan_name
      });
    }

    await client.query('COMMIT');

    res.status(201).json({
      message: "Order placed successfully",
      order
    });

  } catch (err) {
    await client.query('ROLLBACK');
    if (err.message.includes('Product not available') || err.message.includes('Insufficient stock') || err.message.includes('Product not found')) {
       return res.status(400).json({ error: err.message });
    }
    res.status(500).json({ error: "Server error", details: err.message });
  } finally {
    client.release();
  }
};

const getBuyerOrders = async (req, res) => {
  try {
    const buyer_id = req.user.id;
    let { status, page, limit } = req.query;
    page = parseInt(page) || 1;
    limit = parseInt(limit) || 10;
    const offset = (page - 1) * limit;

    let params = [buyer_id];
    let whereQuery = "buyer_id = $1";
    if (status) {
      params.push(status);
      whereQuery += ` AND status = $${params.length}`;
    }

    const countRes = await pool.query(`SELECT COUNT(*) FROM orders WHERE ${whereQuery}`, params);
    const total = parseInt(countRes.rows[0].count);

    const ordersRes = await pool.query(`
      SELECT id, order_number, total_amount, status, payment_method, estimated_delivery, created_at
      FROM orders
      WHERE ${whereQuery}
      ORDER BY created_at DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `, [...params, limit, offset]);

    const orders = ordersRes.rows;

    for (let order of orders) {
      const itemsRes = await pool.query(`
        SELECT pi.image_url as first_item_image, p.title as first_item_title
        FROM order_items oi
        JOIN products p ON oi.product_id = p.id
        LEFT JOIN product_images pi ON p.id = pi.product_id AND pi.is_primary = true
        WHERE oi.order_id = $1
        LIMIT 1
      `, [order.id]);
      
      const countItemRes = await pool.query('SELECT SUM(quantity) as items_count FROM order_items WHERE order_id = $1', [order.id]);

      order.items_count = parseInt(countItemRes.rows[0].items_count || 0);
      order.first_item_image = itemsRes.rows[0]?.first_item_image || null;
      order.first_item_title = itemsRes.rows[0]?.first_item_title || 'Unknown item';
    }

    res.status(200).json({
      orders,
      total,
      page,
      totalPages: Math.ceil(total / limit)
    });
  } catch (err) {
    res.status(500).json({ error: "Server error", details: err.message });
  }
};

const getOrderById = async (req, res) => {
  try {
    const order_id = req.params.id;
    const user_id = req.user.id;

    const orderRes = await pool.query('SELECT * FROM orders WHERE id = $1', [order_id]);
    if (orderRes.rows.length === 0) return res.status(404).json({ error: "Order not found" });
    
    const o = orderRes.rows[0];

    const artisanCheck = await pool.query('SELECT id FROM order_items WHERE order_id = $1 AND artisan_id = $2 LIMIT 1', [order_id, user_id]);

    if (o.buyer_id !== user_id && artisanCheck.rows.length === 0) {
      return res.status(403).json({ error: "Not authorized" });
    }

    const itemsRes = await pool.query('SELECT SUM(quantity * price_at_purchase) as subtotal FROM order_items WHERE order_id = $1', [order_id]);
    
    const order = {
      id: o.id,
      order_number: o.order_number,
      total_amount: o.total_amount,
      subtotal: parseFloat(itemsRes.rows[0].subtotal || 0),
      delivery_charge: o.delivery_charge,
      coupon_discount: o.coupon_discount,
      payment_method: o.payment_method,
      payment_status: o.payment_status,
      delivery_type: o.delivery_type,
      estimated_delivery: o.estimated_delivery,
      status: o.status,
      created_at: o.created_at,
      delivery_address: {
        name: o.delivery_name,
        phone: o.delivery_phone,
        address1: o.delivery_address1,
        address2: o.delivery_address2,
        city: o.delivery_city,
        state: o.delivery_state,
        pincode: o.delivery_pincode
      },
      items: []
    };

    const oItems = await pool.query(`
      SELECT oi.id, oi.quantity, oi.price_at_purchase, oi.status,
             p.id as pid, p.title as ptitle,
             pi.image_url as pimage,
             u.id as uid, u.full_name as uname, u.city as ucity, u.state as ustate
      FROM order_items oi
      JOIN products p ON oi.product_id = p.id
      JOIN users u ON oi.artisan_id = u.id
      LEFT JOIN product_images pi ON p.id = pi.product_id AND pi.is_primary = true
      WHERE oi.order_id = $1
    `, [order_id]);

    for (const r of oItems.rows) {
      order.items.push({
        id: r.id,
        quantity: r.quantity,
        price_at_purchase: r.price_at_purchase,
        status: r.status,
        product: { id: r.pid, title: r.ptitle, primary_image: r.pimage },
        artisan: { id: r.uid, full_name: r.uname, city: r.ucity, state: r.ustate }
      });
    }

    res.status(200).json({ order });
  } catch (err) {
    res.status(500).json({ error: "Server error", details: err.message });
  }
};

const updateOrderStatus = async (req, res) => {
  try {
    const order_item_id = req.params.id;
    const { status } = req.body;
    const artisan_id = req.user.id;

    if (!['pending', 'processing', 'shipped', 'delivered'].includes(status)) {
       return res.status(400).json({ error: "Invalid status value" });
    }

    const oiRes = await pool.query('SELECT order_id FROM order_items WHERE id = $1 AND artisan_id = $2', [order_item_id, artisan_id]);
    if (oiRes.rows.length === 0) {
      return res.status(403).json({ error: "Not authorized" });
    }
    const order_id = oiRes.rows[0].order_id;

    await pool.query('UPDATE order_items SET status = $1 WHERE id = $2', [status, order_item_id]);

    const allItems = await pool.query('SELECT status FROM order_items WHERE order_id = $1', [order_id]);
    
    let orderStatus = 'pending';
    let allDelivered = true;
    let anyShipped = false;
    let anyProcessing = false;

    for (const item of allItems.rows) {
      if (item.status !== 'delivered') allDelivered = false;
      if (item.status === 'shipped') anyShipped = true;
      if (item.status === 'processing') anyProcessing = true;
    }

    if (allDelivered) orderStatus = 'delivered';
    else if (anyShipped) orderStatus = 'shipped';
    else if (anyProcessing) orderStatus = 'processing';

    await pool.query('UPDATE orders SET status = $1 WHERE id = $2', [orderStatus, order_id]);

    res.status(200).json({
      message: "Order status updated",
      order_item_id: parseInt(order_item_id),
      new_status: status
    });
  } catch (err) {
    res.status(500).json({ error: "Server error", details: err.message });
  }
};

const getArtisanOrders = async (req, res) => {
  try {
    const artisan_id = req.user.id;
    let { status, page, limit } = req.query;
    page = parseInt(page) || 1;
    limit = parseInt(limit) || 10;
    const offset = (page - 1) * limit;

    let params = [artisan_id];
    let whereQuery = "oi.artisan_id = $1";
    if (status) {
      params.push(status);
      whereQuery += ` AND oi.status = $${params.length}`;
    }

    const countRes = await pool.query(`SELECT COUNT(*) FROM order_items oi WHERE ${whereQuery}`, params);
    const total = parseInt(countRes.rows[0].count);

    const itemsQuery = `
      SELECT oi.id as order_item_id, oi.quantity, oi.price_at_purchase, oi.status, 
             o.order_number, o.created_at as order_date, o.delivery_city, o.delivery_state, o.delivery_pincode,
             p.id as product_id, p.title as product_title, pi.image_url as primary_image,
             u.id as buyer_id, u.full_name as buyer_name, u.city as buyer_city
      FROM order_items oi
      JOIN orders o ON oi.order_id = o.id
      JOIN products p ON oi.product_id = p.id
      JOIN users u ON o.buyer_id = u.id
      LEFT JOIN product_images pi ON p.id = pi.product_id AND pi.is_primary = true
      WHERE ${whereQuery}
      ORDER BY o.created_at DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;

    const itemsRes = await pool.query(itemsQuery, [...params, limit, offset]);

    const orders = itemsRes.rows.map(r => ({
      order_item_id: r.order_item_id,
      order_number: r.order_number,
      order_date: r.order_date,
      product: { id: r.product_id, title: r.product_title, primary_image: r.primary_image },
      buyer: { id: r.buyer_id, full_name: r.buyer_name, city: r.buyer_city },
      quantity: r.quantity,
      price_at_purchase: r.price_at_purchase,
      item_total: parseFloat(r.quantity * r.price_at_purchase),
      status: r.status,
      delivery_address: { city: r.delivery_city, state: r.delivery_state, pincode: r.delivery_pincode }
    }));

    res.status(200).json({
      orders,
      total,
      page,
      totalPages: Math.ceil(total / limit)
    });
  } catch (err) {
    res.status(500).json({ error: "Server error", details: err.message });
  }
};

const cancelOrder = async (req, res) => {
  try {
    const order_id = req.params.id;
    const buyer_id = req.user.id;

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      
      const orderRes = await client.query('SELECT status FROM orders WHERE id = $1 AND buyer_id = $2 FOR UPDATE', [order_id, buyer_id]);
      
      if (orderRes.rows.length === 0) {
        throw new Error("Order not found or not authorized");
      }

      if (orderRes.rows[0].status !== 'pending') {
        return res.status(400).json({ error: "Order cannot be cancelled at this stage" });
      }

      await client.query("UPDATE orders SET status = 'cancelled' WHERE id = $1", [order_id]);
      
      const itemsRes = await client.query("UPDATE order_items SET status = 'cancelled' WHERE order_id = $1 RETURNING product_id, quantity", [order_id]);

      for (const item of itemsRes.rows) {
        await client.query('UPDATE products SET stock = stock + $1, total_sold = total_sold - $1 WHERE id = $2', [item.quantity, item.product_id]);
      }

      await client.query('COMMIT');
      res.status(200).json({ message: "Order cancelled successfully" });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    if(err.message === "Order not found or not authorized") {
        return res.status(403).json({ error: "Not authorized" });
    }
    res.status(500).json({ error: "Server error", details: err.message });
  }
};

const getDashboardStats = async (req, res) => {
  try {
    const artisan_id = req.user.id;

    const earningsRes = await pool.query(`
      SELECT SUM(quantity * price_at_purchase) as total 
      FROM order_items 
      WHERE artisan_id = $1 AND status != 'cancelled'
    `, [artisan_id]);
    const total_earnings = parseFloat(earningsRes.rows[0].total || 0);

    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0,0,0,0);
    const monthRes = await pool.query(`
      SELECT COUNT(*) as count FROM order_items oi
      JOIN orders o ON oi.order_id = o.id
      WHERE oi.artisan_id = $1 AND o.created_at >= $2
    `, [artisan_id, monthStart]);
    const orders_this_month = parseInt(monthRes.rows[0].count);

    const activeRes = await pool.query("SELECT COUNT(*) FROM products WHERE artisan_id = $1 AND status = 'active'", [artisan_id]);
    const active_listings = parseInt(activeRes.rows[0].count);

    const soldRes = await pool.query("SELECT SUM(quantity) as total FROM order_items WHERE artisan_id = $1 AND status = 'delivered'", [artisan_id]);
    const total_sold = parseInt(soldRes.rows[0].total || 0);

    const monthlyEarningsRes = await pool.query(`
      SELECT to_char(o.created_at, 'Mon YYYY') as month, 
             SUM(oi.quantity * oi.price_at_purchase) as earnings,
             date_trunc('month', o.created_at) as sort_date
      FROM order_items oi
      JOIN orders o ON oi.order_id = o.id
      WHERE oi.artisan_id = $1 AND oi.status != 'cancelled'
        AND o.created_at >= NOW() - INTERVAL '6 months'
      GROUP BY month, sort_date
      ORDER BY sort_date ASC
    `, [artisan_id]);
    
    const monthly_earnings = monthlyEarningsRes.rows.map(r => ({
      month: r.month,
      earnings: parseFloat(r.earnings)
    }));

    const recentRes = await pool.query(`
      SELECT oi.id, oi.quantity, oi.price_at_purchase, oi.status,
             p.title, pi.image_url, 
             u.full_name as buyer_name, o.created_at as order_date
      FROM order_items oi
      JOIN orders o ON oi.order_id = o.id
      JOIN products p ON oi.product_id = p.id
      JOIN users u ON o.buyer_id = u.id
      LEFT JOIN product_images pi ON p.id = pi.product_id AND pi.is_primary = true
      WHERE oi.artisan_id = $1
      ORDER BY o.created_at DESC
      LIMIT 5
    `, [artisan_id]);

    const recent_orders = recentRes.rows;

    res.status(200).json({
      stats: {
        total_earnings,
        orders_this_month,
        active_listings,
        total_sold,
        monthly_earnings,
        recent_orders
      }
    });

  } catch (err) {
    res.status(500).json({ error: "Server error", details: err.message });
  }
};

module.exports = {
  placeOrder, getBuyerOrders, getOrderById, updateOrderStatus,
  getArtisanOrders, cancelOrder, getDashboardStats
};
