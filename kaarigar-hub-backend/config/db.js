const { Pool } = require('pg');
require('dotenv').config();

const dbConfig = {
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
};

console.log('--- DB Config Check ---');
console.log('Host:', dbConfig.host);
console.log('Port:', dbConfig.port);
console.log('DB:', dbConfig.database);
console.log('User:', dbConfig.user);
console.log('Password:', dbConfig.password ? 'HIDDEN_PASSWORD_FOUND' : 'MISSING_PASSWORD');
console.log('-----------------------');

const pool = new Pool(dbConfig);

pool.connect((err, client, release) => {
  if (err) {
    console.error('Error connecting to PostgreSQL:', err);
    process.exit(1);
  }
  console.log('PostgreSQL connected successfully');
  release();
});

module.exports = pool;
