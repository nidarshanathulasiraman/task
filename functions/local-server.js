const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const express = require('express');
const { app } = require('./index');

const PORT = Number(process.env.PORT || 5001);
const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'prep-bot-5663e';
const REGION = process.env.FIREBASE_REGION || 'us-central1';

const wrapper = express();
wrapper.use(`/${PROJECT_ID}/${REGION}/api`, app);
wrapper.use('/api', app);

wrapper.listen(PORT, '127.0.0.1', () => {
  const apiKey = process.env.GEMINI_API_KEY;
  const geminiReady = Boolean(apiKey && apiKey.trim() && apiKey !== 'YOUR_GEMINI_API_KEY_HERE');
  console.log(`CareerAI Functions backend listening on http://127.0.0.1:${PORT}`);
  console.log(`Functions emulator path: http://127.0.0.1:${PORT}/${PROJECT_ID}/${REGION}/api`);
  console.log(`GEMINI_API_KEY configured: ${geminiReady}`);
});
