import crypto from 'node:crypto';
import { and, eq, gt, isNull, sql } from 'drizzle-orm';
import db from '../config/database.js';
import env from '../config/env.js';
import { customerAddresses, customers, passwordResetTokens, waitlistSubscribers } from '../../database/schema/index.js';
import { hashPassword, performDummyPasswordCheck, verifyPassword } from '../utils/auth.js';
import { normalizeEmail } from '../utils/emailValidator.js';
const safe = c => c && ({ id:c.id, firstName:c.firstName, lastName:c.lastName, email:c.email, phone:c.phone, sessionVersion:c.sessionVersion });
export async function getCustomerById(id) { const r=await db.select().from(customers).where(and(eq(customers.id,id),eq(customers.isActive,true))).limit(1); return safe(r[0]); }
export async function registerCustomer(data) {
	const email = normalizeEmail(data.email);
	const values = {
		firstName: data.firstName.trim(),
		lastName: data.lastName.trim(),
		email,
		phone: data.phone || null,
		passwordHash: hashPassword(data.password),
		isTest: env.NODE_ENV !== 'production' || env.PAYSTACK_SECRET_KEY.startsWith('sk_test_'),
		...(data.inviteToken ? { emailVerifiedAt: new Date() } : {}),
	};
	try {
		if (data.inviteToken) {
			const tokenHash = crypto.createHash('sha256').update(data.inviteToken).digest('hex');
			return await db.transaction(async (tx) => {
				const [invite] = await tx
					.select()
					.from(waitlistSubscribers)
					.where(and(
						eq(waitlistSubscribers.inviteTokenHash, tokenHash),
						gt(waitlistSubscribers.inviteExpiresAt, new Date()),
						isNull(waitlistSubscribers.convertedAt),
					))
					.for('update');
				if (!invite || invite.email !== email || invite.status === 'unsubscribed' || invite.bouncedAt) {
					const error = new Error('Invitation is invalid, expired, or does not match that email.');
					error.statusCode = 400;
					throw error;
				}
				const [customer] = await tx.insert(customers).values(values).returning();
				await tx.update(waitlistSubscribers)
					.set({ convertedAt: new Date(), inviteTokenHash: null, inviteExpiresAt: null })
					.where(eq(waitlistSubscribers.id, invite.id));
				return safe(customer);
			});
		}
		const [customer] = await db.insert(customers).values(values).returning();
		return safe(customer);
	} catch (error) {
		if (error.code === '23505') {
			const conflict = new Error('An account already exists for this email.');
			conflict.statusCode = 409;
			throw conflict;
		}
		throw error;
	}
}
export async function authenticateCustomer({email,password}) { const r=await db.select().from(customers).where(eq(customers.email,normalizeEmail(email))).limit(1); if(!r[0]){performDummyPasswordCheck(password);return null;} if(!r[0].isActive||!verifyPassword(password,r[0].passwordHash)) return null; await db.update(customers).set({lastLoginAt:new Date()}).where(eq(customers.id,r[0].id)); return safe(r[0]); }
export async function updateCustomer(id,data){const [c]=await db.update(customers).set(data).where(eq(customers.id,id)).returning();return safe(c);}
export async function listAddresses(customerId){return db.select().from(customerAddresses).where(eq(customerAddresses.customerId,customerId));}
export async function addAddress(customerId,data){return db.transaction(async tx=>{if(data.isDefault)await tx.update(customerAddresses).set({isDefault:false}).where(eq(customerAddresses.customerId,customerId));const [a]=await tx.insert(customerAddresses).values({...data,customerId}).returning();return a;});}
export async function updateAddress(customerId,id,data){return db.transaction(async tx=>{if(data.isDefault)await tx.update(customerAddresses).set({isDefault:false}).where(eq(customerAddresses.customerId,customerId));const [a]=await tx.update(customerAddresses).set(data).where(and(eq(customerAddresses.id,id),eq(customerAddresses.customerId,customerId))).returning();return a;});}
export async function deleteAddress(customerId,id){const r=await db.delete(customerAddresses).where(and(eq(customerAddresses.id,id),eq(customerAddresses.customerId,customerId))).returning({id:customerAddresses.id});return r.length>0;}
export async function createResetToken(email,secret){const r=await db.select().from(customers).where(eq(customers.email,normalizeEmail(email))).limit(1);if(!r[0])return null;const token=crypto.randomBytes(32).toString('base64url');const hash=crypto.createHmac('sha256',secret).update(token).digest('hex');await db.insert(passwordResetTokens).values({customerId:r[0].id,tokenHash:hash,expiresAt:new Date(Date.now()+3600000)});return {token,customer:safe(r[0])};}
export async function resetPassword(token,password,secret){const hash=crypto.createHmac('sha256',secret).update(token).digest('hex');const r=await db.select().from(passwordResetTokens).where(and(eq(passwordResetTokens.tokenHash,hash),isNull(passwordResetTokens.usedAt))).limit(1);if(!r[0]||r[0].expiresAt<=new Date()){const e=new Error('Reset token is invalid or expired.');e.statusCode=400;throw e;}await db.transaction(async tx=>{await tx.update(customers).set({passwordHash:hashPassword(password),sessionVersion:sql`session_version + 1`}).where(eq(customers.id,r[0].customerId));await tx.update(passwordResetTokens).set({usedAt:new Date()}).where(eq(passwordResetTokens.id,r[0].id));});}
