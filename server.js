const express = require('express');
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cookieParser = require('cookie-parser');
const cors = require('cors');

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use(cors({ origin: 'https://your-frontend-url.com', credentials: true }));

// Render provides DATABASE_URL in environment variables
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

const JWT_SECRET = process.env.JWT_SECRET || 'supersecret';

// 1. Registration
app.post('/api/register', async (req, res) => {
  const { email, password } = req.body;
  const hashedPw = await bcrypt.hash(password, 10);
  try {
    const result = await pool.query(
      'INSERT INTO users (email, password) VALUES ($1, $2) RETURNING id, email',
      [email, hashedPw]
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(400).json({ error: "User already exists" });
  }
});

// 2. Login
app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;
  const user = await pool.query('SELECT * FROM users WHERE email = $1', [email]);

  if (user.rows.length > 0 && await bcrypt.compare(password, user.rows[0].password)) {
    const token = jwt.sign({ userId: user.rows[0].id }, JWT_SECRET, { expiresIn: '7d' });
    
    // Set httpOnly cookie for automatic login
    res.cookie('token', token, {
      httpOnly: true,
      secure: true, // Required for Render (HTTPS)
      sameSite: 'none', 
      maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
    });
    res.json({ message: "Logged in", email: user.rows[0].email });
  } else {
    res.status(401).json({ error: "Invalid credentials" });
  }
});

// 3. Persistent Auth Check (Automatic Login)
app.get('/api/me', async (req, res) => {
  const token = req.cookies.token;
  if (!token) return res.status(401).json({ error: "Not logged in" });

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = await pool.query('SELECT email FROM users WHERE id = $1', [decoded.userId]);
    res.json(user.rows[0]);
  } catch (err) {
    res.status(401).json({ error: "Invalid session" });
  }
});

app.post('/api/logout', (req, res) => {
  res.clearCookie('token').json({ message: "Logged out" });
});

app.listen(process.env.PORT || 5000);
