import { Routes, Route, useLocation, Navigate } from 'react-router-dom';
import { useEffect } from 'react';
import MainLayout from './layouts/MainLayout';
import Home from './pages/Home';
import Collection from './pages/Collection';
import House from './pages/House';
import Waitlist from './pages/Waitlist';
import Conviction from './pages/Conviction';
import Growth from './pages/Growth';
import Clarity from './pages/Clarity';

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) {
      window.scrollTo(0, 0);
    } else {
      const el = document.querySelector(hash);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
      }
    }
  }, [pathname, hash]);
  return null;
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route element={<MainLayout />}>
          <Route index element={<Home />} />
          <Route path="index.html" element={<Navigate to="/" replace />} />

          <Route path="collection" element={<Collection />} />
          <Route path="collection.html" element={<Navigate to="/collection" replace />} />

          <Route path="house" element={<House />} />
          <Route path="house.html" element={<Navigate to="/house" replace />} />

          <Route path="waitlist" element={<Waitlist />} />
          <Route path="waitlist.html" element={<Navigate to="/waitlist" replace />} />

          <Route path="conviction" element={<Conviction />} />
          <Route path="conviction.html" element={<Navigate to="/conviction" replace />} />

          <Route path="growth" element={<Growth />} />
          <Route path="growth.html" element={<Navigate to="/growth" replace />} />

          <Route path="clarity" element={<Clarity />} />
          <Route path="clarity.html" element={<Navigate to="/clarity" replace />} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </>
  );
}
