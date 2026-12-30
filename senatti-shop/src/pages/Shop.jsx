import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { shopHref } from '../config/shop';
import {
  addAddress,
  checkout,
  currentCustomer,
  getAddresses,
  getOrder,
  getProduct,
  getGuestCartToken,
  clearGuestCartToken,
  listOrders,
  listProducts,
  loginCustomer,
  mergeCart,
  quoteCheckout,
  registerCustomer,
  saveCustomerToken,
  saveGuestOrderToken,
  updateCustomer,
  verifyPayment,
  logoutCustomer,
  forgotPassword,
  resetPassword,
} from '../services/api';
import { useShopCart } from '../components/ShopCartProvider';
import ShopShell, { Money } from '../components/ShopShell';
import conviction from '../assets/media/conviction.webp';
import growth from '../assets/media/growth.webp';
import clarity from '../assets/media/clarity.webp';

const images = { conviction, growth, clarity };
const unwrap = (result) => result?.data;

function useRequest(loader, dependencies) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    setLoading(true);
    loader().then((result) => { if (active) setData(unwrap(result)); })
      .catch((requestError) => { if (active) setError(requestError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  // loader is stable within each page and dependencies describe its inputs.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, dependencies);
  return { data, error, loading };
}

function Notice({ children, error = false }) {
  return children ? <p className={error ? 'shop-notice is-error' : 'shop-notice'} role={error ? 'alert' : 'status'}>{children}</p> : null;
}

function CollectionPage() {
  const { data, loading, error } = useRequest(listProducts, []);
  const products = data || [];
  return <main className="shop-content">
    <section className="shop-hero"><p className="eyebrow">A considered wardrobe</p><h1>Pieces that hold<br /><em>their meaning.</em></h1><p>Designed with purpose. Made to be lived in.</p><a className="button dark-button" href="#pieces">Explore the collection</a></section>
    <section id="pieces" className="shop-products"><div className="shop-section-heading"><p className="eyebrow">Collection 001</p><h2>Becoming</h2></div>
      <Notice error={Boolean(error)}>{error}</Notice><Notice>{loading ? 'Loading the collection…' : !products.length ? 'The collection is being prepared. Please visit again soon.' : ''}</Notice>
      <div className="shop-product-grid">{products.map((product) => <Link className="shop-product-card" key={product.id} to={shopHref(`product/${product.slug}`)}>
        <div className="shop-product-image">{(product.imageUrl || images[product.slug]) ? <img src={product.imageUrl || images[product.slug]} alt={product.name} /> : <span className="shop-image-monogram">S</span>}</div>
        <div className="shop-product-meta"><div><h3>{product.name}</h3><p>{product.colourName || product.collectionName}</p></div><Money amount={product.priceMinor} currency={product.currency} /></div>
      </Link>)}</div>
    </section>
  </main>;
}

function ProductPage() {
  const { slug } = useParams();
  const { data, error, loading } = useRequest(() => getProduct(slug), [slug]);
  const product = data?.product;
  const { add } = useShopCart();
  const [variant, setVariant] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const availableVariant = product?.variants?.find((item) => item.isActive && item.stockQty > item.reservedQty);
    setVariant(availableVariant?.id || '');
  }, [product]);
  async function addToBag() {
    if (!variant) return setMessage('Please select an available size.');
    setBusy(true); setMessage('');
    try { await add(variant); setMessage('Added to your bag.'); }
    catch (requestError) { setMessage(requestError.message); }
    finally { setBusy(false); }
  }
  if (loading) return <main className="shop-content"><Notice>Loading piece…</Notice></main>;
  if (error || !product) return <main className="shop-content"><Notice error>{error || 'Piece not found.'}</Notice><Link to={shopHref()}>Return to collection</Link></main>;
  const price = product.variants?.find((item) => item.id === variant)?.priceOverrideMinor ?? product.priceMinor;
  return <main className="shop-content shop-detail">
    <div className="shop-detail-image">{(product.imageUrl || images[product.slug]) ? <img src={product.imageUrl || images[product.slug]} alt={product.name} /> : <span className="shop-image-monogram">S</span>}</div>
    <section className="shop-detail-copy"><p className="eyebrow">{product.collectionName}</p><h1>{product.name}</h1><p className="shop-detail-price"><Money amount={price} currency={product.currency} /></p><p>{product.story || 'A considered piece from the Senatti collection, thoughtfully made with lasting intention.'}</p>
      {product.variants?.length ? <label className="shop-field">Select size<select value={variant} onChange={(event) => setVariant(event.target.value)}><option value="">Choose a size</option>{product.variants.filter((item) => item.isActive && item.stockQty > item.reservedQty).map((item) => <option key={item.id} value={item.id}>{item.size} ({item.stockQty - item.reservedQty} left)</option>)}</select></label> : <Notice>Availability details are coming soon.</Notice>}
      <button className="button dark-button" type="button" disabled={busy || !variant} onClick={addToBag}>{busy ? 'Adding…' : 'Add to bag'}</button><Notice>{message}</Notice><Link className="shop-back-link" to={shopHref()}>← Back to collection</Link>
      <div style={{ marginTop: '2rem', paddingTop: '1.5rem', borderTop: '1px solid rgba(24,23,21,0.12)', display: 'grid', gap: '1rem' }}>
        <section>
          <h2>Fit and measurements</h2>
          <p>No measurements are needed to pay. After payment, you can send your measurements, ask for help or review a saved profile. We check the top, trouser waist and trouser length separately. You approve the details before we cut.</p>
        </section>
        <section>
          <h2>Delivery</h2>
          <p>In Nigeria, allow up to 14 calendar days for delivery once we’ve confirmed your payment and you’ve approved your final measurements. If you need the look for a particular date, ask us to confirm it before you pay.</p>
          <p>Outside Nigeria, contact Client Service before ordering. International shipping is charged separately. Destination duties and taxes may also apply.</p>
        </section>
        <section>
          <h2>Changes and returns</h2>
          <p>Contact us as soon as you need a change. Once production begins, a change of preference may be difficult to accommodate. If your order is incorrect, faulty or different from the approved details, we’ll help you resolve it. Your legal rights remain protected.</p>
        </section>
        <section>
          <h2>Ordering a gift</h2>
          <p>We can help you arrange a private fitting for the wearer and keep the receipt with you. Contact us before paying to agree the timing.</p>
        </section>
        <p><Link to={shopHref('pages/fit')}>How to measure</Link></p>
      </div>
    </section>
  </main>;
}

