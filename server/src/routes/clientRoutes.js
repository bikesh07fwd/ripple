import path from 'node:path';
import express, { Router } from 'express';

// Serves the built React app, so production needs only this one server.
export function createClientRoutes(clientFolder) {
  const clientRoutes = Router();

  clientRoutes.use(express.static(clientFolder));

  // A URL such as /projects/123 is a page in React, not a file. We send
  // index.html and React Router shows the right page.
  clientRoutes.get('/{*page}', (req, res) => {
    res.sendFile(path.join(clientFolder, 'index.html'));
  });

  return clientRoutes;
}
