// src/index.js
import { helper } from './utils/helper.js';
import { logger } from './utils/logger.js';
const config = require('./config.js');

export function main() {
  helper();
  logger.log('started');
  return config.get();
}
