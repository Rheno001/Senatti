import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ShopCartProvider } from './components/ShopCartProvider';
import Shop from './pages/Shop';

export default function App() {
  return (
    <BrowserRouter>
      <ShopCartProvider>
        <Routes>
          <Route index element={<Shop page="shop" />} />
          <Route path="product/:slug" element={<Shop page="product" />} />
          <Route path="cart" element={<Shop page="cart" />} />
          <Route path="checkout" element={<Shop page="checkout" />} />
          <Route path="login" element={<Shop page="login" />} />
          <Route path="signup" element={<Shop page="signup" />} />
          <Route path="forgot-password" element={<Shop page="forgot-password" />} />
          <Route path="reset-password" element={<Shop page="reset-password" />} />
          <Route path="account" element={<Shop page="account" />} />
          <Route path="account/orders" element={<Shop page="orders" />} />
          <Route path="payment/callback" element={<Shop page="callback" />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </ShopCartProvider>
    </BrowserRouter>
  );
}
