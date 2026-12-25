import mongoose from 'mongoose';
import { connectDb } from '../src/config/db.js';
import { checkEnv } from '../src/config/env.js';
import { DEMO_EMAIL, DEMO_PASSWORD, seedDemo } from './seedDemo.js';

checkEnv();
await connectDb(process.env.MONGODB_URI);
await seedDemo();
await mongoose.disconnect();

console.log(`Demo data is ready. Log in with ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
