import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ShopCartProvider } from './components/ShopCartProvider';
import Shop from './pages/Shop';
import HousePage from './pages/HousePage';
import {
  ClientServicePage,
  CookiesPage,
  FaqPage,
  FitGuidePage,
  PrivacyPolicyPage,
  TrackOrderPage,
} from './pages/InfoPages';

export default function App() {
  return (
    <BrowserRouter>
      <ShopCartProvider>
        <Routes>
          <Route index element={<Shop page="shop" />} />
          <Route path="house" element={<HousePage />} />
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
          <Route path="pages/faq" element={<FaqPage />} />
          <Route path="pages/fit" element={<FitGuidePage />} />
          <Route path="pages/client-service" element={<ClientServicePage />} />
          <Route path="pages/track-order" element={<TrackOrderPage />} />
          {import.meta.env.DEV && <Route path="policies/privacy-policy" element={<PrivacyPolicyPage />} />}
          {import.meta.env.DEV && <Route path="pages/cookies" element={<CookiesPage />} />}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </ShopCartProvider>
    </BrowserRouter>
  );
}