function CartPage() {
  const { cart, error, update, remove, refresh } = useShopCart();
  const [busy, setBusy] = useState('');
  const items = cart?.items || [];
  async function change(item, quantity) { setBusy(item.id); try { await update(item.id, quantity); } catch (requestError) { window.alert(requestError.message); } finally { setBusy(''); } }
  async function deleteItem(item) { setBusy(item.id); try { await remove(item.id); } catch (requestError) { window.alert(requestError.message); } finally { setBusy(''); } }
  return <main className="shop-content shop-cart"><p className="eyebrow">Your selection</p><h1>Your bag</h1><Notice error>{error}</Notice>
    {!items.length ? <div className="shop-empty"><p>Your bag is waiting for something considered.</p><Link className="button dark-button" to={shopHref()}>Explore the collection</Link></div> : <>
      <div className="shop-cart-list">{items.map((item) => <article className="shop-cart-item" key={item.id}><div className="shop-cart-thumb">{images[item.productSlug] ? <img src={images[item.productSlug]} alt="" /> : <span>S</span>}</div><div className="shop-cart-info"><h2>{item.productName}</h2><p>{item.size} · <Money amount={item.unitPriceMinor} currency={cart.currency} /></p><div className="shop-quantity"><button aria-label="Decrease quantity" disabled={busy === item.id || item.quantity <= 1} onClick={() => change(item, item.quantity - 1)}>−</button><span>{item.quantity}</span><button aria-label="Increase quantity" disabled={busy === item.id} onClick={() => change(item, item.quantity + 1)}>+</button></div></div><div className="shop-cart-actions"><strong><Money amount={item.lineTotalMinor} currency={cart.currency} /></strong><button className="shop-text-button" onClick={() => deleteItem(item)}>Remove</button></div></article>)}</div>
      <div className="shop-cart-summary"><span>Subtotal</span><strong><Money amount={cart.subtotalMinor} currency={cart.currency} /></strong><p>Shipping and any applicable voucher are calculated at checkout.</p><Link className="button dark-button" to={shopHref('checkout')}>Continue to checkout</Link></div>
    </>}
    <button className="shop-text-button" onClick={refresh}>Refresh bag</button>
  </main>;
}

