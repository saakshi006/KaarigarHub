const pool = require('../config/db');

const getArtisanById = async (req, res) => {
  try {
    const { id } = req.params;
    const artisanResult = await pool.query(`
      SELECT u.id, u.full_name, COALESCE(u.city, ap.village) AS city, u.state, u.profile_image,
             ap.craft_type, ap.experience_years, ap.bio, ap.village,
             ap.languages, ap.response_rate, ap.total_sales, ap.cover_image
      FROM users u
      JOIN artisan_profiles ap ON ap.user_id = u.id
      WHERE u.id = $1 AND u.role = 'artisan'
    `, [id]);

    if (artisanResult.rows.length === 0) {
      return res.status(404).json({ error: 'Artisan not found' });
    }

    const productsResult = await pool.query(`
      SELECT p.id, p.title, p.short_description, p.category, p.price,
             p.stock, p.is_made_to_order, p.rating_avg, p.rating_count,
             pi.image_url AS primary_image
      FROM products p
      LEFT JOIN product_images pi ON p.id = pi.product_id AND pi.is_primary = true
      WHERE p.artisan_id = $1 AND p.status = 'active'
      ORDER BY p.created_at DESC
    `, [id]);

    const followResult = req.user
      ? await pool.query(
        'SELECT 1 FROM followers WHERE follower_id = $1 AND artisan_id = $2',
        [req.user.id, id]
      )
      : { rows: [] };

    res.status(200).json({
      artisan: {
        ...artisanResult.rows[0],
        is_following: followResult.rows.length > 0
      },
      products: productsResult.rows
    });
  } catch (err) {
    res.status(500).json({ error: 'Server error', details: err.message });
  }
};

const toggleFollow = async (req, res) => {
  try {
    const artisanId = parseInt(req.params.id, 10);
    if (!Number.isInteger(artisanId) || artisanId === req.user.id) {
      return res.status(400).json({ error: 'Invalid artisan ID' });
    }

    const artisanResult = await pool.query(
      "SELECT id FROM users WHERE id = $1 AND role = 'artisan'",
      [artisanId]
    );
    if (artisanResult.rows.length === 0) {
      return res.status(404).json({ error: 'Artisan not found' });
    }

    const existing = await pool.query(
      'DELETE FROM followers WHERE follower_id = $1 AND artisan_id = $2 RETURNING id',
      [req.user.id, artisanId]
    );
    if (existing.rows.length > 0) {
      return res.status(200).json({ following: false });
    }

    await pool.query(
      'INSERT INTO followers (follower_id, artisan_id) VALUES ($1, $2)',
      [req.user.id, artisanId]
    );
    res.status(200).json({ following: true });
  } catch (err) {
    res.status(500).json({ error: 'Server error', details: err.message });
  }
};

module.exports = { getArtisanById, toggleFollow };
