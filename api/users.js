import crypto from 'node:crypto';
import { cleanEmail, createSession, getDb, getUser, isEmail, passwordRecord, publicUser, readBody, verifyPassword } from './_lib.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const fail = (code, error) => res.status(code).json({ error });
  try {
    const me = await getUser(req);
    if (!me) return fail(401, 'Please log in again.');
    const db = await getDb();
    const users = db.collection('users');
    const sessions = db.collection('sessions');
    const isOwner = me.role === 'owner';
    const body = readBody(req);
    const password = String(body.password || '');
    const list = async () => (await users.find().sort({ createdAt: 1 }).toArray()).map(publicUser);
    const shortPassword = () => fail(400, 'Password must be at least 8 characters.');

    if (req.method === 'GET') return res.status(200).json({ users: isOwner ? await list() : [me] });

    // Anyone can change their own password
    if (req.method === 'PATCH' && body.action === 'password') {
      if (password.length < 8) return shortPassword();
      const self = await users.findOne({ _id: me.id });
      if (!verifyPassword(String(body.current || ''), self)) return fail(400, 'Current password is wrong.');
      await users.updateOne({ _id: me.id }, { $set: passwordRecord(password) });
      await sessions.deleteMany({ userId: me.id }); // log out every other device
      res.setHeader('Set-Cookie', await createSession(me.id));
      return res.status(200).json({ ok: true });
    }

    if (!isOwner) return fail(403, 'Only the owner can manage users.');

    if (req.method === 'POST' || req.method === 'PATCH') {
      const creating = req.method === 'POST';
      const id = creating ? crypto.randomBytes(12).toString('hex') : String(body.id || '');
      const target = creating ? null : await users.findOne({ _id: id });
      if (!creating && !target) return fail(404, 'User not found.');

      const name = String(body.name || '').trim().slice(0, 60);
      const email = cleanEmail(body.email);
      if (!name) return fail(400, 'Please enter a name.');
      if (!isEmail(email)) return fail(400, 'Please enter a valid email address.');
      if ((creating || password) && password.length < 8) return shortPassword();
      if (await users.findOne({ email, _id: { $ne: id } })) return fail(409, 'Another user already has this email.');

      // You cannot demote or disable yourself, so there is always an owner left
      const self = id === me.id;
      const data = {
        name,
        email,
        role: self ? me.role : body.role === 'owner' ? 'owner' : 'staff',
        active: self ? true : body.active !== false,
        ...(password ? passwordRecord(password) : {}),
      };
      await users.createIndex({ email: 1 }, { unique: true });
      if (creating) await users.insertOne({ _id: id, createdAt: new Date(), ...data });
      else {
        await users.updateOne({ _id: id }, { $set: data });
        if (!self && (password || data.role !== target.role || !data.active)) await sessions.deleteMany({ userId: id });
      }
      return res.status(200).json({ users: await list() });
    }

    if (req.method === 'DELETE') {
      const id = String(body.id || '');
      if (id === me.id) return fail(400, 'You cannot remove your own account.');
      await users.deleteOne({ _id: id });
      await sessions.deleteMany({ userId: id });
      return res.status(200).json({ users: await list() });
    }

    res.setHeader('Allow', 'GET, POST, PATCH, DELETE');
    return fail(405, 'Method not allowed');
  } catch (err) {
    console.error('users failed', err);
    return fail(500, 'Something went wrong. Please try again.');
  }
}
