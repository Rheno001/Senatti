import { eq } from 'drizzle-orm';
import db from '../config/database.js';
import { adminUsers } from '../../database/schema/index.js';
import { normalizeEmail } from '../utils/emailValidator.js';
import { performDummyPasswordCheck, verifyPassword } from '../utils/auth.js';

/**
 * Authenticates an admin user with email and password.
 * Returns sanitized admin object on success, or { status: 'invalid' | 'forbidden', admin: null }.
 */
export async function authenticateAdmin({ email, password }) {
  const normalizedEmail = normalizeEmail(email);

  const rows = await db
    .select({
      id: adminUsers.id,
      email: adminUsers.email,
      fullName: adminUsers.fullName,
      passwordHash: adminUsers.passwordHash,
      role: adminUsers.role,
      isActive: adminUsers.isActive,
    })
    .from(adminUsers)
    .where(eq(adminUsers.email, normalizedEmail))
    .limit(1);

  if (rows.length === 0) {
    performDummyPasswordCheck(password);
    return { status: 'invalid', admin: null };
  }

  const user = rows[0];
  const passwordOk = verifyPassword(password, user.passwordHash);
  if (!passwordOk) {
    return { status: 'invalid', admin: null };
  }

  if (!user.isActive || user.role !== 'admin') {
    return { status: 'forbidden', admin: null };
  }

  await db
    .update(adminUsers)
    .set({ lastLoginAt: new Date() })
    .where(eq(adminUsers.id, user.id));

  return {
    status: 'ok',
    admin: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
    },
  };
}

/**
 * Fetches an active admin user by ID for session verification.
 */
export async function getActiveAdminById(id) {
  if (!id || typeof id !== 'string') {
    return null;
  }

  const rows = await db
    .select({
      id: adminUsers.id,
      email: adminUsers.email,
      fullName: adminUsers.fullName,
      role: adminUsers.role,
      isActive: adminUsers.isActive,
    })
    .from(adminUsers)
    .where(eq(adminUsers.id, id))
    .limit(1);

  if (rows.length === 0) {
    return null;
  }

  const user = rows[0];
  if (!user.isActive || user.role !== 'admin') {
    return null;
  }

  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
  };
}
