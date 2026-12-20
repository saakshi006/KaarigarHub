const pool = require('../config/db');

const getAllProducts = async (req, res) => {
  try {
    let { category, min_price, max_price, state, rating, made_to_order, search, sort, page, limit } = req.query;
    page = parseInt(page) || 1;
    limit = parseInt(limit) || 12;
    const offset = (page - 1) * limit;

    let params = [];
    let whereClauses = ["p.status = 'active'"];

    if (category) {
      params.push(category);
      whereClauses.push(`p.category = $${params.length}`);
    }
    if (min_price) {
      params.push(min_price);
      whereClauses.push(`p.price >= $${params.length}`);
    }
    if (max_price) {
      params.push(max_price);
      whereClauses.push(`p.price <= $${params.length}`);
    }
    if (state) {
      params.push(state);
      whereClauses.push(`u.state = $${params.length}`);
    }
    if (rating) {
      params.push(rating);
      whereClauses.push(`p.rating_avg >= $${params.length}`);
    }
    if (made_to_order !== undefined) {
      params.push(made_to_order === 'true');
      whereClauses.push(`p.is_made_to_order = $${params.length}`);
    }
    if (search) {
      params.push(`%${search}%`);
      whereClauses.push(`(p.title ILIKE $${params.length} OR p.description ILIKE $${params.length})`);
    }

    let orderBy = "p.created_at DESC";
    if (sort === "price_low") orderBy = "p.price ASC";
    if (sort === "price_high") orderBy = "p.price DESC";
    if (sort === "popular") orderBy = "p.total_sold DESC";

    const whereString = whereClauses.join(' AND ');

    const countQuery = `
      SELECT COUNT(p.id) 
      FROM products p
      JOIN users u ON p.artisan_id = u.id
      WHERE ${whereString}
    `;
    const countResult = await pool.query(countQuery, params);
    const total = parseInt(countResult.rows[0].count);

    const dataQuery = `
      SELECT p.id, p.title, p.short_description, p.category, p.price, p.compare_price, 
             p.stock, p.is_made_to_order, p.rating_avg, p.rating_count, p.total_sold, 
             p.created_at,
             pi.image_url as primary_image,
             json_build_object('id', u.id, 'full_name', u.full_name, 'city', u.city, 'state', u.state) as artisan
      FROM products p
      JOIN users u ON p.artisan_id = u.id
      LEFT JOIN product_images pi ON p.id = pi.product_id AND pi.is_primary = true
      WHERE ${whereString}
      ORDER BY ${orderBy}
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;

    const dataResult = await pool.query(dataQuery, [...params, limit, offset]);

    res.status(200).json({
      products: dataResult.rows,
      total,
      page,
      totalPages: Math.ceil(total / limit)
    });
  } catch (err) {
    res.status(500).json({ error: "Server error", details: err.message });
  }
};

const getProductById = async (req, res) => {
  try {
    const { id } = req.params;

    const productQuery = `
      SELECT id, title, description, short_description, category, price, compare_price, 
             stock, is_made_to_order, production_days, materials, dimensions, weight_grams, 
             care_instructions, origin, status, rating_avg, rating_count, total_sold, created_at,
             artisan_id
      FROM products WHERE id = $1 AND status = 'active'
    `;
    const pResult = await pool.query(productQuery, [id]);
    if (pResult.rows.length === 0) {
      return res.status(404).json({ error: "Product not found" });
    }
    const product = pResult.rows[0];

    const imgResult = await pool.query(`SELECT id, image_url, is_primary, display_order FROM product_images WHERE product_id = $1 ORDER BY display_order`, [id]);
    product.images = imgResult.rows;

    const artisanResult = await pool.query(`
      SELECT u.id, u.full_name, u.city, u.state, u.profile_image,
             ap.craft_type, ap.experience_years, ap.bio, ap.response_rate, ap.total_sales
      FROM users u
      LEFT JOIN artisan_profiles ap ON u.id = ap.user_id
      WHERE u.id = $1
    `, [product.artisan_id]);
    product.artisan = artisanResult.rows[0];
    delete product.artisan_id;

    const reviewResult = await pool.query(`
      SELECT r.id, r.rating, r.review_text, r.created_at,
             json_build_object('full_name', u.full_name, 'city', u.city) as buyer
      FROM reviews r
      JOIN users u ON r.buyer_id = u.id
      WHERE r.product_id = $1
      ORDER BY r.created_at DESC
      LIMIT 5
    `, [id]);
    product.reviews = reviewResult.rows;

    res.status(200).json({ product });
  } catch (err) {
    res.status(500).json({ error: "Server error", details: err.message });
  }
};

const createProduct = async (req, res) => {
  try {
    const artisan_id = req.user.id;
    const { 
      title, description, short_description, category, price, compare_price, 
      stock, is_made_to_order, production_days, materials, dimensions, 
      weight_grams, care_instructions, origin 
    } = req.body;

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      
      const insertQuery = `
        INSERT INTO products (artisan_id, title, description, short_description, category, price, compare_price, stock, is_made_to_order, production_days, materials, dimensions, weight_grams, care_instructions, origin, status)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, 'draft')
        RETURNING *
      `;
      const values = [
        artisan_id, title, description, short_description, category, price, compare_price || null,
        stock || 0, is_made_to_order === true || is_made_to_order === 'true', production_days || null, materials || null,
        dimensions || null, weight_grams || null, care_instructions || null, origin || null
      ];

      const pResult = await client.query(insertQuery, values);
      const product = pResult.rows[0];
      product.images = [];

      if (req.files && req.files.length > 0) {
        for (let i = 0; i < req.files.length; i++) {
          const file = req.files[i];
          const image_url = '/uploads/products/' + file.filename;
          const is_primary = i === 0;
          
          const imgResult = await client.query(`
            INSERT INTO product_images (product_id, image_url, is_primary, display_order)
            VALUES ($1, $2, $3, $4) RETURNING id, image_url, is_primary, display_order
          `, [product.id, image_url, is_primary, i]);
          
          product.images.push(imgResult.rows[0]);
        }
      }

      await client.query('COMMIT');
      res.status(201).json({
        message: "Product created successfully",
        product
      });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    res.status(500).json({ error: "Server error", details: err.message });
  }
};

const updateProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const artisan_id = req.user.id;
    
    const verifyResult = await pool.query('SELECT artisan_id FROM products WHERE id = $1', [id]);
    if (verifyResult.rows.length === 0 || verifyResult.rows[0].artisan_id !== artisan_id) {
      return res.status(403).json({ error: "Not authorized" });
    }

    const { 
      title, description, short_description, category, price, compare_price, 
      stock, is_made_to_order, production_days, materials, dimensions, 
      weight_grams, care_instructions, origin 
    } = req.body;

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      
      const updateQuery = `
        UPDATE products SET 
          title = COALESCE($1, title), description = COALESCE($2, description), 
          short_description = COALESCE($3, short_description), category = COALESCE($4, category), 
          price = COALESCE($5, price), compare_price = COALESCE($6, compare_price), 
          stock = COALESCE($7, stock), is_made_to_order = COALESCE($8, is_made_to_order), 
          production_days = COALESCE($9, production_days), materials = COALESCE($10, materials), 
          dimensions = COALESCE($11, dimensions), weight_grams = COALESCE($12, weight_grams), 
          care_instructions = COALESCE($13, care_instructions), origin = COALESCE($14, origin)
        WHERE id = $15
        RETURNING *
      `;
      const values = [
        title, description, short_description, category, price, compare_price,
        stock, is_made_to_order, production_days, materials, dimensions,
        weight_grams, care_instructions, origin, id
      ];

      const pResult = await client.query(updateQuery, values);
      const product = pResult.rows[0];

      if (req.files && req.files.length > 0) {
        await client.query('DELETE FROM product_images WHERE product_id = $1', [id]);
        product.images = [];
        
        for (let i = 0; i < req.files.length; i++) {
          const file = req.files[i];
          const image_url = '/uploads/products/' + file.filename;
          const is_primary = i === 0;
          
          const imgResult = await client.query(`
            INSERT INTO product_images (product_id, image_url, is_primary, display_order)
            VALUES ($1, $2, $3, $4) RETURNING id, image_url, is_primary, display_order
          `, [id, image_url, is_primary, i]);
          
          product.images.push(imgResult.rows[0]);
        }
      }

      await client.query('COMMIT');
      
      if(!product.images) {
         const imgs = await pool.query('SELECT * FROM product_images WHERE product_id = $1', [id]);
         product.images = imgs.rows;
      }
      
      res.status(200).json({
        message: "Product updated successfully",
        product
      });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    res.status(500).json({ error: "Server error", details: err.message });
  }
};

const deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const artisan_id = req.user.id;
    
    const result = await pool.query('DELETE FROM products WHERE id = $1 AND artisan_id = $2 RETURNING id', [id, artisan_id]);
    
    if (result.rows.length === 0) {
      return res.status(403).json({ error: "Not authorized or product not found" });
    }
    
    res.status(200).json({ message: "Product deleted successfully" });
  } catch (err) {
    res.status(500).json({ error: "Server error", details: err.message });
  }
};

const updateProductStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const artisan_id = req.user.id;
    const { status } = req.body;
    
    if (!['draft', 'active', 'sold_out'].includes(status)) {
       return res.status(400).json({ error: "Invalid status value" });
    }

    const result = await pool.query(
      'UPDATE products SET status = $1 WHERE id = $2 AND artisan_id = $3 RETURNING status', 
      [status, id, artisan_id]
    );
    
    if (result.rows.length === 0) {
      return res.status(403).json({ error: "Not authorized or product not found" });
    }
    
    res.status(200).json({ message: "Status updated", status: result.rows[0].status });
  } catch (err) {
    res.status(500).json({ error: "Server error", details: err.message });
  }
};

const getArtisanProducts = async (req, res) => {
  try {
    const artisan_id = req.user.id;
    let { status, search, page, limit } = req.query;
    page = parseInt(page) || 1;
    limit = parseInt(limit) || 12;
    const offset = (page - 1) * limit;

    let params = [artisan_id];
    let whereClauses = ["p.artisan_id = $1"];

    if (status) {
      params.push(status);
      whereClauses.push(`p.status = $${params.length}`);
    }
    
    if (search) {
      params.push(`%${search}%`);
      whereClauses.push(`(p.title ILIKE $${params.length})`);
    }

    const whereString = whereClauses.join(' AND ');

    const countQuery = `SELECT COUNT(p.id) FROM products p WHERE ${whereString}`;
    const countResult = await pool.query(countQuery, params);
    const total = parseInt(countResult.rows[0].count);

    const dataQuery = `
      SELECT p.id, p.title, p.description, p.short_description, p.category,
             p.price, p.compare_price, p.stock, p.status, p.is_made_to_order,
             p.production_days, p.materials, p.dimensions, p.weight_grams,
             p.care_instructions, p.origin, p.created_at,
             pi.image_url as primary_image,
             (SELECT COUNT(*) FROM product_images WHERE product_id = p.id) as image_count
      FROM products p
      LEFT JOIN product_images pi ON p.id = pi.product_id AND pi.is_primary = true
      WHERE ${whereString}
      ORDER BY p.created_at DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;

    const dataResult = await pool.query(dataQuery, [...params, limit, offset]);

    res.status(200).json({
      products: dataResult.rows,
      total,
      page,
      totalPages: Math.ceil(total / limit)
    });
  } catch (err) {
    res.status(500).json({ error: "Server error", details: err.message });
  }
};

