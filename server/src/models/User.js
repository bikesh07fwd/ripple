import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  // select: false leaves the hash out of queries unless we ask for it.
  passwordHash: { type: String, required: true, select: false },
});

export const User = mongoose.model('User', userSchema);