function AuthPage({ signup = false }) {
  const navigate = useNavigate();
  const { refresh: refreshCart } = useShopCart();
  const [search] = useSearchParams();
  const inviteToken = search.get('invite') || '';
  const [values, setValues] = useState({ firstName: '', lastName: '', email: search.get('email') || '', phone: '', password: '' });
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  function update(event) { setValues((value) => ({ ...value, [event.target.name]: event.target.value })); }
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const result = signup
        ? await registerCustomer({ ...values, ...(inviteToken ? { inviteToken } : {}) })
        : await loginCustomer({ email: values.email, password: values.password });
      saveCustomerToken(result?.data?.token);
      const guestCartToken = getGuestCartToken();
      if (guestCartToken) {
        await mergeCart(guestCartToken);
        clearGuestCartToken();
        await refreshCart();
      }
      navigate(shopHref(), { replace: true });
    } catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  }
  return <main className="shop-content shop-auth"><p className="eyebrow">Senatti client account</p><h1>{signup ? 'A place of your own.' : 'Welcome back.'}</h1><p>{inviteToken ? 'Your private invitation is ready. Complete your details to activate your account.' : signup ? 'Create an account to keep your details and orders together.' : 'Sign in to continue to your account.'}</p>
    <form className="shop-form" onSubmit={submit}>{signup && <><label className="shop-field">First name<input name="firstName" autoComplete="given-name" required value={values.firstName} onChange={update} /></label><label className="shop-field">Last name<input name="lastName" autoComplete="family-name" required value={values.lastName} onChange={update} /></label></>}
      <label className="shop-field">Email<input name="email" type="email" autoComplete="email" required readOnly={Boolean(inviteToken)} value={values.email} onChange={update} /></label>
      {signup && <label className="shop-field">Phone (optional)<input name="phone" autoComplete="tel" value={values.phone} onChange={update} /></label>}
      <label className="shop-field">Password<input name="password" type="password" minLength={12} autoComplete={signup ? 'new-password' : 'current-password'} required value={values.password} onChange={update} /></label>
      <Notice error>{error}</Notice><button className="button dark-button" disabled={busy}>{busy ? 'Please wait…' : signup ? 'Create account' : 'Sign in'}</button>
    </form>
    {import.meta.env.DEV && <p className="shop-auth-alt">By continuing, you agree to our <Link to={shopHref('policies/privacy-policy')}>Privacy Policy</Link>.</p>}
    {!signup && <p className="shop-auth-alt"><Link to={shopHref('forgot-password')}>Forgot password?</Link></p>}
    <p className="shop-auth-alt">{signup ? 'Already have an account?' : 'New to Senatti?'} <Link to={shopHref(signup ? 'login' : 'signup')}>{signup ? 'Sign in' : 'Create an account'}</Link></p>
  </main>;
}

function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setBusy(true); setError(''); setMessage('');
    try {
      const res = await forgotPassword({ email: email.trim().toLowerCase() });
      setMessage(res?.message || 'If the account exists, reset instructions have been sent.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="shop-content shop-auth">
      <p className="eyebrow">Senatti client account</p>
      <h1>Reset your password.</h1>
      <p>Enter your email address and we will send you instructions to reset your password.</p>
      <form className="shop-form" onSubmit={submit}>
        <label className="shop-field">
          Email
          <input name="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <Notice error>{error}</Notice>
        <Notice>{message}</Notice>
        <button className="button dark-button" disabled={busy}>{busy ? 'Sending…' : 'Send reset instructions'}</button>
      </form>
      <p className="shop-auth-alt">Remembered your password? <Link to={shopHref('login')}>Sign in</Link></p>
    </main>
  );
}

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [search] = useSearchParams();
  const [token, setToken] = useState(search.get('token') || '');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setBusy(true); setError(''); setMessage('');
    try {
      const res = await resetPassword({ token: token.trim(), password });
      setMessage(res?.message || 'Password reset successfully.');
      setTimeout(() => navigate(shopHref('login'), { replace: true }), 1500);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="shop-content shop-auth">
      <p className="eyebrow">Senatti client account</p>
      <h1>Choose a new password.</h1>
      <form className="shop-form" onSubmit={submit}>
        {!search.get('token') && (
          <label className="shop-field">
            Reset token
            <input name="token" required value={token} onChange={(e) => setToken(e.target.value)} />
          </label>
        )}
        <label className="shop-field">
          New password
          <input name="password" type="password" minLength={12} autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <Notice error>{error}</Notice>
        <Notice>{message}</Notice>
        <button className="button dark-button" disabled={busy}>{busy ? 'Resetting…' : 'Reset password'}</button>
      </form>
      <p className="shop-auth-alt"><Link to={shopHref('login')}>Back to sign in</Link></p>
    </main>
  );
}