const toggleWishlist = async (req, res) => {
  try {
    const user_id = req.user.id;
    const { id: product_id } = req.params;
    
    const check = await pool.query('SELECT * FROM wishlist WHERE user_id = $1 AND product_id = $2', [user_id, product_id]);
    
    if (check.rows.length > 0) {
       await pool.query('DELETE FROM wishlist WHERE user_id = $1 AND product_id = $2', [user_id, product_id]);
       return res.status(200).json({ wishlisted: false });
    } else {
       await pool.query('INSERT INTO wishlist (user_id, product_id) VALUES ($1, $2)', [user_id, product_id]);
       return res.status(200).json({ wishlisted: true });
    }
  } catch (err) {
    res.status(500).json({ error: "Server error", details: err.message });
  }
};

const getWishlist = async (req, res) => {
  try {
    const user_id = req.user.id;
    const query = `
      SELECT p.id, p.title, p.price, pi.image_url as primary_image
      FROM wishlist w
      JOIN products p ON w.product_id = p.id
      LEFT JOIN product_images pi ON p.id = pi.product_id AND pi.is_primary = true
      WHERE w.user_id = $1
      ORDER BY w.created_at DESC
    `;
    const result = await pool.query(query, [user_id]);
    res.status(200).json({ wishlist: result.rows });
  } catch (err) {
    res.status(500).json({ error: "Server error", details: err.message });
  }
};

