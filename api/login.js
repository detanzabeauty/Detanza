import { clearedCookie, clientIp, createSession, endSession, getDb, getUser, overLimit, passwordRecord, publicUser, readBody, safeEqual, verifyPassword } from './_lib.js';

const TOO_MANY = { error: 'Too many attempts. Please wait 15 minutes and try again.' };
export const USERNAME = /^[a-z0-9._-]{3,30}$/;

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const users = (await getDb()).collection('users');

    if (req.method === 'GET') {
      const user = await getUser(req);
      const needsSetup = !user && (await users.countDocuments()) === 0;
      return res.status(200).json({ authed: !!user, user, needsSetup });
    }

    if (req.method === 'DELETE') {
      await endSession(req);
      res.setHeader('Set-Cookie', clearedCookie);
      return res.status(200).json({ authed: false });
    }

    if (req.method !== 'POST') {
      res.setHeader('Allow', 'GET, POST, DELETE');
      return res.status(405).json({ error: 'Method not allowed' });
    }

    const body = readBody(req);
    const username = String(body.username || '').trim().toLowerCase();
    const password = String(body.password || '');
    if (await overLimit(`login:${clientIp(req)}`, 20, 900)) return res.status(429).json(TOO_MANY);

    // First visit only: create the owner account. ADMIN_PASSWORD is the one-time setup key.
    if (body.action === 'setup') {
      if ((await users.countDocuments()) > 0) return res.status(403).json({ error: 'Setup is already done. Please log in.' });
      const key = process.env.ADMIN_PASSWORD;
      if (!key || !safeEqual(body.setupKey || '', key)) return res.status(401).json({ error: 'Wrong setup key.' });
      if (!USERNAME.test(username)) return res.status(400).json({ error: 'Username: 3-30 letters, numbers, dot, dash or underscore.' });
      if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters.' });
      const owner = { _id: username, name: String(body.name || username).trim().slice(0, 60), role: 'owner', createdAt: new Date(), ...passwordRecord(password) };
      await users.insertOne(owner);
      res.setHeader('Set-Cookie', await createSession(owner._id));
      return res.status(200).json({ authed: true, user: publicUser(owner) });
    }

    const user = await users.findOne({ _id: username });
    if (!verifyPassword(password, user)) return res.status(401).json({ error: 'Wrong username or password.' });
    res.setHeader('Set-Cookie', await createSession(user._id));
    return res.status(200).json({ authed: true, user: publicUser(user) });
  } catch (err) {
    console.error('login failed', err);
    return res.status(500).json({ error: 'Login is unavailable. ' + (err.message || '') });
  }
}
