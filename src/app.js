const express = require('express');
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const cors = require('cors');
const helmet = require('helmet');

// Load environment variables
dotenv.config();

const app = express();

// Middleware
app.use(express.json());
app.use(cors());
app.use(helmet());

// Import controllers
const PayoutController = require('./controllers/PayoutController');
const AdminController = require('./controllers/AdminController');

// Initialize controllers
const payoutController = new PayoutController();
const adminController = new AdminController();

// ============ USER ROUTES ============
// Create user (helper route for testing)
app.post('/api/users', async (req, res) => {
  try {
    const User = require('./models/User');
    const user = new User(req.body);
    await user.save();
    res.status(201).json({ success: true, data: user });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get user
app.get('/api/users/:userId', async (req, res) => {
  try {
    const User = require('./models/User');
    const user = await User.findOne({ userId: req.params.userId });
    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }
    res.status(200).json({ success: true, data: user });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Create sale (helper route for testing)
app.post('/api/sales', async (req, res) => {
  try {
    const Sale = require('./models/Sale');
    const sale = new Sale(req.body);
    await sale.save();
    res.status(201).json({ success: true, data: sale });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============ PAYOUT ROUTES ============
// Process advance payouts
app.post('/api/payouts/advance', (req, res) => 
  payoutController.processAdvancePayouts(req, res)
);

// Calculate final payout for a user
app.post('/api/payouts/final/:userId', (req, res) => 
  payoutController.calculateFinalPayout(req, res)
);

// Recover failed payout
app.post('/api/payouts/recover/:payoutId', (req, res) => 
  payoutController.recoverFailedPayout(req, res)
);

// Withdraw money
app.post('/api/withdrawals', (req, res) => 
  payoutController.withdraw(req, res)
);

// ============ ADMIN ROUTES ============
// Reconcile sales
app.post('/api/admin/reconcile', (req, res) => 
  adminController.reconcileSales(req, res)
);

// Get all sales with filters
app.get('/api/admin/sales', (req, res) => 
  adminController.getSales(req, res)
);

// ============ DATABASE CONNECTION ============
// ✅ FIXED: Removed deprecated options
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/payout_system';

mongoose.connect(MONGODB_URI)
  .then(() => {
    console.log('✅ Connected to MongoDB successfully!');
    console.log(`📊 Database: ${mongoose.connection.name}`);
  })
  .catch(err => {
    console.error('❌ MongoDB connection error:', err.message);
    console.log('\n💡 Tips:');
    console.log('1. Make sure MongoDB is installed and running');
    console.log('2. Check if MongoDB service is started');
    console.log('3. Verify connection string in .env file');
    process.exit(1);
  });

// Handle connection events
mongoose.connection.on('error', (err) => {
  console.error('MongoDB connection error:', err);
});

mongoose.connection.on('disconnected', () => {
  console.log('MongoDB disconnected');
});

// ============ START SERVER ============
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📍 http://localhost:${PORT}`);
});