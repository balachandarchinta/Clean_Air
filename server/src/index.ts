import { createApp } from './app.js';
import { config } from './config.js';

const app = createApp();

app.listen(config.port, '127.0.0.1', () => {
  console.info(
    `[CleanAir API] Listening on http://127.0.0.1:${config.port} (Gemini: ${
      config.geminiApiKey ? config.geminiModel : 'deterministic-fallback'
    })`
  );
});
