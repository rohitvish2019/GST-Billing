const express = require('express');
const mongoose = require('mongoose');
const { ensureAuthenticated } = require('../middleware/auth');
const Purchase = require('../models/Purchase');
const Sale = require('../models/Sale');
const { formatDate } = require('../services/dateService');

const router = express.Router();

router.get('/', ensureAuthenticated, async (req, res) => {
  try {
    const userId = new mongoose.Types.ObjectId(req.user._id);
    
    // Calculate date from 1 month ago
    const oneMonthAgo = new Date();
    oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);
    
    // Get total purchases for last 1 month
    const purchasesResult = await Purchase.aggregate([
      {
        $match: {
          userId: userId,
          purchaseDate: { $gte: oneMonthAgo }
        }
      },
      {
        $group: {
          _id: null,
          totalPurchase: { $sum: '$totalAmount' },
          totalPurchaseGST: { $sum: '$gst' }
        }
      }
    ]);
    
    // Get total sales for last 1 month
    const salesResult = await Sale.aggregate([
      {
        $match: {
          userId: userId,
          saleDate: { $gte: oneMonthAgo }
        }
      },
      {
        $group: {
          _id: null,
          totalSales: { $sum: '$totalAmount' },
          totalSalesGST: { $sum: '$gst' }
        }
      }
    ]);
    
    const totalPurchase = purchasesResult.length > 0 ? purchasesResult[0].totalPurchase : 0;
    const totalSales = salesResult.length > 0 ? salesResult[0].totalSales : 0;
    const totalPurchaseGST = purchasesResult.length > 0 ? purchasesResult[0].totalPurchaseGST : 0;
    const totalSalesGST = salesResult.length > 0 ? salesResult[0].totalSalesGST : 0;
    
    const profit = totalSales - totalPurchase;
    
    res.render('dashboard', {
      user: req.user,
      totalPurchase: totalPurchase.toFixed(2),
      totalSales: totalSales.toFixed(2),
      totalPurchaseGST: totalPurchaseGST.toFixed(2),
      totalSalesGST: totalSalesGST.toFixed(2),
      profit: profit.toFixed(2),
      oneMonthAgo: formatDate(oneMonthAgo)
    });
  } catch (error) {
    console.log(error);
    res.status(500).render('error', { message: 'Error loading dashboard' });
  }
});

module.exports = router;
