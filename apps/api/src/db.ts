import { PrismaClient, Prisma } from "@prisma/client";
export const db = new PrismaClient();
export type Tx = Prisma.TransactionClient;
export const isUnique = (e: unknown) => (e as any)?.code === "P2002";
export class HttpError extends Error { constructor(public status: number, message: string) { super(message); } }
