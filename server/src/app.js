import { fileURLToPath } from 'node:url';
import express from 'express';
import * as projectController from './controllers/projectController.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { requireAuth } from './middleware/requireAuth.js';
import { authRoutes } from './routes/authRoutes.js';
import { createClientRoutes } from './routes/clientRoutes.js';
import { projectRoutes } from './routes/projectRoutes.js';

// Builds the app without connecting or listening, so tests can import it.
export const app = express();

// There is no global express.json(). It would reject a large import before the
// import routes could allow it, so each group of routes reads its own body.
app.use('/api/auth', express.json(), authRoutes);
app.get('/api/overview', requireAuth, projectController.overview);
app.use('/api/projects', requireAuth, projectRoutes);
app.use('/api', notFoundHandler); // an unknown API route must not return the React page

// During development, Vite serves the client instead.
if (process.env.NODE_ENV === 'production') {
  app.use(createClientRoutes(fileURLToPath(new URL('../../client/dist', import.meta.url))));
}

app.use(notFoundHandler);
app.use(errorHandler); // must be last
