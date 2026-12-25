import mongoose from 'mongoose';

const DAYS_30 = 30 * 24 * 60 * 60;

// One paid AI request. Kept for two reasons: scanning the same project again is
// free, and we can count how many requests a user has made today.
const scanResultSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  inputHash: { type: String, required: true, index: true },
  result: { type: Object, default: null }, // null until the AI has answered
  createdAt: { type: Date, default: Date.now, expires: DAYS_30 }, // MongoDB deletes it later
});

export const ScanResult = mongoose.model('ScanResult', scanResultSchema);
