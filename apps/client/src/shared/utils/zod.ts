import { z } from 'zod';

// Zod compiles faster parsers with `new Function`, and tries it as schemas are
// made. The site's Content-Security-Policy refuses that, and the browser reports
// each try: so it is told not to. Every schema of the client takes `z` from here
// (lint enforced), which is what runs this first
z.config({ jitless: true });

export { z };
