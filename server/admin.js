import { Router } from 'express';
import { Product } from './models.js';

const router = Router();
const fields = ['name', 'description', 'sku', 'category', 'price', 'discountPrice', 'stock', 'sizes', 'colors', 'images'];
const save = async (doc, body = {}) => {
  for (const k of fields) if (k in body) doc.set(k, body[k] === '' || body[k] === null ? undefined : body[k]);
  if (doc.discountPrice != null && doc.discountPrice >= doc.price) throw Object.assign(new Error('Sale price must be lower than price'), { status: 400 });
  return doc.save();
};
const find = async id => {
  const p = await Product.findById(id);
  if (!p) throw Object.assign(new Error('Product not found'), { status: 404 });
  return p;
};
router.post('/', async (req, res) => res.status(201).json(await save(new Product(), req.body)));
router.put('/:id', async (req, res) => res.json(await save(await find(req.params.id), req.body)));
router.delete('/:id', async (req, res) => { await (await find(req.params.id)).deleteOne(); res.sendStatus(204); });
export default router;
