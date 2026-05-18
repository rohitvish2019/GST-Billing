const express = require('express');
const mongoose = require('mongoose');
const { ensureAuthenticated } = require('../middleware/auth');
const Purchase = require('../models/Purchase');
const Vendor = require('../models/Vendor');
const { parseDateInput } = require('../services/dateService');
const { increaseStock } = require('../services/stockService');

const router = express.Router();

// Show add purchase form
router.get('/add', ensureAuthenticated, (req, res) => {
  res.render('add-purchase', { user: req.user, message: null });
});

// Get saved vendors for picklist
router.get('/vendors', ensureAuthenticated, async (req, res) => {
  try {
    const search = String(req.query.q || '').trim().toLowerCase();
    const filter = { userId: req.user._id };

    if (search) {
      filter.normalizedName = { $regex: `^${search}`, $options: 'i' };
    }

    const vendors = await Vendor.find(filter).sort({ name: 1 }).select('name address gst').lean();
    res.json(vendors);
  } catch (error) {
    console.error('Error fetching vendors:', error);
    res.status(500).json([]);
  }
});

// Add new purchase
router.post('/add', ensureAuthenticated, async (req, res) => {
  try {
    const { invoiceNumber, vendorName, vendorGST, vendorAddress, amount, gst, totalAmount, purchaseDate, description, items } = req.body;

    // Validation
    if (!vendorName) {
      return res.status(400).render('add-purchase', { 
        user: req.user, 
        message: 'Please fill all required fields' 
      });
    }

    let parsedItems = [];
    if (items) {
      try {
        parsedItems = typeof items === 'string' ? JSON.parse(items) : items;
      } catch (e) {
        return res.status(400).render('add-purchase', {
          user: req.user,
          message: 'Invalid items format'
        });
      }
    }

    let parsedAmount = parseFloat(amount);
    let parsedGst = parseFloat(gst) || 0;
    let parsedTotal = parseFloat(totalAmount) || (parsedAmount + parsedGst);

    if (Array.isArray(parsedItems) && parsedItems.length > 0) {
      parsedAmount = 0;
      parsedGst = 0;

      parsedItems = parsedItems.map(item => {
        const qty = parseFloat(item.quantity) || 0;
        const unit = (item.unit || 'piece').toLowerCase().trim();
        const unitPrice = parseFloat(item.purchasePrice || item.unitPrice) || 0;
        const salePrice = parseFloat(item.salePrice) || 0;
        const taxRate = parseFloat(item.taxRate) || 0;
        const itemSubtotal = qty * unitPrice;
        const itemTax = (itemSubtotal * taxRate) / 100;

        parsedAmount += itemSubtotal;
        parsedGst += itemTax;

        return {
          description: item.description ? item.description.trim() : '',
          quantity: qty,
          unit: unit,
          unitPrice,
          purchasePrice: unitPrice,
          salePrice,
          taxRate,
          taxAmount: itemTax,
          totalAmount: itemSubtotal + itemTax
        };
      });

      parsedTotal = parsedAmount + parsedGst;
    }

    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      return res.status(400).render('add-purchase', { 
        user: req.user, 
        message: 'Please add at least one item to the purchase' 
      });
    }

    const normalizedVendorName = vendorName.trim().toLowerCase();
    const vendorData = {
      name: vendorName.trim(),
      normalizedName: normalizedVendorName,
      address: vendorAddress ? vendorAddress.trim() : '',
      gst: vendorGST ? vendorGST.trim() : ''
    };

    const session = await mongoose.startSession();
    let savedVendor;

    try {
      await session.withTransaction(async () => {
        savedVendor = await Vendor.findOne({ userId: req.user._id, normalizedName: normalizedVendorName }).session(session);

        if (!savedVendor) {
          savedVendor = new Vendor({
            userId: req.user._id,
            ...vendorData
          });
        } else {
          if (vendorData.address && savedVendor.address !== vendorData.address) {
            savedVendor.address = vendorData.address;
          }
          if (vendorData.gst && savedVendor.gst !== vendorData.gst) {
            savedVendor.gst = vendorData.gst;
          }
        }

        await savedVendor.save({ session });

        const purchase = new Purchase({
          userId: req.user._id,
          invoiceNumber: invoiceNumber ? invoiceNumber.trim() : '',
          vendorName: savedVendor.name,
          vendorAddress: savedVendor.address || '',
          vendorGST: savedVendor.gst || '',
          items: parsedItems,
          amount: parsedAmount,
          gst: parsedGst,
          totalAmount: parsedTotal,
          purchaseDate: parseDateInput(purchaseDate) || new Date(),
          description: description ? description.trim() : ''
        });

        await purchase.save({ session });
        await increaseStock(req.user._id, parsedItems, { session });
      });
    } finally {
      await session.endSession();
    }

    res.status(200).render('add-purchase', { 
      user: req.user, 
      message: 'Purchase added successfully! ✓' 
    });
  } catch (error) {
    console.error('Error adding purchase:', error);
    res.status(500).render('add-purchase', { 
      user: req.user, 
      message: 'Error: Unable to add purchase. Please try again.' 
    });
  }
});

module.exports = router;
