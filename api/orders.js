import { clientIp, getDb, getUser, overLimit, readBody, readContent } from './_lib.js';

const STATUSES = ['new', 'confirmed', 'shipped', 'delivered', 'cancelled'];
const text = (v, max) => String(v ?? '').trim().slice(0, max);

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const fail = (code, error) => res.status(code).json({ error });
  try {
    const db = await getDb();
    const orders = db.collection('orders');
    const body = readBody(req);

    // Public: a customer places an order or sends an inquiry.
    if (req.method === 'POST') {
      if (body.website) return res.status(200).json({ ok: true }); // hidden field only bots fill in
      const type = body.type === 'inquiry' ? 'inquiry' : 'order';
      const name = text(body.name, 80);
      const phone = text(body.phone, 20).replace(/\D/g, '');
      const address = text(body.address, 500);
      const message = text(body.message, 1000);
      if (name.length < 2) return fail(400, 'Please enter your name.');
      if (phone.length < 10 || phone.length > 13) return fail(400, 'Please enter a valid mobile number.');
      const order = { type, name, phone, address, message, status: 'new', createdAt: new Date() };

      if (type === 'order') {
        const product = (await readContent()).products.find((p) => p.id === body.productId && p.visible !== false);
        const qty = Number(body.qty);
        if (!product) return fail(400, 'This product is not available.');
        if (!Number.isInteger(qty) || qty < 1 || qty > 20) return fail(400, 'Quantity must be between 1 and 20.');
        if (address.length < 10) return fail(400, 'Please enter your full address with pincode.');
        Object.assign(order, { productId: product.id, productName: product.name, qty, price: product.price, total: product.price == null ? null : product.price * qty });
      } else if (!message) {
        return fail(400, 'Please type your question.');
      }

      if (await overLimit(`order:${clientIp(req)}`, 8, 3600)) return fail(429, 'Too many requests. Please message us on WhatsApp.');
      const counter = await db.collection('counters').findOneAndUpdate({ _id: 'order' }, { $inc: { n: 1 } }, { upsert: true, returnDocument: 'after' });
      order._id = `DZ-${1000 + counter.n}`;
      await orders.insertOne(order);
      return res.status(200).json({ ok: true, id: order._id });
    }

    const me = await getUser(req);
    if (!me) return fail(401, 'Please log in again.');

    if (req.method === 'GET') {
      return res.status(200).json({ orders: await orders.find().sort({ createdAt: -1 }).limit(500).toArray() });
    }
    if (req.method === 'PATCH') {
      if (!STATUSES.includes(body.status)) return fail(400, 'Unknown status.');
      await orders.updateOne({ _id: text(body.id, 30) }, { $set: { status: body.status } });
      return res.status(200).json({ ok: true });
    }
    if (req.method === 'DELETE') {
      if (me.role !== 'owner') return fail(403, 'Only the owner can delete orders.');
      await orders.deleteOne({ _id: text(body.id, 30) });
      return res.status(200).json({ ok: true });
    }

    res.setHeader('Allow', 'GET, POST, PATCH, DELETE');
    return fail(405, 'Method not allowed');
  } catch (err) {
    console.error('orders failed', err);
    return fail(500, 'Could not save. Please message us on WhatsApp.');
  }
}
