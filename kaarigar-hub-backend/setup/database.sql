DROP TABLE IF EXISTS followers CASCADE;
DROP TABLE IF EXISTS wishlist CASCADE;
DROP TABLE IF EXISTS reviews CASCADE;
DROP TABLE IF EXISTS messages CASCADE;
DROP TABLE IF EXISTS order_items CASCADE;
DROP TABLE IF EXISTS orders CASCADE;
DROP TABLE IF EXISTS product_images CASCADE;
DROP TABLE IF EXISTS products CASCADE;
DROP TABLE IF EXISTS artisan_profiles CASCADE;
DROP TABLE IF EXISTS users CASCADE;

CREATE TABLE users (
   id SERIAL PRIMARY KEY,
   full_name VARCHAR(100) NOT NULL,
   email VARCHAR(150) UNIQUE NOT NULL,
   password VARCHAR(255) NOT NULL,
   role VARCHAR(20) CHECK (role IN ('buyer','artisan')),
   phone VARCHAR(15),
   city VARCHAR(100),
   state VARCHAR(100),
   profile_image VARCHAR(255),
   is_verified BOOLEAN DEFAULT false,
   created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE artisan_profiles (
   id SERIAL PRIMARY KEY,
   user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
   craft_type VARCHAR(100),
   experience_years INTEGER,
   bio TEXT,
   village VARCHAR(100),
   whatsapp VARCHAR(15),
   languages TEXT[],
   response_rate DECIMAL DEFAULT 95.0,
   total_sales INTEGER DEFAULT 0,
   cover_image VARCHAR(255),
   created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE products (
   id SERIAL PRIMARY KEY,
   artisan_id INTEGER REFERENCES users(id),
   title VARCHAR(200) NOT NULL,
   description TEXT,
   short_description VARCHAR(300),
   category VARCHAR(100),
   price DECIMAL(10,2) NOT NULL,
   compare_price DECIMAL(10,2),
   stock INTEGER DEFAULT 0,
   is_made_to_order BOOLEAN DEFAULT false,
   production_days INTEGER,
   materials VARCHAR(255),
   dimensions VARCHAR(100),
   weight_grams INTEGER,
   care_instructions VARCHAR(255),
   origin VARCHAR(100),
   status VARCHAR(20) DEFAULT 'draft' CHECK (status IN ('draft','active','sold_out')),
   total_sold INTEGER DEFAULT 0,
   rating_avg DECIMAL(3,2) DEFAULT 0,
   rating_count INTEGER DEFAULT 0,
   created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE product_images (
   id SERIAL PRIMARY KEY,
   product_id INTEGER REFERENCES products(id) ON DELETE CASCADE,
   image_url VARCHAR(255),
   is_primary BOOLEAN DEFAULT false,
   display_order INTEGER DEFAULT 0
);

CREATE TABLE orders (
   id SERIAL PRIMARY KEY,
   order_number VARCHAR(20) UNIQUE,
   buyer_id INTEGER REFERENCES users(id),
   total_amount DECIMAL(10,2),
   delivery_charge DECIMAL(10,2) DEFAULT 0,
   coupon_discount DECIMAL(10,2) DEFAULT 0,
   payment_method VARCHAR(50),
   payment_status VARCHAR(20) DEFAULT 'pending',
   delivery_name VARCHAR(100),
   delivery_phone VARCHAR(15),
   delivery_address1 TEXT,
   delivery_address2 TEXT,
   delivery_city VARCHAR(100),
   delivery_state VARCHAR(100),
   delivery_pincode VARCHAR(10),
   delivery_type VARCHAR(20) DEFAULT 'standard',
   estimated_delivery DATE,
   status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending','processing','shipped','delivered','cancelled')),
   created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE order_items (
   id SERIAL PRIMARY KEY,
   order_id INTEGER REFERENCES orders(id) ON DELETE CASCADE,
   product_id INTEGER REFERENCES products(id),
   artisan_id INTEGER REFERENCES users(id),
   quantity INTEGER NOT NULL,
   price_at_purchase DECIMAL(10,2),
   status VARCHAR(20) DEFAULT 'pending'
);

CREATE TABLE messages (
   id SERIAL PRIMARY KEY,
   conversation_id VARCHAR(100),
   sender_id INTEGER REFERENCES users(id),
   receiver_id INTEGER REFERENCES users(id),
   product_id INTEGER REFERENCES products(id),
   message_text TEXT,
   is_read BOOLEAN DEFAULT false,
   created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE reviews (
   id SERIAL PRIMARY KEY,
   product_id INTEGER REFERENCES products(id),
   buyer_id INTEGER REFERENCES users(id),
   order_id INTEGER REFERENCES orders(id),
   rating INTEGER CHECK (rating BETWEEN 1 AND 5),
   review_text TEXT,
   created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE wishlist (
   id SERIAL PRIMARY KEY,
   user_id INTEGER REFERENCES users(id),
   product_id INTEGER REFERENCES products(id),
   created_at TIMESTAMP DEFAULT NOW(),
   UNIQUE (user_id, product_id)
);

CREATE TABLE followers (
    id SERIAL PRIMARY KEY,
    follower_id INTEGER REFERENCES users(id),
    artisan_id INTEGER REFERENCES users(id),
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE (follower_id, artisan_id)
);

CREATE INDEX ON products(category);
CREATE INDEX ON products(artisan_id);
CREATE INDEX ON products(status);
CREATE INDEX ON orders(buyer_id);
CREATE INDEX ON orders(status);
CREATE INDEX ON messages(conversation_id);
CREATE INDEX ON messages(sender_id);
CREATE INDEX ON messages(receiver_id);
CREATE INDEX ON reviews(product_id);
