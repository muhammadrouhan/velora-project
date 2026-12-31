import React, { useEffect, useState } from 'react';

const request = async (url, options) => {
  const r = await fetch('/api/admin/orders' + url, options);
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.message || 'Cannot reach the server');
  return data;
};

export default function AdminOrders({ user }) {
  const [data, setData] = useState(), [page, setPage] = useState(1);
  const [msg, setMsg] = useState(''), [version, setVersion] = useState(0);
  useEffect(() => {
    let live = true;
    request('?page=' + page).then(d => live && setData(d), e => live && setMsg(e.message));
    return () => { live = false; };
  }, [page, version]);
  if (user?.role !== 'admin') return <p>Log in with the admin account to use this page.</p>;
  const update = async (order, change) => {
    if (change.status === 'Cancelled' && !confirm(`Cancel order ${order.number}? This cannot be undone.`)) return;
    try {
      await request('/' + order._id, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(change) });
      setMsg(`Order ${order.number} updated`);
    } catch (e) { setMsg(e.message); }
    setVersion(v => v + 1);
  };
  const choose = (o, key, label, list) => <label className="block">{label}<select className="field" value={o[key]} onChange={e => update(o, { [key]: e.target.value })}>{list.map(x => <option key={x}>{x}</option>)}</select></label>;
  return <div className="space-y-4">
    <h1 className="text-3xl">Manage orders</h1>
    <p role="status">{msg}</p>
    {data && !data.items.length && <p>No orders yet.</p>}
    {data?.items.map(o => <div key={o._id} className="border bg-white p-4 space-y-2">
      <p><b>{o.number}</b>, {new Date(o.createdAt).toLocaleDateString('en-GB')}, Rs {o.total}</p>
      <p>{o.address.fullName}, {o.address.phone}, {o.address.email}<br />{o.address.street}, {o.address.city}, {o.address.postalCode}</p>
      <ul>{o.items.map(i => <li key={i._id}>{i.qty} × {i.name} ({i.size}, {i.color})</li>)}</ul>
      <div className="grid sm:grid-cols-2 gap-3">
        {choose(o, 'status', 'Order status', ['Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled'])}
        {choose(o, 'paymentStatus', 'Payment', ['Unpaid', 'Paid'])}
      </div>
    </div>)}
    {data?.pages > 1 && <div className="flex gap-4 items-center"><button className="btn" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>{page} of {data.pages}<button className="btn" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next</button></div>}
  </div>;
}
