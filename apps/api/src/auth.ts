import { Elysia, t } from "elysia";
import { jwt } from "@elysiajs/jwt";
import { db, HttpError } from "./db";

const secret = process.env.JWT_SECRET;
if (!secret || secret === "dev-only-change-me" && process.env.NODE_ENV === "production") throw new Error("JWT_SECRET must be set");

export type AuthUser = { id: string; role: "USER" | "ADMIN" };

export const auth = new Elysia({ name: "auth" })
  .use(jwt({ name: "jwt", secret: secret!, exp: "7d" }))
  .derive({ as: "global" }, async ({ jwt, headers }) => {
    const h = headers.authorization ?? "";
    const payload = h.startsWith("Bearer ") ? await jwt.verify(h.slice(7)) : false;
    const user: AuthUser | null = payload ? { id: String(payload.sub), role: payload.role as AuthUser["role"] } : null;
    return { user };
  })
  .post("/api/auth/register", async ({ body, jwt, set }) => {
    const email = body.email.trim().toLowerCase();
    if (await db.user.findUnique({ where: { email } })) throw new HttpError(409, "email already registered");
    const u = await db.user.create({ data: { email, name: body.name, passwordHash: await Bun.password.hash(body.password), wallet: { create: {} } } });
    set.status = 201;
    return { token: await jwt.sign({ sub: u.id, role: u.role }), user: { id: u.id, email, name: u.name, role: u.role, avatar: u.avatar } };
  }, { body: t.Object({ email: t.String({ format: "email" }), password: t.String({ minLength: 8, maxLength: 128 }), name: t.String({ minLength: 1, maxLength: 80 }) }) })
  .post("/api/auth/login", async ({ body, jwt }) => {
    const u = await db.user.findUnique({ where: { email: body.email.trim().toLowerCase() } });
    // same error for unknown email / wrong password
    if (!u || !(await Bun.password.verify(body.password, u.passwordHash))) throw new HttpError(401, "invalid credentials");
    return { token: await jwt.sign({ sub: u.id, role: u.role }), user: { id: u.id, email: u.email, name: u.name, role: u.role, avatar: u.avatar } };
  }, { body: t.Object({ email: t.String(), password: t.String() }) })
  // Stateless JWT: the client discards the token. (Revocation list is a later hardening item.)
  .post("/api/auth/logout", () => ({ ok: true }))
  .get("/api/auth/me", async ({ user }) => {
    if (!user) throw new HttpError(401, "unauthorized");
    const u = await db.user.findUnique({ where: { id: user.id }, select: { id: true, email: true, name: true, role: true, avatar: true } });
    if (!u) throw new HttpError(401, "unauthorized");
    return u;
  })
  // Changing the email or password needs the current password; the name does not.
  .patch("/api/auth/me", async ({ user, body }) => {
    if (!user) throw new HttpError(401, "unauthorized");
    const u = await db.user.findUnique({ where: { id: user.id } });
    if (!u) throw new HttpError(401, "unauthorized");
    const name = body.name?.trim(), email = body.email?.trim().toLowerCase();
    if (name === "") throw new HttpError(400, "invalid input");
    const newEmail = email && email !== u.email ? email : undefined;
    if (newEmail || body.password) {
      // 403, not 401: the session is fine, the confirmation is wrong
      if (!body.currentPassword || !(await Bun.password.verify(body.currentPassword, u.passwordHash))) throw new HttpError(403, "wrong password");
      if (newEmail && (await db.user.findUnique({ where: { email: newEmail } }))) throw new HttpError(409, "email already registered");
    }
    return db.user.update({
      where: { id: u.id },
      data: { name, email: newEmail, avatar: body.avatar, passwordHash: body.password ? await Bun.password.hash(body.password) : undefined },
      select: { id: true, email: true, name: true, role: true, avatar: true },
    });
  }, { body: t.Object({ name: t.Optional(t.String({ minLength: 1, maxLength: 80 })), email: t.Optional(t.String({ format: "email" })), password: t.Optional(t.String({ minLength: 8, maxLength: 128 })), currentPassword: t.Optional(t.String({ maxLength: 128 })),
    // null removes the photo; otherwise a small inline image (never a URL, so nothing external is loaded)
    avatar: t.Optional(t.Union([t.Null(), t.String({ maxLength: 150_000, pattern: "^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$" })])) }) });

export const requireUser = ({ user }: { user: AuthUser | null }) => { if (!user) throw new HttpError(401, "unauthorized"); };
export const requireAdmin = ({ user }: { user: AuthUser | null }) => {
  if (!user) throw new HttpError(401, "unauthorized");
  if (user.role !== "ADMIN") throw new HttpError(403, "forbidden");
};
