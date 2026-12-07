import dotenv from 'dotenv';

// Values are taken as written. What is already set wins over `.env`, which wins
// over the file of the mode
const base = dotenv.config({ path: '../../.env' }).parsed;

dotenv.config({
  path: base?.DEV
    ? base.PRODEV
      ? '../../.env.prodev'
      : '../../.env.dev'
    : '../../.env.prod',
});
