import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { chatRouter } from './routes/chat.js';
import { reportRouter } from './routes/report.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();
const PORT = process.env.PORT || 3457;

app.use(cors());
app.use(express.json());

// Debug route
app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api', chatRouter);
app.use('/api', reportRouter);

// Serve frontend static files in production
const frontendDist = path.resolve(__dirname, '../../frontend/dist');
app.use(express.static(frontendDist));
app.get('/{*path}', (_req, res) => {
  res.sendFile(path.join(frontendDist, 'index.html'));
});

const server = app.listen(Number(PORT), '0.0.0.0', () => {
  console.log(`🚗 fajnaporownywarka backend running on :${PORT}`);
});

// Keep process alive
process.on('SIGINT', () => {
  server.close();
  process.exit(0);
});
