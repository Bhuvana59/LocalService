require('dotenv').config();

const path = require('path');
const express = require('express');
const cors = require('cors');

const healthRoutes = require('./routes/healthRoutes');
const authRoutes = require('./routes/authRoutes');
const publicRoutes = require('./routes/publicRoutes');
const providerRoutes = require('./routes/providerRoutes');
const providerServiceRoutes = require('./routes/providerServiceRoutes');
const userRoutes = require('./routes/userRoutes');
const adminRoutes = require('./routes/adminRoutes');
const errorHandler = require('./middleware/errorHandler');

const app = express();
const PORT = Number(process.env.PORT) || 5000;

// Allow requests from the React dev server
app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  })
);

// Parse incoming JSON request bodies
app.use(express.json());

// Serve uploaded provider documents
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// API Routes
app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api', publicRoutes);
app.use('/api/providers', providerRoutes);
app.use('/api/provider/services', providerServiceRoutes);
app.use('/api/users', userRoutes);
app.use('/api/admin', adminRoutes);

// 404 fallback for unknown endpoints
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

// Central error handler (must be registered last)
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`LocalFix API server running on http://localhost:${PORT}`);
});
