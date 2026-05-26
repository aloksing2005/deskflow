const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const connectDB = require('./config/db');

// Load environment variables
dotenv.config();

// Connect to Database
connectDB();

const app = express();

// CORS configuration - handle localhost and production environments dynamically
const allowedOrigins = [
  'http://localhost:5173', // Vite standard dev port
  'http://localhost:3000',
  process.env.FRONTEND_URL, // Deployed frontend on Netlify/Vercel
].filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);
    if (allowedOrigins.indexOf(origin) !== -1 || process.env.NODE_ENV !== 'production') {
      return callback(null, true);
    } else {
      return callback(new Error('CORS Policy: Request origin is not allowed'), false);
    }
  },
  credentials: true,
}));

// Body parser
app.use(express.text({ type: '*/*' }));
app.use((req, res, next) => {
  if (req.headers['content-type'] && req.headers['content-type'].includes('application/json')) {
    if (req.body && typeof req.body === 'string') {
      try {
        req.body = JSON.parse(req.body);
      } catch (err) {
        console.log(`JSON parsing failed, attempting cleanup for double-escaped body...`);
        try {
          const cleaned = req.body
            .replace(/\\n/g, '\n')
            .replace(/\\r/g, '\r')
            .replace(/\\t/g, '\t')
            .replace(/\\"/g, '"');
          req.body = JSON.parse(cleaned);
          console.log('Successfully parsed body after escaping cleanup!');
        } catch (innerErr) {
          console.error('JSON Parse error captured after cleaning:', innerErr.message);
          return res.status(400).json({
            success: false,
            message: 'Malformed JSON body',
            error: innerErr.message
          });
        }
      }
    }
  }
  next();
});

// Request logger for debugging transitions
app.use((req, res, next) => {
  console.log(`${req.method} ${req.originalUrl} - [${new Date().toISOString()}]`);
  next();
});

// Mount Routes (Exactly as requested by assessment specs)
app.use('/tickets', require('./routes/tickets'));

// Root endpoint for simple health-checks
app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'DeskFlow Support Ticket Triage Board API is fully operational',
    version: '1.0.0',
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Unhandled Server Error:', err.stack);
  res.status(500).json({
    success: false,
    message: 'An unexpected server error occurred',
    error: process.env.NODE_ENV === 'production' ? {} : err.message,
  });
});

const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, () => {
  console.log(`Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
});

// Handle unhandled promise rejections gracefully
process.on('unhandledRejection', (err, promise) => {
  console.error(`Unhandled Rejection Error: ${err.message}`);
  // Close server & exit process
  server.close(() => process.exit(1));
});
