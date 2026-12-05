// Vercel entry: the Express app of agents/service.ts (x402 briefs for kopi and ramai).
import express from 'express';
import { app } from './agents/service.ts';

const server = express();
server.use(app);
export default server;
