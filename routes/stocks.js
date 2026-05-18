const express = require('express');
const { ensureAuthenticated } = require('../middleware/auth');
const Stock = require('../models/Stock');
const { convertPrice } = require('../services/unitService');

const router = express.Router();

router.get('/items', ensureAuthenticated, async (req, res) => {
  try {
    const stocks = await Stock.find({ userId: req.user._id })
      .sort({ itemName: 1 })
      .select('itemName quantity unit displayUnit salePrice lastSalePrice lastPurchasePrice');

    res.json(stocks.map(stock => {
      const baseSalePrice = stock.salePrice || stock.lastSalePrice || 0;
      const basePurchasePrice = stock.lastPurchasePrice || 0;
      const displayUnit = stock.displayUnit || stock.unit || 'piece';
      const salePrice = convertPrice(baseSalePrice, stock.unit || 'piece', displayUnit);
      const purchasePrice = convertPrice(basePurchasePrice, stock.unit || 'piece', displayUnit);

      return {
        name: stock.itemName,
        quantity: stock.quantity,
        salePrice,
        purchasePrice,
        unit: stock.unit || 'piece',
        displayUnit,
        baseSalePrice,
        basePurchasePrice
      };
    }));
  } catch (error) {
    console.error('Error loading stock items:', error);
    res.status(500).json({ message: 'Error loading stock items' });
  }
});

router.get('/', ensureAuthenticated, async (req, res) => {
  try {
    const filter = { userId: req.user._id };

    if (req.query.itemName) {
      filter.itemName = new RegExp(String(req.query.itemName).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    }

    const stocks = await Stock.find(filter).sort({ itemName: 1 });
    res.render('stock', { user: req.user, stocks, filters: req.query });
  } catch (error) {
    console.error('Error loading stock:', error);
    res.status(500).render('error', { message: 'Error loading stock table' });
  }
});

module.exports = router;
