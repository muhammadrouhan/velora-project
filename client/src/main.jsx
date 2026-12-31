import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Link, useParams, useNavigate, useSearchParams } from 'react-router-dom';
import './index.css';
import Admin from './Admin.jsx';
import AdminOrders from './AdminOrders.jsx';

const api = async (url, body) => {
  const r = await fetch('/api' + url, body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = r.status === 204 ? null : await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.message || 'Cannot reach the server');
  return data;
};
const rs = n => 'Rs ' + n.toLocaleString('en-PK');
const categories = ["Men's Clothing", "Women's Clothing", 'T-Shirts', 'Shirts', 'Hoodies', 'Jackets', 'Jeans', 'Trousers', 'Dresses', 'Shoes', 'Accessories'];
function useData(url) {
  const [s, set] = useState({});
  useEffect(() => { let live = true; set({}); api(url).then(data => live && set({ data }), e => live && set({ error: e.message })); return () => { live = false; }; }, [url]);
  return s;
}
const Note = ({ children }) => <p role="status" className="py-8">{children}</p>;
const Photo = ({ p }) => <div className="aspect-[3/4] bg-[#E8DDCC] flex items-center justify-center overflow-hidden text-center">{p.images[0] ? <img src={p.images[0]} alt={p.name} className="w-full h-full object-cover" /> : <span className="logo text-2xl p-4">{p.name}</span>}</div>;

function Shop() {
  const [params, setParams] = useSearchParams();
  const { data, error } = useData('/products?' + params);
  const set = (k, v) => setParams(prev => { const n = new URLSearchParams(prev); v ? n.set(k, v) : n.delete(k); if (k !== 'page') n.delete('page'); return n; });
  const page = +params.get('page') || 1;
  return <>
    <section className="bg-[#111] text-white px-6 py-16 md:py-28 mb-8"><h1 className="text-4xl md:text-7xl max-w-3xl">Elevate Your Everyday Style</h1><a href="#shop" className="inline-block mt-8 bg-[#E8DDCC] text-[#111] px-8 py-3">Shop now</a></section>
    <div id="shop" className="grid sm:grid-cols-3 gap-3 mb-8">
      <input className="field" aria-label="Search" placeholder="Search products" value={params.get('q') || ''} onChange={e => set('q', e.target.value)} />
      <select className="field" aria-label="Category" value={params.get('category') || ''} onChange={e => set('category', e.target.value)}><option value="">All categories</option>{categories.map(c => <option key={c}>{c}</option>)}</select>
      <select className="field" aria-label="Sort" value={params.get('sort') || ''} onChange={e => set('sort', e.target.value)}><option value="">Newest</option><option value="low">List price: low to high</option><option value="high">List price: high to low</option></select>
    </div>
    {error && <Note>{error}</Note>}{!data && !error && <Note>Loading products</Note>}{data && !data.items.length && <Note>No products match. Try another search or category.</Note>}
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">{data?.items.map(p => <Link key={p._id} to={'/product/' + p._id}><Photo p={p} /><p className="mt-2">{p.name}</p><p className="font-medium">{rs(p.discountPrice ?? p.price)} {p.discountPrice != null && <s className="text-neutral-500">{rs(p.price)}</s>}</p></Link>)}</div>
    {data?.pages > 1 && <div className="flex gap-4 items-center justify-center mt-8"><button className="btn" disabled={page <= 1} onClick={() => set('page', page - 1)}>Previous</button>{page} of {data.pages}<button className="btn" disabled={page >= data.pages} onClick={() => set('page', page + 1)}>Next</button></div>}
  </>;
}

function Product({ cart, setCart }) {
  const { id } = useParams();
  const { data: p, error } = useData('/products/' + id);
  const [size, setSize] = useState(''), [color, setColor] = useState(''), [qty, setQty] = useState(1), [msg, setMsg] = useState('');
  if (!p) return <Note>{error || 'Loading product'}</Note>;
  const add = e => {
    e.preventDefault();
    const inCart = cart.filter(i => i.id === p._id).reduce((s, i) => s + i.qty, 0);
    if (inCart + qty > p.stock) return setMsg(`Only ${p.stock} in stock`);
    const same = i => i.id === p._id && i.size === size && i.color === color;
    const old = cart.find(same)?.qty || 0;
    if (old + qty > 20) return setMsg('Limit is 20 per item');
    setCart([...cart.filter(i => !same(i)), { id: p._id, name: p.name, price: p.discountPrice ?? p.price, size, color, qty: old + qty }]);
    setMsg('Added to cart');
  };
  const pick = (label, value, set, list) => <select required aria-label={label} className="field" value={value} onChange={e => set(e.target.value)}><option value="">Choose {label}</option>{list.map(x => <option key={x}>{x}</option>)}</select>;
  return <div className="grid md:grid-cols-2 gap-8"><Photo p={p} /><form onSubmit={add} className="space-y-4"><h1 className="text-4xl">{p.name}</h1><p className="text-xl">{rs(p.discountPrice ?? p.price)}</p><p>{p.description}</p>{pick('size', size, setSize, p.sizes)}{pick('color', color, setColor, p.colors)}<input className="field" aria-label="Quantity" type="number" min="1" max={Math.min(20, p.stock)} required value={qty} onChange={e => setQty(+e.target.value)} /><p>{p.stock ? `${p.stock} in stock` : 'Out of stock'}</p><button className="btn" disabled={!p.stock}>Add to cart</button><p role="status">{msg}</p></form></div>;
}

