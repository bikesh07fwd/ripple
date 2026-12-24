import mongoose from 'mongoose';
import { toJSON } from './toJSON.js';

// `source` DEPENDS ON `target`, so a failure travels from target to source.
const dependencySchema = new mongoose.Schema(
  {
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
    source: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true },
    target: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true },
    type: { type: String, enum: ['hard', 'soft'], required: true },
  },
  { toJSON },
);

// `type` is not in the index, so one pair cannot be both hard and soft.
dependencySchema.index({ project: 1, source: 1, target: 1 }, { unique: true });

export const Dependency = mongoose.model('Dependency', dependencySchema);
