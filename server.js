const express = require('express');
const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
const session = require('express-session');
const passport = require('passport');
require('dotenv').config();

const app = express();

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Set view engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Read database configuration
const propertiesPath = path.join(__dirname, 'config', 'database.properties');
const properties = {};

fs.readFileSync(propertiesPath, 'utf-8').split('\n').forEach((line) => {
  const [key, value] = line.split('=');
  if (key && value) {
    properties[key.trim()] = value.trim();
  }
});

// MongoDB Connection
const mongoUrl = properties.url + properties.db_name;
mongoose.connect(mongoUrl, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => {
  console.log('MongoDB connected successfully');
})
.catch((err) => {
  console.error('MongoDB connection error:', err);
  process.exit(1);
});

// Session Configuration
app.use(session({
  secret: properties.session_key,
  resave: false,
  saveUninitialized: false,
  cookie: { 
    secure: false,
    maxAge: 1000 * 60 * 60 * 24
  }
}));

// Passport Configuration
require('./config/passport')(passport);
app.use(passport.initialize());
app.use(passport.session());

// Routes
app.get('/', (req, res) => {
  res.render('index', { user: req.user });
});

app.use('/api/auth', require('./routes/auth'));
app.use('/api/invoices', require('./routes/invoices'));
app.use('/api/sales', require('./routes/sales'));
app.use('/api/purchases', require('./routes/purchases'));
app.use('/api/stocks', require('./routes/stocks'));
app.use('/dashboard', require('./routes/dashboard'));
app.use('/', require('./routes/history'));

// Redirect routes for easier access
app.get('/add-invoice', (req, res) => res.redirect('/api/invoices/create'));
app.get('/add-sale', (req, res) => res.redirect('/api/invoices/create'));
app.get('/add-purchase', (req, res) => res.redirect('/api/purchases/add'));
app.get('/stock', (req, res) => res.redirect('/api/stocks'));

// Start Server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});

module.exports = app;
