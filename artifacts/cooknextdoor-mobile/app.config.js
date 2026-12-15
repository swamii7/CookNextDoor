const fs = require('node:fs');
const path = require('node:path');

// Expo passes the resolved static app.json as config. FCM is optional in preview.
module.exports = ({ config }) => {
  if (!fs.existsSync(path.join(__dirname, 'google-services.json'))) return config;
  return { ...config, android: { ...config.android, googleServicesFile: './google-services.json' } };
};
