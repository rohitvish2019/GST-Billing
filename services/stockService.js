const Stock = require('../models/Stock');
const { convertUnit, convertPrice, toBaseUnit } = require('./unitService');

function normalizeItemName(name) {
  return String(name || '').trim().replace(/\s+/g, ' ').toLowerCase();
}

function formatStockItems(items) {
  const stockMap = new Map();

  (Array.isArray(items) ? items : [])
    .map(item => {
      let quantity = parseFloat(item.quantity) || 0;
      const originalUnit = (item.unit || 'piece').toLowerCase().trim();
      let unit = originalUnit;
      let unitPrice = parseFloat(item.unitPrice) || 0;
      let salePrice = parseFloat(item.salePrice) || 0;

      if (unit && unit !== 'piece') {
        try {
          const baseUnitData = toBaseUnit(quantity, unit);
          quantity = baseUnitData.quantity;
          unitPrice = convertPrice(unitPrice, originalUnit, baseUnitData.unit);
          salePrice = convertPrice(salePrice, originalUnit, baseUnitData.unit);
          unit = baseUnitData.unit;
        } catch (e) {
          unit = 'piece';
        }
      }

      return {
        itemName: String(item.description || '').trim(),
        normalizedName: normalizeItemName(item.description),
        quantity: quantity,
        unit: unit,
        unitPrice: unitPrice,
        salePrice: salePrice,
        displayUnit: originalUnit || 'piece'
      };
    })
    .filter(item => item.itemName && item.quantity > 0)
    .forEach(item => {
      const existing = stockMap.get(item.normalizedName);

      if (existing) {
        existing.quantity += item.quantity;
        existing.unitPrice = item.unitPrice;
        existing.salePrice = item.salePrice;
        existing.itemName = item.itemName;
        existing.displayUnit = item.displayUnit;
      } else {
        stockMap.set(item.normalizedName, item);
      }
    });

  return Array.from(stockMap.values());
}

async function increaseStock(userId, items, options = {}) {
  const stockItems = formatStockItems(items);
  if (stockItems.length === 0) return;

  await Stock.bulkWrite(stockItems.map(item => ({
    updateOne: {
      filter: { userId, normalizedName: item.normalizedName },
      update: {
        $set: {
          itemName: item.itemName,
          unit: item.unit,
          displayUnit: item.displayUnit,
          lastPurchasePrice: item.unitPrice,
          salePrice: item.salePrice,
          updatedAt: new Date()
        },
        $inc: {
          quantity: item.quantity,
          totalPurchased: item.quantity
        }
      },
      upsert: true
    }
  })), options);
}

async function decreaseStock(userId, items, options = {}) {
  const stockItems = formatStockItems(items);
  if (stockItems.length === 0) return;

  const names = stockItems.map(item => item.normalizedName);
  const stocks = await Stock.find({ userId, normalizedName: { $in: names } }).session(options.session || null);
  const stockMap = new Map(stocks.map(stock => [stock.normalizedName, stock]));
  const shortages = [];

  stockItems.forEach(item => {
    const stock = stockMap.get(item.normalizedName);
    const available = stock ? stock.quantity : 0;

    if (available < item.quantity) {
      const availableDisplay = stock ? `${available} ${stock.unit}` : '0 units';
      const requiredDisplay = `${item.quantity} ${item.unit}`;
      shortages.push(`${item.itemName}: available ${availableDisplay}, required ${requiredDisplay}`);
    }
  });

  if (shortages.length > 0) {
    const error = new Error(`Insufficient stock for ${shortages.join('; ')}`);
    error.code = 'INSUFFICIENT_STOCK';
    throw error;
  }

  await Stock.bulkWrite(stockItems.map(item => ({
    updateOne: {
      filter: { userId, normalizedName: item.normalizedName },
      update: {
        $set: {
          itemName: item.itemName,
          lastSalePrice: item.unitPrice,
          updatedAt: new Date()
        },
        $inc: {
          quantity: -item.quantity,
          totalSold: item.quantity
        }
      }
    }
  })), options);
}

async function restoreSoldStock(userId, items, options = {}) {
  const stockItems = formatStockItems(items);
  if (stockItems.length === 0) return;

  await Stock.bulkWrite(stockItems.map(item => ({
    updateOne: {
      filter: { userId, normalizedName: item.normalizedName },
      update: {
        $set: {
          itemName: item.itemName,
          unit: item.unit,
          displayUnit: item.displayUnit,
          updatedAt: new Date()
        },
        $inc: {
          quantity: item.quantity,
          totalSold: -item.quantity
        }
      },
      upsert: true
    }
  })), options);
}

async function removePurchasedStock(userId, items, options = {}) {
  const stockItems = formatStockItems(items);
  if (stockItems.length === 0) return;

  const names = stockItems.map(item => item.normalizedName);
  const stocks = await Stock.find({ userId, normalizedName: { $in: names } }).session(options.session || null);
  const stockMap = new Map(stocks.map(stock => [stock.normalizedName, stock]));
  const shortages = [];

  stockItems.forEach(item => {
    const stock = stockMap.get(item.normalizedName);
    const available = stock ? stock.quantity : 0;

    if (available < item.quantity) {
      const availableDisplay = stock ? `${available} ${stock.unit}` : '0 units';
      const purchaseDisplay = `${item.quantity} ${item.unit}`;
      shortages.push(`${item.itemName}: available ${availableDisplay}, purchase quantity ${purchaseDisplay}`);
    }
  });

  if (shortages.length > 0) {
    const error = new Error(`Cannot delete purchase because stock was already sold for ${shortages.join('; ')}`);
    error.code = 'STOCK_ALREADY_SOLD';
    throw error;
  }

  await Stock.bulkWrite(stockItems.map(item => ({
    updateOne: {
      filter: { userId, normalizedName: item.normalizedName },
      update: {
        $set: {
          itemName: item.itemName,
          updatedAt: new Date()
        },
        $inc: {
          quantity: -item.quantity,
          totalPurchased: -item.quantity
        }
      }
    }
  })), options);
}

module.exports = {
  decreaseStock,
  increaseStock,
  normalizeItemName,
  removePurchasedStock,
  restoreSoldStock
};
