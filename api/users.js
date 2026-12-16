import { createSession, getDb, getUser, passwordRecord, publicUser, readBody, verifyPassword } from './_lib.js';
import { USERNAME } from './login.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const fail = (code, error) => res.status(code).json({ error });
  try {
    const me = await getUser(req);
    if (!me) return fail(401, 'Please log in again.');
    const db = await getDb();
    const users = db.collection('users');
    const isOwner = me.role === 'owner';
    const body = readBody(req);
    const password = String(body.password || '');
    const list = async () => (await users.find().sort({ createdAt: 1 }).toArray()).map(publicUser);

    if (req.method === 'GET') return res.status(200).json({ me, users: isOwner ? await list() : [me] });

    if (req.method === 'POST') {
      if (!isOwner) return fail(403, 'Only the owner can add users.');
      const username = String(body.username || '').trim().toLowerCase();
      if (!USERNAME.test(username)) return fail(400, 'Username: 3-30 letters, numbers, dot, dash or underscore.');
      if (password.length < 8) return fail(400, 'Password must be at least 8 characters.');
      if (await users.findOne({ _id: username })) return fail(409, 'That username already exists.');
      await users.insertOne({ _id: username, name: String(body.name || username).trim().slice(0, 60), role: body.role === 'owner' ? 'owner' : 'staff', createdAt: new Date(), ...passwordRecord(password) });
      return res.status(200).json({ users: await list() });
    }

    if (req.method === 'PATCH') {
      const id = String(body.id || me.id);
      if (password.length < 8) return fail(400, 'Password must be at least 8 characters.');
      if (id !== me.id && !isOwner) return fail(403, 'Only the owner can reset other passwords.');
      const target = await users.findOne({ _id: id });
      if (!target) return fail(404, 'User not found.');
      if (id === me.id && !verifyPassword(body.current || '', target)) return fail(400, 'Current password is wrong.');
      await users.updateOne({ _id: id }, { $set: passwordRecord(password) });
      await db.collection('sessions').deleteMany({ userId: id }); // log that user out everywhere
      if (id === me.id) res.setHeader('Set-Cookie', await createSession(id));
      return res.status(200).json({ ok: true });
    }

    if (req.method === 'DELETE') {
      if (!isOwner) return fail(403, 'Only the owner can remove users.');
      const id = String(body.id || '');
      if (id === me.id) return fail(400, 'You cannot remove your own account.');
      await users.deleteOne({ _id: id });
      await db.collection('sessions').deleteMany({ userId: id });
      return res.status(200).json({ users: await list() });
    }

    res.setHeader('Allow', 'GET, POST, PATCH, DELETE');
    return fail(405, 'Method not allowed');
  } catch (err) {
    console.error('users failed', err);
    return fail(500, 'Something went wrong. ' + (err.message || ''));
  }
}
