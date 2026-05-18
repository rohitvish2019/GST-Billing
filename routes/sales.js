const express = require('express');
const mongoose = require('mongoose');
const { ensureAuthenticated } = require('../middleware/auth');
const Sale = require('../models/Sale');
const { parseDateInput } = require('../services/dateService');
const { decreaseStock } = require('../services/stockService');

const router = express.Router();

// Show add sale form
router.get('/add', ensureAuthenticated, (req, res) => {
  res.render('add-sale', { user: req.user, message: null });
});

// Add new sale
router.post('/add', ensureAuthenticated, async (req, res) => {
  try {
    const { customerName, invoiceNumber, amount, gst, totalAmount, saleDate, description } = req.body;

    // Validation
    if (!customerName || !invoiceNumber || !amount) {
      return res.status(400).render('add-sale', { 
        user: req.user, 
        message: 'Please fill all required fields' 
      });
    }

    const parsedAmount = parseFloat(amount);
    const parsedGst = parseFloat(gst) || 0;
    const parsedTotal = parseFloat(totalAmount) || (parsedAmount + parsedGst);

    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      return res.status(400).render('add-sale', { 
        user: req.user, 
        message: 'Amount must be a valid positive number' 
      });
    }

    const sale = new Sale({
      userId: req.user._id,
      customerName: customerName.trim(),
      invoiceNumber: invoiceNumber.trim(),
      amount: parsedAmount,
      gst: parsedGst,
      totalAmount: parsedTotal,
      saleDate: parseDateInput(saleDate) || new Date(),
      description: description ? description.trim() : ''
    });

    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        if (description && description.trim()) {
          await decreaseStock(req.user._id, [{
            description: description.trim(),
            quantity: 1,
            unitPrice: parsedAmount
          }], { session });
        }

        await sale.save({ session });
      });
    } finally {
      await session.endSession();
    }

    res.status(200).render('add-sale', { 
      user: req.user, 
      message: 'Sale added successfully! ✓' 
    });
  } catch (error) {
    console.error('Error adding sale:', error);
    if (error.code === 'INSUFFICIENT_STOCK') {
      return res.status(400).render('add-sale', {
        user: req.user,
        message: error.message
      });
    }

    res.status(500).render('add-sale', { 
      user: req.user, 
      message: 'Error: Unable to add sale. Please try again.' 
    });
  }
});

module.exports = router;
