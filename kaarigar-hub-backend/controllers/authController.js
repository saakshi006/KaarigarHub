const pool = require('../config/db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const registerBuyer = async (req, res) => {
  const { full_name, email, password, city, state, phone } = req.body;

  try {
    const userExists = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    if (userExists.rows.length > 0) {
      return res.status(400).json({ error: "Email already registered" });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser = await pool.query(
      `INSERT INTO users (full_name, email, password, role, city, state, phone) 
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id, full_name, email, role, city, state`,
      [full_name, email, hashedPassword, 'buyer', city, state, phone]
    );

    const user = newUser.rows[0];

    const token = jwt.sign(
      { id: user.id, email: user.email, role: 'buyer' },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN }
    );

    res.status(201).json({
      message: "Account created successfully",
      token,
      user: {
        id: user.id,
        full_name: user.full_name,
        email: user.email,
        role: user.role,
        city: user.city,
        state: user.state
      }
    });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const registerArtisan = async (req, res) => {
  const { full_name, email, password, phone, craft_type, village, state, whatsapp, bio, languages } = req.body;

  try {
    const userExists = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    if (userExists.rows.length > 0) {
      return res.status(400).json({ error: "Email already registered" });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const newUser = await client.query(
        `INSERT INTO users (full_name, email, password, role, state, phone) 
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, full_name, email, role, state`,
        [full_name, email, hashedPassword, 'artisan', state, phone]
      );
      
      const user = newUser.rows[0];

      await client.query(
        `INSERT INTO artisan_profiles (user_id, craft_type, village, whatsapp, bio, languages) 
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [user.id, craft_type, village, whatsapp, bio, languages]
      );

      await client.query('COMMIT');

      const token = jwt.sign(
        { id: user.id, email: user.email, role: 'artisan' },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN }
      );

      res.status(201).json({
        message: "Artisan account created successfully",
        token,
        user: {
          id: user.id,
          full_name: user.full_name,
          email: user.email,
          role: user.role,
          craft_type,
          village
        }
      });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const login = async (req, res) => {
  const { email, password } = req.body;

  try {
    const userResult = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    if (userResult.rows.length === 0) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const user = userResult.rows[0];
    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN }
    );

    let artisan_profile = null;
    if (user.role === 'artisan') {
      const profileResult = await pool.query('SELECT * FROM artisan_profiles WHERE user_id = $1', [user.id]);
      if (profileResult.rows.length > 0) {
        artisan_profile = profileResult.rows[0];
      }
    }

    res.status(200).json({
      message: "Login successful",
      token,
      user: {
        id: user.id,
        full_name: user.full_name,
        email: user.email,
        role: user.role,
        city: user.city,
        state: user.state,
        profile_image: user.profile_image,
        artisan_profile
      }
    });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const getMe = async (req, res) => {
  try {
    const userId = req.user.id;
    const userResult = await pool.query(
      'SELECT id, full_name, email, role, city, state, phone, profile_image, created_at FROM users WHERE id = $1', 
      [userId]
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }

    const user = userResult.rows[0];
    let artisan_profile = null;

    if (user.role === 'artisan') {
      const profileResult = await pool.query('SELECT * FROM artisan_profiles WHERE user_id = $1', [user.id]);
      if (profileResult.rows.length > 0) {
        artisan_profile = profileResult.rows[0];
      }
    }

    res.status(200).json({
      user: {
        ...user,
        artisan_profile
      }
    });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const updateProfile = async (req, res) => {
  try {
    const userId = req.user.id;
    const { full_name, phone, city, state, bio, craft_type, village, whatsapp, languages, experience_years } = req.body;

    const userResult = await pool.query('SELECT * FROM users WHERE id = $1', [userId]);
    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }

    const user = userResult.rows[0];

    const updatedUserResult = await pool.query(
      `UPDATE users 
       SET full_name = COALESCE($1, full_name), 
           phone = COALESCE($2, phone), 
           city = COALESCE($3, city), 
           state = COALESCE($4, state)
       WHERE id = $5 RETURNING id, full_name, email, role, city, state, phone, profile_image`,
      [full_name, phone, city, state, userId]
    );

    const updatedUser = updatedUserResult.rows[0];
    let artisan_profile = null;

    if (user.role === 'artisan') {
      const updatedProfileResult = await pool.query(
        `UPDATE artisan_profiles
         SET bio = COALESCE($1, bio),
             craft_type = COALESCE($2, craft_type),
             village = COALESCE($3, village),
             whatsapp = COALESCE($4, whatsapp),
             languages = COALESCE($5, languages),
             experience_years = COALESCE($6, experience_years)
         WHERE user_id = $7 RETURNING *`,
        [bio, craft_type, village, whatsapp, languages, experience_years, userId]
      );
      if (updatedProfileResult.rows.length > 0) {
        artisan_profile = updatedProfileResult.rows[0];
      }
    }

    res.status(200).json({
      message: "Profile updated successfully",
      user: {
        ...updatedUser,
        artisan_profile
      }
    });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

module.exports = {
  registerBuyer,
  registerArtisan,
  login,
  getMe,
  updateProfile
};
