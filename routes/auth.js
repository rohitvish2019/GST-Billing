const express = require('express');
const passport = require('passport');
const User = require('../models/User');

const router = express.Router();

// Render login page
router.get('/login', (req, res) => {
  res.render('login', { message: req.query.message });
});

// Handle login
router.post('/login', (req, res, next) => {
  passport.authenticate('local', (err, user, info) => {
    if (err) {
      return res.status(500).render('login', { message: 'Server error' });
    }

    if (!user) {
      return res.render('login', { message: info.message });
    }

    req.logIn(user, (err) => {
      if (err) {
        return res.status(500).render('login', { message: 'Login failed' });
      }
      res.redirect('/dashboard');
    });
  })(req, res, next);
});

// Render register page
router.get('/register', (req, res) => {
  res.render('register', { message: req.query.message });
});

// Handle register
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, passwordConfirm } = req.body;

    if (!name || !email || !password || !passwordConfirm) {
      return res.render('register', {
        message: 'Please provide all required fields'
      });
    }

    if (password !== passwordConfirm) {
      return res.render('register', {
        message: 'Passwords do not match'
      });
    }

    const userExists = await User.findOne({ email: email });
    if (userExists) {
      return res.render('register', {
        message: 'Email is already in use'
      });
    }

    const newUser = new User({
      name,
      email,
      password
    });

    await newUser.save();
    return res.render('register', {
      message: 'User created successfully. Please login.'
    });
  } catch (error) {
    console.log(error);
    return res.status(500).render('register', {
      message: 'Error during registration'
    });
  }
});

// Logout
router.get('/logout', (req, res) => {
  req.logout((err) => {
    if (err) {
      return res.status(500).json({ message: 'Logout failed' });
    }
    res.redirect('/');
  });
});

module.exports = router;
