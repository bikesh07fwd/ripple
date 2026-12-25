import express from 'express';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { requireAuth } from './middleware/requireAuth.js';
import { authRoutes } from './routes/authRoutes.js';
import { projectRoutes } from './routes/projectRoutes.js';

// Builds the app without connecting or listening, so tests can import it.
export const app = express();

// There is no global express.json(). It would reject a large import before the
// import routes could allow it, so each group of routes reads its own body.
app.use('/api/auth', express.json(), authRoutes);
app.use('/api/projects', requireAuth, projectRoutes);

app.use(notFoundHandler);
app.use(errorHandler); // must be last
