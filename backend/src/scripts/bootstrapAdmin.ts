import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../config/db';
import { User } from '../models/User';

/**
 * Controlled first-run Admin bootstrap script.
 * Reads ADMIN_BOOTSTRAP_EMAIL and ADMIN_BOOTSTRAP_PASSWORD from environment variables.
 * Never hardcodes production credentials.
 */
async function bootstrapAdmin() {
  const email = process.env.ADMIN_BOOTSTRAP_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_BOOTSTRAP_PASSWORD;

  if (!email || !password || password.length < 8) {
    console.error(
      'Set ADMIN_BOOTSTRAP_EMAIL and ADMIN_BOOTSTRAP_PASSWORD (min 8 chars) in environment variables.'
    );
    process.exit(1);
  }

  await connectDatabase();

  const existingAdmin = await User.findOne({ role: 'ADMIN' });
  if (existingAdmin) {
    console.log(`[ROXFLOW Bootstrap] Admin account already exists (${existingAdmin.email}).`);
    await disconnectDatabase();
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  await User.create({
    name: 'ROXFLOW Admin',
    email,
    passwordHash,
    role: 'ADMIN',
    designation: 'Administrator',
    isActive: true,
    invitationStatus: 'ACTIVE',
    mustChangePassword: true,
  });

  console.log(`[ROXFLOW Bootstrap] Initial Admin created (${email}). Password change required on first login.`);
  await disconnectDatabase();
}

bootstrapAdmin().catch((err) => {
  console.error('[ROXFLOW Bootstrap] Error:', err);
  process.exit(1);
});
