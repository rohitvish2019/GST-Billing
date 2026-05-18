// Unit conversion service
// All quantities are stored in base units (mg for weight, ml for volume)

// Define unit categories and their conversions
const UNIT_CONVERSIONS = {
  // Weight units (base: mg)
  weight: {
    mg: 1,
    g: 1000,
    kg: 1000000,
    ton: 1000000000
  },
  // Volume units (base: ml)
  volume: {
    ml: 1,
    l: 1000,
    liter: 1000,
    gallon: 3785.41  // US gallon
  },
  // Piece/Count (base: piece)
  count: {
    piece: 1,
    dozen: 12,
    box: 1  // Assuming 1 box = 1 unit, can be customized
  }
};

// Define which units belong to which category
const UNIT_CATEGORIES = {
  // Weight units
  mg: 'weight', g: 'weight', kg: 'weight', ton: 'weight',
  // Volume units
  ml: 'volume', l: 'volume', liter: 'volume', gallon: 'volume',
  // Count units
  piece: 'count', dozen: 'count', box: 'count'
};

/**
 * Convert quantity from one unit to another
 * @param {number} quantity - The quantity to convert
 * @param {string} fromUnit - Source unit (e.g., 'liter', 'kg')
 * @param {string} toUnit - Target unit (e.g., 'ml', 'g')
 * @returns {number} Converted quantity
 */
function convertUnit(quantity, fromUnit, toUnit) {
  if (!fromUnit || !toUnit) {
    throw new Error('Both fromUnit and toUnit are required');
  }

  const normalizedFrom = fromUnit.toLowerCase().trim();
  const normalizedTo = toUnit.toLowerCase().trim();

  if (normalizedFrom === normalizedTo) {
    return quantity;
  }

  const fromCategory = UNIT_CATEGORIES[normalizedFrom];
  const toCategory = UNIT_CATEGORIES[normalizedTo];

  if (!fromCategory || !toCategory) {
    throw new Error(`Unknown unit: ${normalizedFrom} or ${normalizedTo}`);
  }

  if (fromCategory !== toCategory) {
    throw new Error(`Cannot convert ${normalizedFrom} to ${normalizedTo} - different unit categories`);
  }

  const conversionFactors = UNIT_CONVERSIONS[fromCategory];
  const fromFactor = conversionFactors[normalizedFrom];
  const toFactor = conversionFactors[normalizedTo];

  // Convert to base unit first, then to target unit
  const baseQuantity = quantity * fromFactor;
  return baseQuantity / toFactor;
}

/**
 * Convert price per unit from one unit to another
 * @param {number} price - Price per fromUnit
 * @param {string} fromUnit - Source unit
 * @param {string} toUnit - Target unit
 * @returns {number} Price per toUnit
 */
function convertPrice(price, fromUnit, toUnit) {
  if (!fromUnit || !toUnit) {
    throw new Error('Both fromUnit and toUnit are required');
  }

  const normalizedFrom = fromUnit.toLowerCase().trim();
  const normalizedTo = toUnit.toLowerCase().trim();

  if (normalizedFrom === normalizedTo) {
    return price;
  }

  const fromCategory = UNIT_CATEGORIES[normalizedFrom];
  const toCategory = UNIT_CATEGORIES[normalizedTo];

  if (!fromCategory || !toCategory) {
    throw new Error(`Unknown unit: ${normalizedFrom} or ${normalizedTo}`);
  }

  if (fromCategory !== toCategory) {
    throw new Error(`Cannot convert price from ${normalizedFrom} to ${normalizedTo} - different unit categories`);
  }

  const conversionFactors = UNIT_CONVERSIONS[fromCategory];
  const fromFactor = conversionFactors[normalizedFrom];
  const toFactor = conversionFactors[normalizedTo];

  // Price per target = price per source * (targetFactor / sourceFactor)
  return price * (toFactor / fromFactor);
}

/**
 * Convert quantity to base unit
 * @param {number} quantity - The quantity to convert
 * @param {string} unit - The unit to convert from
 * @returns {object} { quantity, unit } in base unit
 */
function toBaseUnit(quantity, unit) {
  if (!unit) {
    return { quantity, unit: 'piece' };
  }

  const normalizedUnit = unit.toLowerCase().trim();
  const category = UNIT_CATEGORIES[normalizedUnit];

  if (!category) {
    throw new Error(`Unknown unit: ${normalizedUnit}`);
  }

  const baseUnit = Object.keys(UNIT_CONVERSIONS[category])[0];
  const convertedQuantity = convertUnit(quantity, normalizedUnit, baseUnit);

  return { quantity: convertedQuantity, unit: baseUnit };
}

/**
 * Get all available units
 * @returns {object} Units grouped by category
 */
function getAvailableUnits() {
  return UNIT_CONVERSIONS;
}

/**
 * Get units for a specific category
 * @param {string} category - 'weight', 'volume', or 'count'
 * @returns {array} List of units
 */
function getUnitsForCategory(category) {
  const cat = category.toLowerCase().trim();
  if (!UNIT_CONVERSIONS[cat]) {
    throw new Error(`Unknown category: ${cat}`);
  }
  return Object.keys(UNIT_CONVERSIONS[cat]);
}

/**
 * Validate if a unit is valid
 * @param {string} unit - Unit to validate
 * @returns {boolean}
 */
function isValidUnit(unit) {
  return unit && UNIT_CATEGORIES[unit.toLowerCase().trim()] !== undefined;
}

module.exports = {
  convertUnit,
  convertPrice,
  toBaseUnit,
  getAvailableUnits,
  getUnitsForCategory,
  isValidUnit,
  UNIT_CATEGORIES,
  UNIT_CONVERSIONS
};
