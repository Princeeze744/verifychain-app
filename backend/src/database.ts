import { Pool } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

pool.on('error', (err) => {
  console.error('Unexpected error on idle client', err);
});

export const query = async (text: string, params?: any[]) => {
  const start = Date.now();
  try {
    const res = await pool.query(text, params);
    const duration = Date.now() - start;
    console.log('Executed query', { text, duration, rows: res.rowCount });
    return res;
  } catch (error) {
    console.error('Database query error:', error);
    throw error;
  }
};

export const initializeDatabase = async () => {
  try {
    await query(`
      CREATE TABLE IF NOT EXISTS products (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name VARCHAR(255) NOT NULL,
        batch_number VARCHAR(255) NOT NULL UNIQUE,
        seller_location VARCHAR(255) NOT NULL,
        seller_name VARCHAR(255),
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW(),
        status VARCHAR(50) DEFAULT 'active',
        qr_data TEXT NOT NULL UNIQUE
      );
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS verifications (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
        user_id VARCHAR(255) NOT NULL,
        verification_status VARCHAR(50) NOT NULL,
        rating INT CHECK (rating >= 1 AND rating <= 5),
        comment TEXT,
        location VARCHAR(255),
        created_at TIMESTAMP DEFAULT NOW(),
        latitude FLOAT,
        longitude FLOAT
      );
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS trust_scores (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        product_id UUID NOT NULL UNIQUE REFERENCES products(id) ON DELETE CASCADE,
        authentic_count INT DEFAULT 0,
        suspicious_count INT DEFAULT 0,
        fake_count INT DEFAULT 0,
        average_rating FLOAT,
        trust_percentage INT,
        last_updated TIMESTAMP DEFAULT NOW()
      );
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS alerts (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        product_id UUID REFERENCES products(id) ON DELETE CASCADE,
        alert_type VARCHAR(100),
        severity VARCHAR(50),
        description TEXT,
        created_at TIMESTAMP DEFAULT NOW(),
        resolved BOOLEAN DEFAULT FALSE
      );
    `);

    await query(`CREATE INDEX IF NOT EXISTS idx_products_batch ON products(batch_number);`);
    await query(`CREATE INDEX IF NOT EXISTS idx_verifications_product ON verifications(product_id);`);
    await query(`CREATE INDEX IF NOT EXISTS idx_trust_scores_product ON trust_scores(product_id);`);

    console.log('✅ Database schema initialized successfully');
  } catch (error) {
    console.error('❌ Error initializing database:', error);
  }
};

export default pool;