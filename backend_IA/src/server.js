import { createApp } from './app.js';
import { readConfig } from './config/env.js';
const config = readConfig();
createApp(config).listen(
  config.port,
  config.host,
  () => console.log(`Fixly IA: http://${config.host}:${config.port} (${config.provider})`)
);
