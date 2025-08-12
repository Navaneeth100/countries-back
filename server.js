require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const countriesRoute = require('./routes/countries'); // your countries router

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 5000;
const MONGODB = process.env.MONGODB_URI || 'mongodb://localhost:27017/countriesdb';

mongoose
  .connect(MONGODB, { useNewUrlParser: true, useUnifiedTopology: true })
  .then(() => console.log('MongoDB connected'))
  .catch((err) => console.error('MongoDB connection error', err));

app.use('/api/countries', countriesRoute);

app.get('/', (req, res) => res.send('Country backend running'));

app.listen(PORT, () => console.log(`Server listening on port ${PORT}`));
