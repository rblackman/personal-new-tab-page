import { z } from "zod";

/**
 * Turns off Zod's compiled fast path, which needs `new Function`. The extension's CSP blocks that,
 * so Zod's probe for it logs a CSP violation on every page and in the service worker, and the
 * stores' reviewers see those errors. Zod reads this setting when a schema is created, so each
 * entry point imports this module before anything that defines a schema.
 */
z.config({ jitless: true });
