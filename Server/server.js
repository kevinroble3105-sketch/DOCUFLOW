require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const pool = require('./config/db');
const { notFound, errorHandler } = require('./middleware/error');

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is missing. Copy .env.example to .env and set it.');
  process.exit(1);
}

const app = express();
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: (process.env.CLIENT_URL || 'http://localhost:5173').split(','), credentials: true }));
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (req, res) => res.json({ success: true, message: 'DocuFlow API is running.' }));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/document-types', require('./routes/documentTypes'));
app.use('/api/requests', require('./routes/requests'));
app.use('/api/classifications', require('./routes/classifications'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/students', require('./routes/students'));
app.use('/api/files', require('./routes/files'));

app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
pool.query('SELECT 1')
  .then(() => app.listen(PORT, () => console.log(`DocuFlow API running on http://localhost:${PORT}`)))
  .catch((e) => { console.error('Cannot connect to MySQL:', e.message); process.exit(1); });