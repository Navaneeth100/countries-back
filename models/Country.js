const mongoose = require('mongoose');

const CountrySchema = new mongoose.Schema({
  cca2: { type: String, index: true, unique: true, required: true },
  name: String,
  flags: Object,
  region: String,
  capital: [String],
  population: Number,
  timezones: [String],
  currencies: Object,
  languages: Object,
  latlng: [Number],
  raw: Object,
  updatedAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Country', CountrySchema);
