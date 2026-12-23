import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import AdminHeader from '../components/AdminHeader';
import {
  addProductVariant,
  archiveAdminProduct,
  createAdminProduct,
  fetchAdminProducts,
  updateAdminProduct,
  updateProductVariant,
} from '../services/adminApi';

const DEFAULT_SIZES = [
  { size: 'S', stockQty: 10 },
  { size: 'M', stockQty: 10 },
  { size: 'L', stockQty: 10 },
  { size: 'XL', stockQty: 10 },
];

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function formatNaira(priceMinor) {
  const naira = Number(priceMinor || 0) / 100;
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    maximumFractionDigits: 0,
  }).format(naira);
}

export default function Products() {
  const { clearSession } = useAuth();

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState(null);

  // New product form
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [collectionName, setCollectionName] = useState('Collection 001 — Becoming');
  const [colourName, setColourName] = useState('');
  const [priceNaira, setPriceNaira] = useState('185000');
  const [story, setStory] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [sizes, setSizes] = useState(DEFAULT_SIZES);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState('');

  const handleAuthError = useCallback(
    (err) => {
      if (err?.status === 401 || err?.status === 403) {
        clearSession();
        return true;
      }
      return false;
    },
    [clearSession]
  );

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchAdminProducts();
      setProducts(res.data ?? []);
    } catch (err) {
      if (!handleAuthError(err)) {
        setAlert({ type: 'error', message: err.message || 'Unable to load products.' });
      }
    } finally {
      setLoading(false);
    }
  }, [handleAuthError]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  function handleNameChange(val) {
    setName(val);
    if (!slugEdited) {
      setSlug(slugify(val));
    }
  }

  function handleImageFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setAlert({ type: 'error', message: 'Please upload a PNG, JPEG, or WEBP image.' });
      return;
    }
    if (file.size > 5_000_000) {
      setAlert({ type: 'error', message: 'Image must be smaller than 5 MB.' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const img = new Image();
      img.onload = () => {
        const maxDim = 960;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        setImageUrl(canvas.toDataURL('image/webp', 0.82));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  function updateSizeQty(idx, qty) {
    const parsed = Math.max(0, parseInt(qty || '0', 10) || 0);
    setSizes((prev) => prev.map((s, i) => (i === idx ? { ...s, stockQty: parsed } : s)));
  }

  async function handleCreateProduct(e) {
    e.preventDefault();
    setAlert(null);

    const cleanName = name.trim();
    const cleanSlug = slugify(slug || cleanName);
    const naira = Number(priceNaira);

    if (!cleanName || !cleanSlug) {
      setAlert({ type: 'error', message: 'Item name and URL slug are required.' });
      return;
    }
    if (!Number.isFinite(naira) || naira < 0) {
      setAlert({ type: 'error', message: 'Please enter a valid price in Naira.' });
      return;
    }

    setSubmitting(true);
    try {
      const createdRes = await createAdminProduct({
        name: cleanName,
        slug: cleanSlug,
        collectionName: collectionName.trim() || 'Collection 001 — Becoming',
        colourName: colourName.trim() || undefined,
        imageUrl: imageUrl.trim() || undefined,
        priceMinor: Math.round(naira * 100),
        currency: 'NGN',
        story: story.trim() || undefined,
        isActive: true,
      });

      const createdProduct = createdRes.data?.product;
      if (createdProduct?.id) {
        const skuPrefix = cleanSlug.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) || 'ITEM';
        for (const s of sizes) {
          await addProductVariant(createdProduct.id, {
            sku: `SNT-${skuPrefix}-${s.size.toUpperCase()}-${Date.now().toString().slice(-4)}`,
            size: s.size,
            stockQty: s.stockQty,
            isActive: true,
          });
        }
      }

      setName('');
      setSlug('');
      setSlugEdited(false);
      setColourName('');
      setPriceNaira('185000');
      setStory('');
      setImageUrl('');
      setSizes(DEFAULT_SIZES);

      setAlert({
        type: 'success',
        message: `"${cleanName}" has been added and is now live on the shop.`,
      });
      await loadProducts();
    } catch (err) {
      if (!handleAuthError(err)) {
        setAlert({ type: 'error', message: err.message || 'Unable to create item.' });
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleActive(product) {
    setBusyId(product.id);
    try {
      if (product.isActive) {
        await archiveAdminProduct(product.id);
      } else {
        await updateAdminProduct(product.id, { isActive: true });
      }
      await loadProducts();
    } catch (err) {
      if (!handleAuthError(err)) {
        setAlert({ type: 'error', message: err.message || 'Unable to update item status.' });
      }
    } finally {
      setBusyId('');
    }
  }

  async function handleAdjustStock(productId, variant, delta) {
    const nextQty = Math.max(variant.reservedQty || 0, variant.stockQty + delta);
    setBusyId(variant.id);
    try {
      await updateProductVariant(productId, variant.id, { stockQty: nextQty });
      await loadProducts();
    } catch (err) {
      if (!handleAuthError(err)) {
        setAlert({ type: 'error', message: err.message || 'Unable to update stock.' });
      }
    } finally {
      setBusyId('');
    }
  }

  return (
    <AdminHeader>
      <main className="max-w-6xl w-full mx-auto px-5 sm:px-8 py-8 sm:py-10 space-y-8">
        <div>
          <p className="text-[11px] uppercase tracking-[0.18em] text-[#737373] font-medium mb-2">
            Shop Catalog
          </p>
          <h1 className="text-4xl sm:text-5xl text-[#141414]">Clothing &amp; items</h1>
        </div>

        {alert && (
          <div
            role="alert"
            className={`px-4 py-3 text-xs border-l-2 flex items-center justify-between gap-4 ${
              alert.type === 'success'
                ? 'bg-[#eef5ef] text-[#2d5a3a] border-[#5a9e6e]'
                : 'bg-[#fdf3f3] text-[#7a2d2d] border-[#c0665e]'
            }`}
          >
            <span>{alert.message}</span>
            <button
              type="button"
              onClick={() => setAlert(null)}
              className="underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Add New Item Form */}
        <section className="bg-white border border-[#e5e5e5] p-6 sm:p-8">
          <h2 className="text-2xl text-[#141414] mb-1">Add new item</h2>
          <p className="text-xs text-[#737373] mb-6">
            Items added here are saved to the database and appear immediately on the Senatti shop.
          </p>

          <form onSubmit={handleCreateProduct} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs uppercase tracking-[0.12em] text-[#525252] mb-1.5">
                  Item name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => handleNameChange(e.target.value)}
                  placeholder="e.g. Serenity Kaftan"
                  className="w-full h-11 px-3 border border-[#d4d4d4] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs uppercase tracking-[0.12em] text-[#525252] mb-1.5">
                  URL slug
                </label>
                <input
                  type="text"
                  required
                  value={slug}
                  onChange={(e) => {
                    setSlug(e.target.value);
                    setSlugEdited(true);
                  }}
                  placeholder="e.g. serenity-kaftan"
                  className="w-full h-11 px-3 border border-[#d4d4d4] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs uppercase tracking-[0.12em] text-[#525252] mb-1.5">
                  Price (NGN ₦)
                </label>
                <input
                  type="number"
                  min="0"
                  required
                  value={priceNaira}
                  onChange={(e) => setPriceNaira(e.target.value)}
                  placeholder="185000"
                  className="w-full h-11 px-3 border border-[#d4d4d4] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs uppercase tracking-[0.12em] text-[#525252] mb-1.5">
                  Colour / tone
                </label>
                <input
                  type="text"
                  value={colourName}
                  onChange={(e) => setColourName(e.target.value)}
                  placeholder="e.g. Midnight Black"
                  className="w-full h-11 px-3 border border-[#d4d4d4] text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs uppercase tracking-[0.12em] text-[#525252] mb-1.5">
                Collection
              </label>
              <input
                type="text"
                required
                value={collectionName}
                onChange={(e) => setCollectionName(e.target.value)}
                className="w-full h-11 px-3 border border-[#d4d4d4] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs uppercase tracking-[0.12em] text-[#525252] mb-1.5">
                Small write-up
              </label>
              <textarea
                rows={3}
                value={story}
                onChange={(e) => setStory(e.target.value)}
                placeholder="Describe the garment, fabric, or inspiration..."
                className="w-full p-3 border border-[#d4d4d4] text-sm"
              />
            </div>

            {/* Image Upload or URL */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
              <div>
                <label className="block text-xs uppercase tracking-[0.12em] text-[#525252] mb-1.5">
                  Upload image (PNG, JPEG, WEBP)
                </label>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleImageFile}
                  className="w-full text-xs text-[#525252] file:mr-3 file:py-2 file:px-3 file:border file:border-[#d4d4d4] file:bg-[#f8f8f7] file:text-xs file:cursor-pointer"
                />
              </div>

              <div>
                <label className="block text-xs uppercase tracking-[0.12em] text-[#525252] mb-1.5">
                  Or paste image URL
                </label>
                <input
                  type="url"
                  value={imageUrl.startsWith('data:') ? '' : imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full h-10 px-3 border border-[#d4d4d4] text-sm"
                />
              </div>
            </div>

            {imageUrl && (
              <div className="flex items-center gap-4">
                <img
                  src={imageUrl}
                  alt="Preview"
                  className="w-20 h-24 object-cover border border-[#e5e5e5]"
                />
                <button
                  type="button"
                  onClick={() => setImageUrl('')}
                  className="text-xs underline text-[#737373] hover:text-[#141414] cursor-pointer"
                >
                  Remove image
                </button>
              </div>
            )}

            {/* Sizes & Stock */}
            <div>
              <p className="text-xs uppercase tracking-[0.12em] text-[#525252] mb-2">
                Number available per size
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {sizes.map((s, idx) => (
                  <div key={s.size} className="border border-[#e5e5e5] p-3 bg-[#f8f8f7]">
                    <span className="block text-xs font-medium text-[#141414] mb-1">
                      Size {s.size}
                    </span>
                    <input
                      type="number"
                      min="0"
                      value={s.stockQty}
                      onChange={(e) => updateSizeQty(idx, e.target.value)}
                      className="w-full h-9 px-2 bg-white border border-[#d4d4d4] text-sm"
                    />
                  </div>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="bg-[#141414] text-white px-6 py-3 text-xs uppercase tracking-[0.14em] font-medium hover:bg-[#2b2b2b] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {submitting ? 'Publishing item…' : 'Add item to shop'}
            </button>
          </form>
        </section>

        {/* Existing Catalog */}
        <section className="bg-white border border-[#e5e5e5]">
          <div className="p-5 sm:p-6 border-b border-[#e5e5e5] flex items-center justify-between">
            <div>
              <h2 className="text-2xl text-[#141414]">Shop catalog</h2>
              <p className="text-xs text-[#737373] mt-1">
                {products.length} {products.length === 1 ? 'item' : 'items'} in database
              </p>
            </div>
            <button
              type="button"
              onClick={loadProducts}
              className="px-3.5 py-1.5 border border-[#d4d4d4] text-xs text-[#141414] hover:border-[#141414] cursor-pointer"
            >
              Refresh
            </button>
          </div>

          {loading ? (
            <p className="p-6 text-xs text-[#737373]">Loading catalog…</p>
          ) : products.length === 0 ? (
            <p className="p-6 text-xs text-[#737373]">No items in the shop yet.</p>
          ) : (
            <div className="divide-y divide-[#e5e5e5]">
              {products.map((p) => (
                <div
                  key={p.id}
                  className="p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-4">
                    {p.imageUrl ? (
                      <img
                        src={p.imageUrl}
                        alt={p.name}
                        className="w-16 h-20 object-cover border border-[#e5e5e5] shrink-0"
                      />
                    ) : (
                      <div className="w-16 h-20 bg-[#f2f2f0] border border-[#e5e5e5] flex items-center justify-center text-sm font-serif-house text-[#737373] shrink-0">
                        S
                      </div>
                    )}
                    <div>
                      <div className="flex items-center gap-2.5">
                        <h3 className="text-xl text-[#141414]">{p.name}</h3>
                        <span
                          className={`text-[10px] uppercase tracking-[0.12em] px-2 py-0.5 border ${
                            p.isActive
                              ? 'bg-[#eef5ef] text-[#2d5a3a] border-[#bfd8c5]'
                              : 'bg-[#f7eeee] text-[#7a2d2d] border-[#dfc1c1]'
                          }`}
                        >
                          {p.isActive ? 'Live' : 'Hidden'}
                        </span>
                      </div>
                      <p className="text-xs text-[#737373] mt-0.5">
                        {formatNaira(p.priceMinor)} · {p.colourName || p.collectionName}
                      </p>
                      {p.story && (
                        <p className="text-xs text-[#525252] mt-1.5 max-w-xl line-clamp-2">
                          {p.story}
                        </p>
                      )}
                      <div className="flex flex-wrap gap-2 mt-3">
                        {(p.variants || []).map((v) => {
                          const available = Math.max(0, v.stockQty - (v.reservedQty || 0));
                          return (
                            <div
                              key={v.id}
                              className="inline-flex items-center gap-1.5 border border-[#e5e5e5] bg-[#f8f8f7] px-2.5 py-1 text-xs"
                            >
                              <span className="font-medium">{v.size}:</span>
                              <span>{available}</span>
                              <button
                                type="button"
                                disabled={busyId === v.id}
                                onClick={() => handleAdjustStock(p.id, v, -1)}
                                className="px-1 text-[#737373] hover:text-[#141414] cursor-pointer"
                                title="Decrease stock"
                              >
                                −
                              </button>
                              <button
                                type="button"
                                disabled={busyId === v.id}
                                onClick={() => handleAdjustStock(p.id, v, 1)}
                                className="px-1 text-[#737373] hover:text-[#141414] cursor-pointer"
                                title="Increase stock"
                              >
                                +
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={busyId === p.id}
                    onClick={() => handleToggleActive(p)}
                    className="self-start md:self-center px-3.5 py-1.5 border border-[#d4d4d4] text-xs text-[#141414] hover:border-[#141414] cursor-pointer shrink-0"
                  >
                    {p.isActive ? 'Hide from shop' : 'Publish to shop'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </AdminHeader>
  );
}
