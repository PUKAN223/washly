import { db, isUnique, HttpError, type Tx } from "./db";

/**
 * Every balance change = one unique-keyed ledger row + one guarded UPDATE in the SAME DB transaction.
 * Replaying a key hits the unique index, the whole transaction rolls back, and nothing is applied twice.
 */
async function once<T>(fn: (tx: Tx) => Promise<T>): Promise<{ applied: boolean; value?: T }> {
  try { return { applied: true, value: await db.$transaction(fn) }; }
  catch (e) { if (isUnique(e)) return { applied: false }; throw e; }
}

export const topup = (userId: string, amount: number, clientKey: string) =>
  once(async (tx) => {
    await tx.walletTx.create({ data: { userId, type: "TOPUP", amount, idempotencyKey: `topup:${userId}:${clientKey}` } });
    await tx.wallet.update({ where: { userId }, data: { balance: { increment: amount } } });
  });

/** Used inside the booking transaction. Throws 402 if available credit is insufficient. */
export async function hold(tx: Tx, userId: string, amount: number, bookingId: string) {
  const n = await tx.$executeRaw`UPDATE "Wallet" SET held = held + ${amount} WHERE "userId" = ${userId} AND balance - held >= ${amount}`;
  if (n === 0) throw new HttpError(402, "insufficient credits");
  await tx.walletTx.create({ data: { userId, type: "HOLD", amount, bookingId, idempotencyKey: `hold:${bookingId}` } });
}
export async function releaseTx(tx: Tx, userId: string, amount: number, bookingId: string) {
  await tx.walletTx.create({ data: { userId, type: "RELEASE", amount, bookingId, idempotencyKey: `release:${bookingId}` } });
  await tx.wallet.update({ where: { userId }, data: { held: { decrement: amount } } });
}
export async function captureTx(tx: Tx, userId: string, amount: number, bookingId: string) {
  await tx.walletTx.create({ data: { userId, type: "CAPTURE", amount, bookingId, idempotencyKey: `capture:${bookingId}` } });
  await tx.wallet.update({ where: { userId }, data: { balance: { decrement: amount }, held: { decrement: amount } } });
}
export async function refundTx(tx: Tx, userId: string, amount: number, bookingId: string) {
  await tx.walletTx.create({ data: { userId, type: "REFUND", amount, bookingId, idempotencyKey: `refund:${bookingId}` } });
  await tx.wallet.update({ where: { userId }, data: { balance: { increment: amount } } });
}
