const { getDefaultConfig } = require('expo/metro-config');
const config = getDefaultConfig(__dirname);
if (process.env.ELEVATEU_NO_WATCHMAN === '1') config.resolver.useWatchman = false;
module.exports = config;
