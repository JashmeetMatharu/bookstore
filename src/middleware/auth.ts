import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { roles, users } from '../db/schema.ts';

export interface DbUser {
  id: number;
  uid: string;
  email: string;
  username: string;
  fullName: string;
  avatarUrl: string | null;
  bio: string | null;
  roleId: number;
  roleName: string;
  isActive: boolean;
}

export interface AuthRequest extends Request {
  firebaseUser?: DecodedIdToken;
  dbUser?: DbUser;
}

export async function ensureRole(name: 'admin' | 'customer', description: string) {
  const existing = await db.select().from(roles).where(eq(roles.name, name)).limit(1);
  if (existing.length > 0) return existing[0];
  const inserted = await db
    .insert(roles)
    .values({ name, description })
    .onConflictDoNothing()
    .returning();
  if (inserted.length > 0) return inserted[0];
  const fallback = await db.select().from(roles).where(eq(roles.name, name)).limit(1);
  return fallback[0];
}

function buildUsername(email: string, uid: string): string {
  const base = (email.split('@')[0] || 'reader')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 18);
  const suffix = uid.slice(0, 5).toLowerCase();
  return `${base || 'reader'}_${suffix}`;
}

export async function syncFirebaseUser(decoded: DecodedIdToken): Promise<DbUser> {
  const email = (decoded.email || `${decoded.uid}@literaryhaven.local`).toLowerCase();
  const displayName =
    decoded.name?.trim() || email.split('@')[0]?.replace(/[._-]/g, ' ') || 'Reader';

  // Ensure both roles exist
  const adminRole = await ensureRole('admin', 'Full bookstore administration and analytics access');
  const customerRole = await ensureRole('customer', 'Standard reader account with personal library');

  // Check if user already exists by UID or email
  const existingByUid = await db
    .select({
      id: users.id,
      uid: users.uid,
      email: users.email,
      username: users.username,
      fullName: users.fullName,
      avatarUrl: users.avatarUrl,
      bio: users.bio,
      roleId: users.roleId,
      roleName: roles.name,
      isActive: users.isActive,
    })
    .from(users)
    .innerJoin(roles, eq(users.roleId, roles.id))
    .where(eq(users.uid, decoded.uid))
    .limit(1);

  if (existingByUid.length > 0) {
    return existingByUid[0];
  }

  // First authenticated user becomes admin automatically (or matches optional ADMIN_EMAIL env var)
  const adminEmailEnv = process.env['ADMIN_EMAIL']?.trim().toLowerCase();
  const existingUsersCount = await db.select({ id: users.id }).from(users).limit(1);
  const shouldBeAdmin =
    (adminEmailEnv && email === adminEmailEnv) || existingUsersCount.length === 0;

  const targetRole = shouldBeAdmin ? adminRole : customerRole;
  const username = buildUsername(email, decoded.uid);

  const inserted = await db
    .insert(users)
    .values({
      uid: decoded.uid,
      email,
      username,
      fullName: displayName,
      avatarUrl: decoded.picture || null,
      roleId: targetRole.id,
    })
    .onConflictDoUpdate({
      target: users.uid,
      set: {
        email,
        updatedAt: new Date(),
      },
    })
    .returning();

  const row = inserted[0];
  return {
    id: row.id,
    uid: row.uid,
    email: row.email,
    username: row.username,
    fullName: row.fullName,
    avatarUrl: row.avatarUrl,
    bio: row.bio,
    roleId: row.roleId,
    roleName: targetRole.name,
    isActive: row.isActive,
  };
}

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next();
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    next();
    return;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.firebaseUser = decoded;
    req.dbUser = await syncFirebaseUser(decoded);
  } catch (err) {
    console.warn('Optional auth token rejected:', err instanceof Error ? err.message : err);
  }
  next();
};

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Please sign in to continue.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Please sign in to continue.' });
    return;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.firebaseUser = decoded;
    const dbUser = await syncFirebaseUser(decoded);
    if (!dbUser.isActive) {
      res.status(403).json({ error: 'This account has been deactivated.' });
      return;
    }
    req.dbUser = dbUser;
    next();
  } catch (err) {
    console.error('Error verifying Firebase ID token:', err);
    res.status(401).json({ error: 'Your session expired. Please sign in again.' });
  }
};

export const requireAdmin = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): void => {
  if (!req.dbUser) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (req.dbUser.roleName !== 'admin') {
    res.status(403).json({ error: 'Administrator access required.' });
    return;
  }
  next();
};
