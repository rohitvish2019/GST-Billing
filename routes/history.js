const express = require('express');
const mongoose = require('mongoose');
const { ensureAuthenticated } = require('../middleware/auth');
const Invoice = require('../models/Invoice');
const Sale = require('../models/Sale');
const Purchase = require('../models/Purchase');
const { formatDate, parseDateInput } = require('../services/dateService');
const { removePurchasedStock, restoreSoldStock } = require('../services/stockService');

const router = express.Router();

function getDateRange(query, fieldName) {
  const dateFilter = {};

  if (query.fromDate) {
    dateFilter.$gte = parseDateInput(query.fromDate);
  }

  if (query.toDate) {
    dateFilter.$lte = parseDateInput(query.toDate);
    if (dateFilter.$lte) {
      dateFilter.$lte.setHours(23, 59, 59, 999);
    }
  }

  Object.keys(dateFilter).forEach(key => {
    if (!dateFilter[key]) delete dateFilter[key];
  });

  return Object.keys(dateFilter).length > 0 ? { [fieldName]: dateFilter } : {};
}

function getAmountRange(query, fieldName) {
  const amountFilter = {};

  if (query.minAmount) {
    amountFilter.$gte = parseFloat(query.minAmount);
  }

  if (query.maxAmount) {
    amountFilter.$lte = parseFloat(query.maxAmount);
  }

  return Object.keys(amountFilter).length > 0 ? { [fieldName]: amountFilter } : {};
}

function regex(value) {
  return new RegExp(String(value || '').trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
}

router.get('/sales-history', ensureAuthenticated, async (req, res) => {
  try {
    const query = req.query;
    const invoiceFilter = {
      userId: req.user._id,
      ...getDateRange(query, 'invoiceDate'),
      ...getAmountRange(query, 'totalAmount')
    };
    const saleFilter = {
      userId: req.user._id,
      ...getDateRange(query, 'saleDate'),
      ...getAmountRange(query, 'totalAmount')
    };

    if (query.name) {
      invoiceFilter.customerName = regex(query.name);
      saleFilter.customerName = regex(query.name);
    }

    if (query.invoiceNumber) {
      invoiceFilter.invoiceNumber = regex(query.invoiceNumber);
      saleFilter.invoiceNumber = regex(query.invoiceNumber);
    }

    if (query.status) {
      invoiceFilter.status = query.status;
      if (query.status !== 'issued') {
        saleFilter._id = null;
      }
    }

    if (query.item) {
      invoiceFilter['items.description'] = regex(query.item);
      saleFilter.description = regex(query.item);
    }

    const [invoices, simpleSales] = await Promise.all([
      Invoice.find(invoiceFilter).sort({ invoiceDate: -1, createdAt: -1 }),
      Sale.find(saleFilter).sort({ saleDate: -1, createdAt: -1 })
    ]);

    const records = [
      ...invoices.map(invoice => ({
        type: 'invoice',
        id: invoice._id,
        date: invoice.invoiceDate,
        number: invoice.invoiceNumber,
        name: invoice.customerName,
        itemSummary: invoice.items.map(item => item.description).join(', '),
        amount: invoice.subtotal,
        tax: invoice.totalTax,
        total: invoice.totalAmount,
        status: invoice.status,
        items: invoice.items
      })),
      ...simpleSales.map(sale => ({
        type: 'sale',
        id: sale._id,
        date: sale.saleDate,
        number: sale.invoiceNumber || '',
        name: sale.customerName,
        itemSummary: sale.description || '',
        amount: sale.amount,
        tax: sale.gst,
        total: sale.totalAmount,
        status: 'issued',
        items: sale.description ? [{ description: sale.description, quantity: 1, unitPrice: sale.amount, taxAmount: sale.gst, totalAmount: sale.totalAmount }] : []
      }))
    ].sort((a, b) => new Date(b.date) - new Date(a.date));

    const totals = records.reduce((sum, record) => {
      sum.amount += record.amount || 0;
      sum.tax += record.tax || 0;
      sum.total += record.total || 0;
      return sum;
    }, { amount: 0, tax: 0, total: 0 });

    res.render('sales-history', {
      user: req.user,
      records,
      filters: query,
      totals,
      message: query.message || null,
      formatDate
    });
  } catch (error) {
    console.error('Error loading sales history:', error);
    res.status(500).render('error', { message: 'Error loading sales history' });
  }
});

router.post('/sales-history/:type/:id/delete', ensureAuthenticated, async (req, res) => {
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      if (req.params.type === 'invoice') {
        const invoice = await Invoice.findOne({ _id: req.params.id, userId: req.user._id }).session(session);
        if (!invoice) throw new Error('Sale record not found');

        await restoreSoldStock(req.user._id, invoice.items, { session });
        await Invoice.deleteOne({ _id: invoice._id }).session(session);
      } else {
        const sale = await Sale.findOne({ _id: req.params.id, userId: req.user._id }).session(session);
        if (!sale) throw new Error('Sale record not found');

        if (sale.description) {
          await restoreSoldStock(req.user._id, [{
            description: sale.description,
            quantity: 1,
            unitPrice: sale.amount
          }], { session });
        }
        await Sale.deleteOne({ _id: sale._id }).session(session);
      }
    });

    res.redirect('/sales-history?message=Sale deleted and stock restored');
  } catch (error) {
    console.error('Error deleting sale:', error);
    res.redirect(`/sales-history?message=${encodeURIComponent(error.message || 'Unable to delete sale')}`);
  } finally {
    await session.endSession();
  }
});

router.get('/purchase-history', ensureAuthenticated, async (req, res) => {
  try {
    const query = req.query;
    const filter = {
      userId: req.user._id,
      ...getDateRange(query, 'purchaseDate'),
      ...getAmountRange(query, 'totalAmount')
    };

    if (query.name) {
      filter.vendorName = regex(query.name);
    }

    if (query.invoiceNumber) {
      filter.invoiceNumber = regex(query.invoiceNumber);
    }

    if (query.item) {
      filter['items.description'] = regex(query.item);
    }

    const purchases = await Purchase.find(filter).sort({ purchaseDate: -1, createdAt: -1 });
    const totals = purchases.reduce((sum, purchase) => {
      sum.amount += purchase.amount || 0;
      sum.tax += purchase.gst || 0;
      sum.total += purchase.totalAmount || 0;
      return sum;
    }, { amount: 0, tax: 0, total: 0 });

    res.render('purchase-history', {
      user: req.user,
      purchases,
      filters: query,
      totals,
      message: query.message || null,
      formatDate
    });
  } catch (error) {
    console.error('Error loading purchase history:', error);
    res.status(500).render('error', { message: 'Error loading purchase history' });
  }
});

router.post('/purchase-history/:id/delete', ensureAuthenticated, async (req, res) => {
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const purchase = await Purchase.findOne({ _id: req.params.id, userId: req.user._id }).session(session);
      if (!purchase) throw new Error('Purchase record not found');

      await removePurchasedStock(req.user._id, purchase.items, { session });
      await Purchase.deleteOne({ _id: purchase._id }).session(session);
    });

    res.redirect('/purchase-history?message=Purchase deleted and stock adjusted');
  } catch (error) {
    console.error('Error deleting purchase:', error);
    res.redirect(`/purchase-history?message=${encodeURIComponent(error.message || 'Unable to delete purchase')}`);
  } finally {
    await session.endSession();
  }
});

module.exports = router;
