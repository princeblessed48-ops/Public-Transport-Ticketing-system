const fs = require('fs');
const path = require('path');

const detailsPath = path.resolve(__dirname, '../../shared/legalDetails.json');
const details = JSON.parse(fs.readFileSync(detailsPath, 'utf8'));
const placeholderPattern = /^\[OWNER TO CONFIRM:/;
const missing = Object.entries(details)
  .filter(([, value]) => typeof value !== 'string' || !value.trim() || placeholderPattern.test(value.trim()))
  .map(([key]) => key);

if (missing.length) {
  console.error(`Production build blocked: legal details remain placeholders: ${missing.join(', ')}`);
  process.exit(1);
}

console.log('Legal details configured');
