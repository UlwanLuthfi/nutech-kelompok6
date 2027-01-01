const cart = new Map();
const status = document.getElementById('status');
const rupiah = (n) => 'Rp' + n.toLocaleString('id-ID');

async function load() {
  const res = await fetch('/api/products');
  if (!res.ok) { status.textContent = 'Produk gagal dimuat. Muat ulang halaman.'; return; }
  for (const p of await res.json()) {
    const li = document.createElement('li');
    const name = document.createElement('span');
    const add = document.createElement('button');
    name.textContent = `${p.name}, ${rupiah(p.price)}`;
    add.textContent = 'Tambah';
    add.onclick = () => {
      cart.set(p.id, (cart.get(p.id) || 0) + 1);
      status.textContent = `${[...cart.values()].reduce((a, b) => a + b, 0)} barang di keranjang`;
    };
    li.append(name, add);
    document.getElementById('list').append(li);
  }
}

document.getElementById('pay').onclick = async () => {
  const items = [...cart].map(([productId, qty]) => ({ productId, qty }));
  const res = await fetch('/api/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items }) });
  const data = await res.json();
  if (res.ok) cart.clear();
  status.textContent = res.ok ? `Pesanan #${data.orderId} dibuat, total ${rupiah(data.total)}` : data.error;
};

load();
