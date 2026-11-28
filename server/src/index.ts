import { createApp } from './app.js';
import { config } from './config.js';

const app = createApp();

app.listen(config.port, config.host, () => {
  console.info(
    `[CleanAir API] Listening on http://${config.host}:${config.port} (Gemini: ${
      config.geminiApiKey ? config.geminiModel : 'deterministic-fallback'
    })`
  );
});
