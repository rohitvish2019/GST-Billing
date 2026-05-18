const express = require('express');
const mongoose = require('mongoose');
const { ensureAuthenticated } = require('../middleware/auth');
const Invoice = require('../models/Invoice');
const Counter = require('../models/Counter');
const { parseDateInput } = require('../services/dateService');
const { decreaseStock } = require('../services/stockService');

const router = express.Router();

// Show create invoice form
router.get('/create', ensureAuthenticated, (req, res) => {
  res.render('add-invoice', { user: req.user, message: null });
});

// Create new invoice
router.post('/create', ensureAuthenticated, async (req, res) => {
  try {
    const { customerName, customerGST, customerAddress, invoiceDate, dueDate, notes, items } = req.body;

    // Validation
    if (!customerName || !items) {
      return res.status(400).render('add-invoice', { 
        user: req.user, 
        message: 'Please fill all required fields' 
      });
    }

    let parsedItems;
    try {
      parsedItems = typeof items === 'string' ? JSON.parse(items) : items;
    } catch (e) {
      return res.status(400).render('add-invoice', { 
        user: req.user, 
        message: 'Invalid items format' 
      });
    }

    if (!Array.isArray(parsedItems) || parsedItems.length === 0) {
      return res.status(400).render('add-invoice', { 
        user: req.user, 
        message: 'Please add at least one item to the invoice' 
      });
    }

    // Calculate totals
    let subtotal = 0;
    let totalTax = 0;

    const formattedItems = parsedItems.map(item => {
      const qty = parseFloat(item.quantity) || 0;
      const unit = (item.unit || 'piece').toLowerCase().trim();
      const unitPrice = parseFloat(item.unitPrice) || 0;
      const taxRate = parseFloat(item.taxRate) || 0;
      
      const itemSubtotal = qty * unitPrice;
      const itemTax = (itemSubtotal * taxRate) / 100;
      
      subtotal += itemSubtotal;
      totalTax += itemTax;

      return {
        description: item.description.trim(),
        quantity: qty,
        unit: unit,
        unitPrice: unitPrice,
        taxRate: taxRate,
        taxAmount: itemTax,
        totalAmount: itemSubtotal + itemTax
      };
    });

    const totalAmount = subtotal + totalTax;

    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const counter = await Counter.findOneAndUpdate(
          { userId: req.user._id, name: 'saleInvoice' },
          { $inc: { seq: 1 } },
          { new: true, upsert: true, session }
        );
        const invoiceNumber = `RSKK${String(counter.seq).padStart(6, '0')}`;
        const invoice = new Invoice({
          userId: req.user._id,
          invoiceNumber,
          customerName: customerName.trim(),
          customerGST: customerGST ? customerGST.trim() : '',
          customerAddress: customerAddress ? customerAddress.trim() : '',
          items: formattedItems,
          subtotal: subtotal,
          totalTax: totalTax,
          totalAmount: totalAmount,
          invoiceDate: parseDateInput(invoiceDate) || new Date(),
          dueDate: parseDateInput(dueDate),
          notes: notes ? notes.trim() : ''
        });

        await decreaseStock(req.user._id, formattedItems, { session });
        await invoice.save({ session });
      });
    } finally {
      await session.endSession();
    }

    res.status(200).render('add-invoice', { 
      user: req.user, 
      message: 'Invoice created successfully! ✓' 
    });
  } catch (error) {
    console.error('Error creating invoice:', error);
    if (error.code === 'INSUFFICIENT_STOCK') {
      return res.status(400).render('add-invoice', {
        user: req.user,
        message: error.message
      });
    }

    res.status(500).render('add-invoice', { 
      user: req.user, 
      message: 'Error: Unable to create invoice. Please try again.' 
    });
  }
});

// Print invoice bill
router.get('/:id/print', ensureAuthenticated, async (req, res) => {
  try {
    const invoice = await Invoice.findOne({ _id: req.params.id, userId: req.user._id }).lean();
    if (!invoice) {
      return res.status(404).render('error', { message: 'Invoice not found' });
    }

    const { formatDate } = require('../services/dateService');
    res.render('bill', {
      user: req.user,
      invoice,
      formatDate
    });
  } catch (error) {
    console.error('Error loading invoice bill:', error);
    res.status(500).render('error', { message: 'Unable to load printable bill' });
  }
});

module.exports = router;
