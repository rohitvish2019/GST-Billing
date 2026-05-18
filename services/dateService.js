function pad(value) {
  return String(value).padStart(2, '0');
}

function formatDate(date) {
  if (!date) return '';

  const value = new Date(date);
  if (Number.isNaN(value.getTime())) return '';

  return `${pad(value.getDate())}-${pad(value.getMonth() + 1)}-${value.getFullYear()}`;
}

function parseDateInput(value) {
  if (!value) return null;

  const input = String(value).trim();
  const ddmmyyyy = input.match(/^(\d{2})-(\d{2})-(\d{4})$/);

  if (ddmmyyyy) {
    const [, day, month, year] = ddmmyyyy;
    return buildDate(Number(year), Number(month), Number(day));
  }

  const yyyymmdd = input.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (yyyymmdd) {
    const [, year, month, day] = yyyymmdd;
    return buildDate(Number(year), Number(month), Number(day));
  }

  const parsed = new Date(input);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function buildDate(year, month, day) {
  const date = new Date(year, month - 1, day);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return date;
}

function todayInputValue() {
  return formatDate(new Date());
}

module.exports = {
  formatDate,
  parseDateInput,
  todayInputValue
};
