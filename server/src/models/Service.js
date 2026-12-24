import mongoose from 'mongoose';
import { toJSON } from './toJSON.js';

const serviceSchema = new mongoose.Schema(
  {
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
    name: { type: String, required: true, trim: true },
    owner: { type: String, required: true, trim: true }, // a person or team, as free text
    criticality: { type: String, enum: ['low', 'medium', 'high'], required: true },
  },
  { toJSON },
);

// A service name can be used only once in a project.
serviceSchema.index({ project: 1, name: 1 }, { unique: true });

export const Service = mongoose.model('Service', serviceSchema);
