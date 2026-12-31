import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { Product, User, Order } from './models.js';
const groups = { "Men's Clothing": ['Linen Kurta', 'Lounge Set', 'Waistcoat'], "Women's Clothing": ['Lawn Suit', 'Co-ord Set', 'Silk Tunic'], 'T-Shirts': ['Crew Tee', 'Boxy Tee', 'Striped Tee'], Shirts: ['Oxford Shirt', 'Linen Shirt', 'Denim Shirt'], Hoodies: ['Pullover Hoodie', 'Zip Hoodie'], Jackets: ['Bomber Jacket', 'Denim Jacket', 'Wool Overcoat'], Jeans: ['Straight Jeans', 'Slim Jeans'], Trousers: ['Pleated Trouser', 'Chino', 'Wide Trouser'], Dresses: ['Midi Dress', 'Wrap Dress', 'Maxi Dress'], Shoes: ['Leather Loafer', 'Court Sneaker', 'Chelsea Boot'], Accessories: ['Leather Belt', 'Tote Bag'] };
await mongoose.connect(process.env.MONGODB_URI);
await Order.init();
let n = 0;
for (const [category, names] of Object.entries(groups)) for (const name of names) {
  n++;
  const sku = `VL-${String(n).padStart(3, '0')}`, price = 1990 + (n % 7) * 800;
  await Product.updateOne({ sku }, { $setOnInsert: { sku, name, category, price, ...(n % 4 === 0 && { discountPrice: price - 500 }), description: `${name} from the VELORA everyday collection.`, images: [], sizes: category === 'Accessories' ? ['One size'] : category === 'Shoes' ? ['39', '40', '41', '42', '43'] : ['S', 'M', 'L', 'XL'], colors: ['Black', 'Cream'], stock: 20, featured: n % 5 === 0, isNewArrival: n > 22 } }, { upsert: true });
}
const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
if (ADMIN_EMAIL && ADMIN_PASSWORD?.length >= 12) await User.updateOne({ email: ADMIN_EMAIL.toLowerCase() }, { $setOnInsert: { name: 'Admin', phone: '-', role: 'admin', password: await bcrypt.hash(ADMIN_PASSWORD, 12) } }, { upsert: true });
console.log(`Seeded ${n} products`);
await mongoose.disconnect();