function Cart({ cart, setCart, user }) {
  const [error, setError] = useState(''), [busy, setBusy] = useState(false), [order, setOrder] = useState();
  const subtotal = cart.reduce((s, i) => s + i.price * i.qty, 0), delivery = subtotal >= 5000 ? 0 : 250;
  const place = async e => {
    e.preventDefault(); setBusy(true); setError('');
    try { setOrder(await api('/orders', { items: cart, address: Object.fromEntries(new FormData(e.target)) })); setCart([]); }
    catch (x) { setError(x.message); }
    setBusy(false);
  };
  if (order) return <Note>Order {order.number} placed. Pay {rs(order.total)} on delivery.</Note>;
  if (!cart.length) return <Note>Your cart is empty. <Link className="underline" to="/">Browse products</Link></Note>;
  return <div className="grid md:grid-cols-2 gap-10"><div><h1 className="text-3xl mb-4">Your cart</h1>
    {cart.map((i, n) => <div key={i.id + i.size + i.color} className="flex justify-between gap-3 border-b py-3"><div>{i.name}<br /><small>{i.size}, {i.color}, quantity {i.qty}</small></div><div className="text-right">{rs(i.price * i.qty)}<br /><button className="underline" onClick={() => setCart(cart.filter((_, x) => x !== n))}>Remove</button></div></div>)}
    <p className="mt-4">Subtotal {rs(subtotal)}<br />Delivery {rs(delivery)}<br /><b>Total {rs(subtotal + delivery)}</b></p></div>
    {user ? <form onSubmit={place} className="space-y-3"><h2 className="text-2xl">Cash on Delivery</h2>{[['fullName', 'Full name'], ['email', 'Email'], ['phone', 'Phone'], ['city', 'City'], ['street', 'Complete address'], ['postalCode', 'Postal code']].map(([k, l]) => <input key={k} name={k} type={k === 'email' ? 'email' : 'text'} required aria-label={l} placeholder={l} className="field" />)}<button className="btn" disabled={busy}>Place order</button><p role="alert">{error}</p></form> : <p><Link className="btn" to="/account">Log in to check out</Link></p>}</div>;
}

function Account({ user, setUser }) {
  const [isNew, setNew] = useState(false), [error, setError] = useState('');
  const go = useNavigate();
  const submit = async e => { e.preventDefault(); setError(''); const f = Object.fromEntries(new FormData(e.target)); if (isNew && f.password !== f.confirm) return setError('Passwords do not match'); try { setUser(await api('/auth/' + (isNew ? 'register' : 'login'), f)); go('/account'); } catch (x) { setError(x.message); } };
  if (user) return <Orders user={user} logout={async () => { try { await api('/auth/logout', {}); setUser(null); } catch (x) { alert(x.message); } }} />;
  return <form key={String(isNew)} onSubmit={submit} className="max-w-sm mx-auto space-y-3"><h1 className="text-3xl">{isNew ? 'Create account' : 'Log in'}</h1>{(isNew ? ['name', 'email', 'phone', 'password', 'confirm'] : ['email', 'password']).map(k => { const l = k === 'confirm' ? 'Confirm password' : k[0].toUpperCase() + k.slice(1); return <input key={k} name={k} required aria-label={l} placeholder={l} type={k === 'password' || k === 'confirm' ? 'password' : k === 'email' ? 'email' : 'text'} className="field" />; })}<button className="btn w-full">{isNew ? 'Create account' : 'Log in'}</button><p role="alert">{error}</p><button type="button" className="underline" onClick={() => setNew(!isNew)}>{isNew ? 'I have an account' : 'Create an account'}</button></form>;
}
function Orders({ user, logout }) {
  const { data, error } = useData('/orders/my-orders');
  return <><h1 className="text-3xl mb-4">{user.name}’s orders</h1>{error && <Note>{error}</Note>}{data && !data.length && <Note>No orders yet.</Note>}{data?.map(o => <p key={o._id} className="border-b py-3">{o.number}: {rs(o.total)}, {o.status}, {o.paymentStatus}</p>)}<button className="btn mt-6" onClick={logout}>Log out</button></>;
}

function App() {
  const [user, setUser] = useState(null);
  const [cart, setCart] = useState(() => { try { return JSON.parse(localStorage.cart) || []; } catch { return []; } });
  useEffect(() => { localStorage.cart = JSON.stringify(cart); }, [cart]);
  useEffect(() => { api('/auth/me').then(setUser, () => {}); }, []);
  return <BrowserRouter><header className="sticky top-0 bg-white border-b flex justify-between items-center p-4"><Link to="/" className="logo text-2xl tracking-widest">VELORA</Link><nav className="flex gap-5"><Link to="/">Shop</Link><Link to="/account">Account</Link>{user?.role === 'admin' && <Link to="/admin">Products</Link>}{user?.role === 'admin' && <Link to="/admin/orders">Orders</Link>}<Link to="/cart">Cart ({cart.reduce((s, i) => s + i.qty, 0)})</Link></nav></header>
    <main className="max-w-6xl mx-auto p-4 md:p-8"><Routes><Route path="/" element={<Shop />} /><Route path="/product/:id" element={<Product cart={cart} setCart={setCart} />} /><Route path="/cart" element={<Cart cart={cart} setCart={setCart} user={user} />} /><Route path="/account" element={<Account user={user} setUser={setUser} />} /><Route path="/admin" element={<Admin user={user} categories={categories} />} /><Route path="/admin/orders" element={<AdminOrders user={user} />} /><Route path="*" element={<Note>Page not found.</Note>} /></Routes></main>
    <footer className="bg-[#111] text-white p-8 text-center">VELORA. Wear Your Identity.</footer></BrowserRouter>;
}
createRoot(document.getElementById('root')).render(<App />);
