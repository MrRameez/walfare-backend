import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { User } from '../src/models/User.js';

async function createAdmin() {
  const missing = [];
  if (!env.MONGODB_URI) missing.push('MONGODB_URI');
  if (!env.ADMIN_EMAIL) missing.push('ADMIN_EMAIL');
  if (!env.ADMIN_PASSWORD) missing.push('ADMIN_PASSWORD');

  if (missing.length) {
    throw new Error(`Missing environment variable(s): ${missing.join(', ')}`);
  }
  if (env.ADMIN_PASSWORD.length < 12) {
    throw new Error('ADMIN_PASSWORD must be at least 12 characters long.');
  }

  await mongoose.connect(env.MONGODB_URI, {
    serverSelectionTimeoutMS: 10000,
  });

  const existing = await User.findOne({ email: env.ADMIN_EMAIL });
  if (existing) {
    if (existing.role === 'admin') {
      console.log(`Admin account already exists: ${existing.email}`);
      return;
    }
    throw new Error(
      `The email ${env.ADMIN_EMAIL} already belongs to a non-admin account. Use a different ADMIN_EMAIL.`
    );
  }

  const password = await bcrypt.hash(env.ADMIN_PASSWORD, 12);
  const admin = await User.create({
    name: env.ADMIN_NAME,
    email: env.ADMIN_EMAIL,
    password,
    phone: env.ADMIN_PHONE,
    role: 'admin',
    organizationName: 'FoodBridge AI',
    accountType: 'Administrator',
    address: env.ADMIN_ADDRESS,
    city: env.ADMIN_CITY,
    isEmailVerified: true,
    isBlocked: false,
  });

  console.log(`Admin account created successfully: ${admin.email}`);
}

createAdmin()
  .catch((error) => {
    console.error('Admin creation failed:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect().catch(() => {});
  });
