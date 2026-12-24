import { app } from './app.js';
import { connectDb } from './config/db.js';
import { checkEnv } from './config/env.js';

checkEnv();
await connectDb(process.env.MONGODB_URI);

const port = process.env.PORT || 4000;
app.listen(port, () => console.log(`Server listening on http://localhost:${port}`));
