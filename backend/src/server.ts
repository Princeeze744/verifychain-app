import express, { Express, Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { query, initializeDatabase } from './database';

dotenv.config();

const app: Express = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

app.get('/api/health', (req: Request, res: Response) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.post('/api/products', async (req: Request, res: Response) => {
  try {
    const { name, batch_number, seller_location, seller_name, qr_data } = req.body;

    if (!name || !batch_number || !seller_location || !qr_data) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const existing = await query('SELECT id FROM products WHERE batch_number = $1', [batch_number]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'Batch number already registered' });
    }

    const result = await query(
      `INSERT INTO products (name, batch_number, seller_location, seller_name, qr_data)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [name, batch_number, seller_location, seller_name || 'Anonymous', qr_data]
    );

    await query(
      `INSERT INTO trust_scores (product_id, trust_percentage)
       VALUES ($1, 50)`,
      [result.rows[0].id]
    );

    res.status(201).json({
      success: true,
      product: result.rows[0]
    });
  } catch (error) {
    console.error('Error registering product:', error);
    res.status(500).json({ error: 'Failed to register product' });
  }
});

app.post('/api/products/scan', async (req: Request, res: Response) => {
  try {
    const { qr_data } = req.body;

    if (!qr_data) {
      return res.status(400).json({ error: 'QR data required' });
    }

    const result = await query('SELECT * FROM products WHERE qr_data = $1', [qr_data]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }

    const product = result.rows[0];

    const trustResult = await query('SELECT * FROM trust_scores WHERE product_id = $1', [product.id]);
    const trustScore = trustResult.rows[0] || {};

    const verificationsResult = await query(
      `SELECT * FROM verifications 
       WHERE product_id = $1 
       ORDER BY created_at DESC 
       LIMIT 10`,
      [product.id]
    );

    res.json({
      product,
      trust_score: trustScore,
      recent_verifications: verificationsResult.rows
    });
  } catch (error) {
    console.error('Error scanning product:', error);
    res.status(500).json({ error: 'Failed to scan product' });
  }
});

app.post('/api/verifications', async (req: Request, res: Response) => {
  try {
    const { product_id, user_id, verification_status, rating, comment, location } = req.body;

    if (!product_id || !verification_status || !rating) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    if (!['authentic', 'suspicious', 'fake'].includes(verification_status)) {
      return res.status(400).json({ error: 'Invalid verification status' });
    }

    if (rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'Rating must be 1-5' });
    }

    const result = await query(
      `INSERT INTO verifications (product_id, user_id, verification_status, rating, comment, location)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [product_id, user_id || 'anonymous', verification_status, rating, comment || '', location || 'Unknown']
    );

    const counts = await query(
      `SELECT 
        SUM(CASE WHEN verification_status = 'authentic' THEN 1 ELSE 0 END) as authentic_count,
        SUM(CASE WHEN verification_status = 'suspicious' THEN 1 ELSE 0 END) as suspicious_count,
        SUM(CASE WHEN verification_status = 'fake' THEN 1 ELSE 0 END) as fake_count,
        AVG(rating) as average_rating
       FROM verifications
       WHERE product_id = $1`,
      [product_id]
    );

    const { authentic_count, suspicious_count, fake_count, average_rating } = counts.rows[0];
    const total = authentic_count + suspicious_count + fake_count;
    const trust_percentage = total > 0 ? Math.round((authentic_count / total) * 100) : 50;

    await query(
      `UPDATE trust_scores 
       SET authentic_count = $1, suspicious_count = $2, fake_count = $3, average_rating = $4, trust_percentage = $5, last_updated = NOW()
       WHERE product_id = $6`,
      [authentic_count, suspicious_count, fake_count, average_rating, trust_percentage, product_id]
    );

    if (fake_count > 3) {
      await query(
        `INSERT INTO alerts (product_id, alert_type, severity, description)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT DO NOTHING`,
        [product_id, 'high_fake_reports', 'critical', `${fake_count} fake reports received`]
      );
    }

    res.status(201).json({
      success: true,
      verification: result.rows[0],
      updated_trust_score: { authentic_count, suspicious_count, fake_count, trust_percentage }
    });
  } catch (error) {
    console.error('Error submitting verification:', error);
    res.status(500).json({ error: 'Failed to submit verification' });
  }
});

app.get('/api/products/:product_id/stats', async (req: Request, res: Response) => {
  try {
    const { product_id } = req.params;

    const trustResult = await query('SELECT * FROM trust_scores WHERE product_id = $1', [product_id]);
    const alertsResult = await query('SELECT * FROM alerts WHERE product_id = $1 AND resolved = FALSE', [product_id]);

    if (trustResult.rows.length === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }

    res.json({
      trust_score: trustResult.rows[0],
      alerts: alertsResult.rows
    });
  } catch (error) {
    console.error('Error fetching stats:', error);
    res.status(500).json({ error: 'Failed to fetch stats' });
  }
});

app.get('/api/leaderboard', async (req: Request, res: Response) => {
  try {
    const result = await query(
      `SELECT p.*, ts.trust_percentage, ts.authentic_count, ts.average_rating
       FROM products p
       JOIN trust_scores ts ON p.id = ts.product_id
       ORDER BY ts.trust_percentage DESC, ts.authentic_count DESC
       LIMIT 20`
    );

    res.json({ leaderboard: result.rows });
  } catch (error) {
    console.error('Error fetching leaderboard:', error);
    res.status(500).json({ error: 'Failed to fetch leaderboard' });
  }
});

app.get('/api/alerts', async (req: Request, res: Response) => {
  try {
    const result = await query(
      `SELECT * FROM alerts WHERE resolved = FALSE ORDER BY severity DESC, created_at DESC LIMIT 20`
    );

    res.json({ alerts: result.rows });
  } catch (error) {
    console.error('Error fetching alerts:', error);
    res.status(500).json({ error: 'Failed to fetch alerts' });
  }
});

const startServer = async () => {
  try {
    console.log('🚀 Initializing database...');
    await initializeDatabase();
    
    app.listen(PORT, () => {
      console.log(`
╔════════════════════════════════════╗
║  ✅ VerifyChain Backend Running    ║
║  🔗 http://localhost:${PORT}        ║
║  📊 /api/health - Check status     ║
╚════════════════════════════════════╝
      `);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

startServer();

export default app;