function CheckoutPage() {
  const navigate = useNavigate();
  const { cart } = useShopCart();
  const [customer, setCustomer] = useState(null); const [addresses, setAddresses] = useState([]);
  const [addressId, setAddressId] = useState(''); const [address, setAddress] = useState({ label: 'Delivery', recipientName: '', phone: '', line1: '', city: '', state: '', country: 'NG' });
  const [guestEmail, setGuestEmail] = useState('');
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const [voucherCode, setVoucherCode] = useState(''); const [quote, setQuote] = useState(null); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { currentCustomer().then((result) => setCustomer(result?.data?.customer)).catch(() => setCustomer(null)); getAddresses().then((result) => { const rows = result?.data || []; setAddresses(rows); const defaultAddress = rows.find((item) => item.isDefault) || rows[0]; if (defaultAddress) setAddressId(defaultAddress.id); }).catch(() => {}); }, []);
  async function quoteOrder(event) { event.preventDefault(); setError(''); try { const result = await quoteCheckout({ ...(addressId ? { addressId } : {}), ...(!customer ? { guestEmail, shippingAddress: address } : !addressId ? { shippingAddress: address } : {}), ...(voucherCode ? { voucherCode } : {}) }); setQuote(result?.data?.quote || result?.data); } catch (requestError) { setError(requestError.message); } }
  async function pay(event) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      let selectedAddress = addressId;
      if (customer && !selectedAddress) { const result = await addAddress(address); selectedAddress = result.data.address.id; }
      const result = await checkout({ ...(customer ? { addressId: selectedAddress } : { guestEmail, shippingAddress: address }), voucherCode: voucherCode || undefined, idempotencyKey });
      const order = result.data.order; const payment = result.data.payment;
      if (result.data.guestOrderToken) saveGuestOrderToken(result.data.guestOrderToken);
      if (payment?.authorizationUrl) window.location.assign(payment.authorizationUrl);
      else navigate(`${shopHref(customer ? 'account/orders' : 'payment/callback')}?orderId=${encodeURIComponent(order.id)}`);
    } catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  }
  return <main className="shop-content shop-checkout"><p className="eyebrow">Private checkout</p><h1>Delivery details</h1><Notice error>{error}</Notice>
    <form className="shop-form" onSubmit={pay}>
      {!customer && <><p>Checking out as a guest. <Link to={shopHref('login')}>Sign in</Link> to save this order to your account.</p><label className="shop-field">Email<input type="email" autoComplete="email" required value={guestEmail} onChange={(event) => setGuestEmail(event.target.value)} /></label></>}
      {customer && addresses.length > 0 && <label className="shop-field">Saved address<select value={addressId} onChange={(event) => setAddressId(event.target.value)}><option value="">Add a new address</option>{addresses.map((item) => <option key={item.id} value={item.id}>{item.label} · {item.line1}, {item.city}</option>)}</select></label>}
      {(!customer || !addressId) && <div className="shop-address-grid">{[['recipientName','Recipient name'],['phone','Phone'],['line1','Address line'],['city','City'],['state','State'],['country','Country code']].map(([key,label]) => <label className="shop-field" key={key}>{label}<input required name={key} value={address[key]} onChange={(event) => setAddress((value) => ({ ...value, [key]: event.target.value }))} /></label>)}</div>}
      <label className="shop-field">Voucher code<input value={voucherCode} onChange={(event) => setVoucherCode(event.target.value)} placeholder="Optional" /></label>
      <button className="button ivory-button" type="button" onClick={quoteOrder}>Review total</button>
      {quote && <p className="shop-quote">Total due <strong><Money amount={quote.totalMinor} currency={quote.currency || cart?.currency || 'NGN'} /></strong></p>}
      <button className="button dark-button" disabled={busy || !cart?.items?.length}>{busy ? 'Preparing secure payment…' : 'Place order and pay'}</button>
    </form>
  </main>;
}

