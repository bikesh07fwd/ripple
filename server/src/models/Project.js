import mongoose from 'mongoose';
import { toJSON } from './toJSON.js';

const projectSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  },
  { toJSON },
);

export const Project = mongoose.model('Project', projectSchema);
