import { cleanEmail, clearedCookie, clientIp, createSession, endSession, getDb, getUser, overLimit, publicUser, readBody, verifyPassword } from './_lib.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET') {
      const user = await getUser(req);
      return res.status(200).json({ authed: !!user, user });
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
    const email = cleanEmail(body.email);
    const ip = clientIp(req);
    if ((await overLimit(`login:${ip}`, 30, 900)) || (await overLimit(`login:${ip}:${email}`, 10, 900))) {
      return res.status(429).json({ error: 'Too many attempts. Please wait 15 minutes and try again.' });
    }

    const users = (await getDb()).collection('users');
    const user = email ? await users.findOne({ email }) : null;
    if (!verifyPassword(String(body.password || ''), user)) return res.status(401).json({ error: 'Wrong email or password.' });
    if (user.active === false) return res.status(403).json({ error: 'This account is disabled. Ask the owner.' });

    user.lastLogin = new Date();
    await users.updateOne({ _id: user._id }, { $set: { lastLogin: user.lastLogin } });
    res.setHeader('Set-Cookie', await createSession(user._id));
    return res.status(200).json({ authed: true, user: publicUser(user) });
  } catch (err) {
    console.error('login failed', err);
    return res.status(500).json({ error: 'Login is unavailable. Please try again.' });
  }
}
