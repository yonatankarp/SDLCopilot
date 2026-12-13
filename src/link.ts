import path from "node:path";
import { DEFAULT_PORT, defaultDataDir } from "./app.ts";
import { PRODUCT_NAME } from "./core/product.ts";
import { newToken, openInBrowser, tokenLink } from "./core/web/guard.ts";

// npm run link: a new key for the lab's page, for a new browser or one that lost its key. The old key stops
// working; the running server picks up the new one without a restart. Same DATA_DIR and PORT as the server.
const file = path.join(process.env.DATA_DIR ?? defaultDataDir(), "token-hash");
const link = tokenLink(Number(process.env.PORT ?? DEFAULT_PORT), newToken(file).token);
console.log(`${PRODUCT_NAME}: a new key. Opening the lab with it (other browsers need this link too):\n  ${link}`);
openInBrowser(link, (err) => err && console.error(`Could not open the browser: ${err.message}`));
