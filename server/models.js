import mongoose from 'mongoose';
const { Schema, model } = mongoose;
const str = { type: String, required: true, trim: true };
const num = { type: Number, required: true, min: 0 };

export const User = model('User', new Schema({
  name: str, phone: str,
  email: { ...str, unique: true, lowercase: true },
  password: { ...str, select: false },
  role: { type: String, enum: ['customer', 'admin'], default: 'customer' }
}, { timestamps: true }));

export const Product = model('Product', new Schema({
  name: str, description: str, sku: { ...str, unique: true },
  category: { ...str, index: true },
  price: num, discountPrice: { type: Number, min: 0 },
  images: [String], sizes: [String], colors: [String],
  stock: num, featured: Boolean, isNewArrival: Boolean
}, { timestamps: true }));

export const Order = model('Order', new Schema({
  number: { ...str, unique: true },
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  items: [{ product: { type: Schema.Types.ObjectId, ref: 'Product' }, name: String, size: String, color: String, qty: Number, price: Number }],
  address: { fullName: str, email: str, phone: str, city: str, street: str, postalCode: str },
  subtotal: num, delivery: num, total: num,
  payment: { type: String, default: 'Cash on Delivery' },
  paymentStatus: { type: String, default: 'Unpaid' },
  status: { type: String, default: 'Pending' }
}, { timestamps: true }));
