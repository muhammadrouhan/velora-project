import React, { useEffect, useState } from 'react';

const send = async (url, method = 'GET', body) => {
  const r = await fetch('/api' + url, { method, headers: body && { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
  const data = r.status === 204 ? null : await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.message || 'Cannot reach the server');
  return data;
};
const labels = { name: 'Name', sku: 'SKU (unique code)', price: 'Price (Rs)', discountPrice: 'Sale price (optional)', stock: 'Stock', sizes: 'Sizes, separated by commas', colors: 'Colors, separated by commas', images: 'Image links, separated by commas', description: 'Description' };
const lists = ['sizes', 'colors', 'images'];

export default function Admin({ user, categories }) {
  const [data, setData] = useState(), [q, setQ] = useState(''), [page, setPage] = useState(1);
  const [edit, setEdit] = useState(), [msg, setMsg] = useState(''), [version, setVersion] = useState(0);
  useEffect(() => {
    let live = true;
    send('/products?' + new URLSearchParams({ q, page })).then(d => live && setData(d), e => live && setMsg(e.message));
    return () => { live = false; };
  }, [q, page, version]);
  if (user?.role !== 'admin') return <p>Log in with the admin account to use this page.</p>;
  const done = text => { setMsg(text); setEdit(); setVersion(v => v + 1); };
  const submit = async e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    for (const k of lists) f[k] = f[k].split(',').map(x => x.trim()).filter(Boolean);
    try { await send('/admin/products' + (edit._id ? '/' + edit._id : ''), edit._id ? 'PUT' : 'POST', f); done('Product saved'); }
    catch (x) { setMsg(x.message); }
  };
  const remove = async p => {
    if (!confirm(`Delete ${p.name}?`)) return;
    try { await send('/admin/products/' + p._id, 'DELETE'); done('Product deleted'); }
    catch (x) { setMsg(x.message); }
  };
  return <div className="space-y-4">
    <h1 className="text-3xl">Manage products</h1>
    <p role="status">{msg}</p>
    {edit ? <form key={edit._id || 'new'} onSubmit={submit} className="space-y-3 max-w-xl">
      {Object.entries(labels).map(([k, l]) => <label key={k} className="block">{l}<input name={k} className="field" defaultValue={lists.includes(k) ? edit[k]?.join(', ') : edit[k] ?? ''} type={['price', 'discountPrice', 'stock'].includes(k) ? 'number' : 'text'} min="0" required={!['discountPrice', 'images'].includes(k)} /></label>)}
      <label className="block">Category<select name="category" required className="field" defaultValue={edit.category || ''}><option value="">Choose category</option>{categories.map(c => <option key={c}>{c}</option>)}</select></label>
      <button className="btn">Save product</button> <button type="button" className="underline ml-3" onClick={() => setEdit()}>Cancel</button>
    </form> : <>
      <button className="btn" onClick={() => { setEdit({}); setMsg(''); }}>Add product</button>
      <input className="field" aria-label="Search" placeholder="Search products" value={q} onChange={e => { setQ(e.target.value); setPage(1); }} />
      {data?.items.map(p => <div key={p._id} className="flex justify-between gap-3 border-b py-3"><span>{p.name}<br /><small>Rs {p.price}, stock {p.stock}</small></span><span><button className="underline mr-4" onClick={() => { setEdit(p); setMsg(''); }}>Edit</button><button className="underline" onClick={() => remove(p)}>Delete</button></span></div>)}
      {data?.pages > 1 && <div className="flex gap-4 items-center"><button className="btn" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>{page} of {data.pages}<button className="btn" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next</button></div>}
    </>}
  </div>;
}
