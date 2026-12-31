import { Router } from 'express';
import mongoose from 'mongoose';
import { Order, Product } from './models.js';

const router = Router();
const statuses = ['Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled'];
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };

router.get('/', async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const [items, count] = await Promise.all([
    Order.find().sort({ createdAt: -1, _id: 1 }).skip((page - 1) * 20).limit(20),
    Order.countDocuments()
  ]);
  res.json({ items, pages: Math.ceil(count / 20) });
});

router.put('/:id', async (req, res) => {
  const { status, paymentStatus } = req.body ?? {};
  if (status !== undefined && !statuses.includes(status)) fail(400, 'Invalid order status');
  if (paymentStatus !== undefined && !['Unpaid', 'Paid'].includes(paymentStatus)) fail(400, 'Invalid payment status');
  let order;
  await mongoose.connection.transaction(async session => {
    order = await Order.findById(req.params.id).session(session);
    if (!order) fail(404, 'Order not found');
    if (status && status !== order.status) {
      if (order.status === 'Cancelled') fail(409, 'A cancelled order cannot be reopened');
      if (status === 'Cancelled') {
        if (order.status === 'Delivered') fail(409, 'A delivered order cannot be cancelled');
        for (const i of order.items) await Product.updateOne({ _id: i.product }, { $inc: { stock: i.qty } }, { session });
      }
      order.status = status;
    }
    if (paymentStatus) order.paymentStatus = paymentStatus;
    await order.save({ session });
  });
  res.json(order);
});
export default router;
