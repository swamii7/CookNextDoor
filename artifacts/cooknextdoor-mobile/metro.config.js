const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const resolve = config.resolver.resolveRequest;
// The shared API client also serves the website on a different React version.
// Resolve its hooks against the mobile provider instead of the website's peers.
config.resolver.resolveRequest = (context, name, platform) => {
  const mobilePeer = /^(?:react|react-dom|@tanstack\/react-query)(?:\/|$)/.test(name);
  return (resolve ?? context.resolveRequest)(
    mobilePeer ? { ...context, originModulePath: path.join(__dirname, 'package.json') } : context,
    name,
    platform,
  );
};
module.exports = config;