const addReview = async (req, res) => {
  try {
    const buyer_id = req.user.id;
    const { id: product_id } = req.params;
    const { rating, review_text } = req.body;

    const orderCheck = await pool.query(`
      SELECT oi.id, o.id as order_id FROM order_items oi
      JOIN orders o ON oi.order_id = o.id
      WHERE o.buyer_id = $1 AND oi.product_id = $2 AND o.status = 'delivered'
      LIMIT 1
    `, [buyer_id, product_id]);

    if (orderCheck.rows.length === 0) {
      return res.status(403).json({ error: "You can only review products you purchased" });
    }

    const reviewCheck = await pool.query('SELECT id FROM reviews WHERE buyer_id = $1 AND product_id = $2', [buyer_id, product_id]);
    if (reviewCheck.rows.length > 0) {
      return res.status(400).json({ error: "You have already reviewed this product" });
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const order_id = orderCheck.rows[0].order_id;
      
      const insertRev = `
        INSERT INTO reviews (product_id, buyer_id, order_id, rating, review_text) 
        VALUES ($1, $2, $3, $4, $5) RETURNING *
      `;
      const revRes = await client.query(insertRev, [product_id, buyer_id, order_id, rating, review_text]);
      
      await client.query(`
        UPDATE products 
        SET rating_count = rating_count + 1,
            rating_avg = (
              SELECT AVG(rating)::numeric(3,2) FROM reviews WHERE product_id = $1
            )
        WHERE id = $1
      `, [product_id]);

      await client.query('COMMIT');
      res.status(201).json({ message: "Review added", review: revRes.rows[0] });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    res.status(500).json({ error: "Server error", details: err.message });
  }
};

module.exports = {
  getAllProducts, getProductById, createProduct, updateProduct, deleteProduct,
  updateProductStatus, getArtisanProducts, toggleWishlist, getWishlist, addReview
};
