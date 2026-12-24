import mongoose from 'mongoose';
import { Dependency } from '../models/Dependency.js';
import { Project } from '../models/Project.js';
import { Service } from '../models/Service.js';
import { User } from '../models/User.js';

export async function connectDb(uri) {
  await mongoose.connect(uri);

  // init() builds the indexes. We wait for it because the unique indexes
  // are what block duplicate emails, service names and links.
  await Promise.all([User.init(), Project.init(), Service.init(), Dependency.init()]);
}
