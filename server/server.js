import express from 'express';
import mongoose from 'mongoose';
import helmet from 'helmet';
import cors from 'cors';
import cookies from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { User, Product, Order } from './models.js';
import adminProducts from './admin.js';
import adminOrders from './orders.js';

const { MONGODB_URI, JWT_SECRET, CLIENT_URL, PORT = 5000, NODE_ENV } = process.env;
if (!MONGODB_URI || !JWT_SECRET) throw new Error('Set MONGODB_URI and JWT_SECRET');
const app = express();
app.set('trust proxy', 1);
app.use(helmet(), cors({ origin: CLIENT_URL, credentials: true }), express.json({ limit: '50kb' }), cookies());

const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
const text = (v, label) => typeof v === 'string' && v.trim() ? v.trim() : fail(400, `${label} is required`);
const cookie = { httpOnly: true, sameSite: 'lax', secure: NODE_ENV === 'production' };
const signIn = (res, u) => res
  .cookie('token', jwt.sign({ id: u.id }, JWT_SECRET, { expiresIn: '7d' }), { ...cookie, maxAge: 6048e5 })
  .json({ name: u.name, email: u.email, role: u.role });
const auth = async (req, res, next) => {
  try { req.user = await User.findById(jwt.verify(req.cookies.token, JWT_SECRET).id); } catch {}
  if (!req.user) fail(401, 'Please log in');
  next();
};
const limit = rateLimit({ windowMs: 15 * 60e3, limit: 20 });

app.post('/api/auth/register', limit, async (req, res) => {
  const b = req.body ?? {};
  const password = text(b.password, 'Password');
  if (password.length < 8) fail(400, 'Password needs at least 8 characters');
  const email = text(b.email, 'Email').toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) fail(400, 'Enter a valid email');
  signIn(res.status(201), await User.create({ name: text(b.name, 'Name'), phone: text(b.phone, 'Phone'), email, password: await bcrypt.hash(password, 12) }));
});
app.post('/api/auth/login', limit, async (req, res) => {
  const u = await User.findOne({ email: text(req.body?.email, 'Email').toLowerCase() }).select('+password');
  if (!u || !await bcrypt.compare(text(req.body.password, 'Password'), u.password)) fail(401, 'Wrong email or password');
  signIn(res, u);
});
app.post('/api/auth/logout', (req, res) => res.clearCookie('token', cookie).sendStatus(204));
app.get('/api/auth/me', auth, (req, res) => res.json({ name: req.user.name, email: req.user.email, role: req.user.role }));

const admin = (req, res, next) => { if (req.user.role !== 'admin') fail(403, 'Admins only'); next(); };
app.use('/api/admin/products', auth, admin, adminProducts);
app.use('/api/admin/orders', auth, admin, adminOrders);

app.get('/api/products', async (req, res) => {
  const { q, category, sort, page } = req.query;
  const filter = {};
  if (typeof q === 'string' && q) filter.name = { $regex: q.slice(0, 50).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
  if (typeof category === 'string' && category) filter.category = category;
  const order = { low: { price: 1 }, high: { price: -1 } }[sort] ?? { createdAt: -1 };
  const p = Math.max(1, parseInt(page) || 1);
  const [items, count] = await Promise.all([
    Product.find(filter).sort({ ...order, _id: 1 }).skip((p - 1) * 12).limit(12),
    Product.countDocuments(filter)
  ]);
  res.json({ items, pages: Math.ceil(count / 12) });
});
app.get('/api/products/:id', async (req, res) => res.json(await Product.findById(req.params.id) ?? fail(404, 'Product not found')));

app.post('/api/orders', auth, async (req, res) => {
  const { items, address = {} } = req.body ?? {};
  if (!Array.isArray(items) || !items.length || items.length > 30) fail(400, 'Your cart is empty');
  const clean = Object.fromEntries(['fullName', 'email', 'phone', 'city', 'street', 'postalCode'].map(k => [k, text(address[k], k)]));
  let order;
  await mongoose.connection.transaction(async session => {
    const lines = [];
    for (const i of items) {
      const qty = i?.qty;
      if (!Number.isInteger(qty) || qty < 1 || qty > 20) fail(400, 'Invalid quantity');
      const p = await Product.findOneAndUpdate(
        { _id: String(i.id), stock: { $gte: qty }, sizes: String(i.size), colors: String(i.color) },
        { $inc: { stock: -qty } }, { session, new: true });
      if (!p) fail(409, 'An item is out of stock or unavailable. Update your cart.');
      lines.push({ product: p._id, name: p.name, size: i.size, color: i.color, qty, price: p.discountPrice ?? p.price });
    }
    const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
    const delivery = subtotal >= 5000 ? 0 : 250;
    [order] = await Order.create([{ number: 'VL-' + crypto.randomBytes(5).toString('hex').toUpperCase(), user: req.user._id, items: lines, address: clean, subtotal, delivery, total: subtotal + delivery }], { session });
  });
  res.status(201).json(order);
});
app.get('/api/orders/my-orders', auth, async (req, res) => res.json(await Order.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50)));

app.use((err, req, res, next) => {
  const status = err.status ?? (err.code === 11000 ? 409 : ['CastError', 'ValidationError'].includes(err.name) ? 400 : 500);
  if (status === 500) console.error(err);
  res.status(status).json({ message: err.code === 11000 ? 'That email or SKU is already in use' : status === 500 ? 'Something went wrong' : err.message });
});
await mongoose.connect(MONGODB_URI);
app.listen(PORT, () => console.log(`API on ${PORT}`));
