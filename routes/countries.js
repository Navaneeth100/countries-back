const express = require('express');
const router = express.Router();
const axios = require('axios');
const Country = require('../models/Country');

const REST_URL = 'https://www.apicountries.com/countries';

function transform(item) {
  return {
    cca2: (item.cca2 || item.alpha2Code || '').toString().toUpperCase(),
    name: item.name,
    flags: { svg: item.flag || '' }, 
    region: item.region || '',
    capital: Array.isArray(item.capital) ? item.capital : (item.capital ? [item.capital] : []),
    population: item.population || 0,
    timezones: item.timezones || [],
    currencies: item.currencies || {},
    languages: item.languages || {},
    latlng: item.latlng || [],
    raw: item
  };
}

router.get('/', async (req, res) => {
  try {
    const { page = 1, limit = 24, region, name, capital, timezone } = req.query;
    console.log('[GET /] Query params:', req.query);

    const pageNum = Math.max(1, parseInt(page));
    const lim = Math.max(1, Math.min(100, parseInt(limit)));

    const dbFilter = {};
    if (region) dbFilter.region = region;
    if (name) dbFilter.name = new RegExp(name, 'i');
    if (capital) dbFilter.capital = new RegExp(capital, 'i');
    if (timezone) dbFilter.timezones = timezone;
    console.log('[GET /] MongoDB filter:', dbFilter);

    const skip = (pageNum - 1) * lim;
    const cached = await Country.find(dbFilter).sort({ name: 1 }).skip(skip).limit(lim).lean();
    console.log(`[GET /] Found ${cached.length} countries in DB cache`);

    if (cached && cached.length) {
      const totalCount = await Country.countDocuments(dbFilter);
      return res.json({ source: 'db', data: cached, total: totalCount });
    }

    const url = `${REST_URL}`;
    console.log('[GET /] Fetching from REST API:', url);
    const resp = await axios.get(url);
    const all = resp.data.map(transform);
    console.log('[GET /] Fetched and transformed', all.length, 'countries from API');

    await Promise.all(all.map(async (item) => {
      try {
        await Country.updateOne({ cca2: item.cca2 }, { $set: { ...item, updatedAt: new Date() } }, { upsert: true });
      } catch (e) {
        console.error('[GET /] Failed to update DB for:', item.cca2, e.message);
      }
    }));

    let result = all;
    if (region) result = result.filter(c => c.region === region);
    if (name) result = result.filter(c => c.name && c.name.toLowerCase().includes(name.toLowerCase()));
    if (capital) result = result.filter(c => c.capital && c.capital.join(' ').toLowerCase().includes(capital.toLowerCase()));
    if (timezone) result = result.filter(c => c.timezones && c.timezones.includes(timezone));
    console.log(`[GET /] Filtered down to ${result.length} countries after query params`);

    const paged = result.slice(skip, skip + lim);
    res.json({ source: 'api', data: paged, total: result.length });
  } catch (err) {
    console.error('[GET /] Error:', err.message);
    res.status(500).json({ error: 'Server error fetching countries' });
  }
});

router.get('/:code', async (req, res) => {
  try {
    const code = req.params.code.toUpperCase();
    console.log(`[GET /${code}] Request for country code:`, code);

    const cached = await Country.findOne({ cca2: code }).lean();
    if (cached) {
      console.log(`[GET /${code}] Found country in DB cache`);
      return res.json({ source: 'db', data: cached });
    }

    const url = `${REST_URL}/${code}`;
    console.log(`[GET /${code}] Fetching from REST API:`, url);
    const resp = await axios.get(url);
    const item = transform(resp.data);

    await Country.updateOne({ cca2: item.cca2 }, { $set: { ...item, updatedAt: new Date() } }, { upsert: true });
    console.log(`[GET /${code}] Saved country to DB cache`);

    res.json({ source: 'api', data: item });
  } catch (err) {
    console.error(`[GET /${req.params.code}] Error:`, err.message);
    if (err.response && err.response.status === 404) return res.status(404).json({ error: 'Country not found' });
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