function AccountPage({ page }) {
  const navigate = useNavigate();
  const [customer, setCustomer] = useState(null); const [orders, setOrders] = useState([]); const [message, setMessage] = useState('');
  const [profile, setProfile] = useState({ firstName: '', lastName: '', phone: '' });
  const [search] = useSearchParams(); const orderId = search.get('order');
  useEffect(() => { currentCustomer().then(async (result) => { const customerInfo = result?.data?.customer; setCustomer(customerInfo); setProfile({ firstName: customerInfo.firstName || '', lastName: customerInfo.lastName || '', phone: customerInfo.phone || '' }); if (page === 'orders') { const list = await listOrders(); setOrders(list?.data || []); } if (orderId) await verifyPayment(orderId).catch(() => {}); }).catch(() => setCustomer(null)); }, [page, orderId]);
  async function save(event) { event.preventDefault(); try { await updateCustomer(profile); setMessage('Your details have been saved.'); } catch (requestError) { setMessage(requestError.message); } }
  async function logout() { try { await logoutCustomer(); } catch { /* clear local token either way */ } saveCustomerToken(null); navigate(shopHref(), { replace: true }); }
  if (!customer) return <main className="shop-content shop-auth"><p className="eyebrow">Client account</p><h1>Sign in to your account.</h1><Link className="button dark-button" to={shopHref('login')}>Client login</Link></main>;
  return (
    <main className="shop-dashboard">
      <aside className="shop-sidebar" aria-label="Customer account navigation">
        <div className="shop-sidebar-head">
          <p className="eyebrow">Client account</p>
          <strong>{customer.firstName} {customer.lastName}</strong>
          <span>{customer.email}</span>
        </div>
        <nav className="shop-sidebar-nav">
          <Link to={shopHref('account')} className={page === 'account' ? 'is-active' : ''}>Account details</Link>
          <Link to={shopHref('account/orders')} className={page === 'orders' ? 'is-active' : ''}>Past orders</Link>
          <Link to={shopHref()}>Collection</Link>
        </nav>
        <button type="button" className="shop-sidebar-signout" onClick={logout}>Sign out</button>
      </aside>
      <section className="shop-dashboard-main">
        <p className="eyebrow">{page === 'orders' ? 'Order history' : 'Profile'}</p>
        <h1>{page === 'orders' ? 'Your orders.' : `Welcome, ${customer.firstName}.`}</h1>
        {page === 'orders' ? (
          <div className="shop-orders">
            {orders.length ? orders.map((order) => (
              <article key={order.id}>
                <div>
                  <strong>{order.orderNumber}</strong>
                  <p>{order.status}</p>
                </div>
                <Money amount={order.totalMinor} currency={order.currency} />
              </article>
            )) : <p>Your orders will appear here.</p>}
          </div>
        ) : (
          <form className="shop-form" onSubmit={save}>
            {Object.entries({ firstName: 'First name', lastName: 'Last name', phone: 'Phone' }).map(([key, label]) => (
              <label className="shop-field" key={key}>{label}<input value={profile[key]} onChange={(event) => setProfile((value) => ({ ...value, [key]: event.target.value }))} /></label>
            ))}
            <p className="shop-muted">{customer.email}</p>
            <Notice>{message}</Notice>
            <button className="button dark-button">Save details</button>
          </form>
        )}
      </section>
    </main>
  );
}

function PaymentCallbackPage() {
  const [params] = useSearchParams();
  const orderId = params.get('orderId');
  const { refresh: refreshCart } = useShopCart();
  const [state, setState] = useState('Verifying payment…');
  const [verified, setVerified] = useState(false);
  const [orderInfo, setOrderInfo] = useState(null);

  useEffect(() => {
    if (!orderId) {
      setState('We could not identify this order.');
      return;
    }
    getOrder(orderId)
      .then((orderRes) => {
        setOrderInfo(orderRes?.data?.order || null);
        return verifyPayment(orderId);
      })
      .then(async (result) => {
        if (result?.data?.verified) {
          setVerified(true);
          setState('Payment confirmed. Thank you for your order.');
          await refreshCart();
        } else {
          setState('Payment is still processing.');
        }
      })
      .catch((requestError) => setState(requestError.message));
  }, [orderId, refreshCart]);

  return (
    <main className="shop-content shop-auth">
      <p className="eyebrow">Payment update</p>
      <h1>{state}</h1>
      {orderInfo && (
        <p className="shop-muted">
          Order {orderInfo.orderNumber} · <Money amount={orderInfo.totalMinor} currency={orderInfo.currency} />
        </p>
      )}
      {verified && <Notice>Your order has been confirmed and your bag has been cleared.</Notice>}
      <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginTop: '1rem' }}>
        <Link className="button dark-button" to={shopHref('account/orders')}>View past orders</Link>
        <Link className="button ivory-button" to={shopHref()}>Continue shopping</Link>
      </div>
    </main>
  );
}

export default function Shop({ page }) {
  const pages = { shop: <CollectionPage />, product: <ProductPage />, cart: <CartPage />, checkout: <CheckoutPage />, login: <AuthPage />, signup: <AuthPage signup />, 'forgot-password': <ForgotPasswordPage />, 'reset-password': <ResetPasswordPage />, account: <AccountPage page="account" />, orders: <AccountPage page="orders" />, callback: <PaymentCallbackPage /> };
  return <ShopShell>{pages[page] || pages.shop}</ShopShell>;
}
