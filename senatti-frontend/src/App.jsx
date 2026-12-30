import { Routes, Route, Navigate } from 'react-router-dom';
import MainLayout from './layouts/MainLayout';
import Home from './pages/Home';
import { CookiesPage, WaitlistPrivacyPage } from './pages/LegalPages';

export default function App() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route index element={<Home />} />
        <Route path="index.html" element={<Navigate to="/" replace />} />

        {import.meta.env.DEV && <Route path="pages/waitlist-privacy" element={<WaitlistPrivacyPage />} />}
        {import.meta.env.DEV && <Route path="pages/cookies" element={<CookiesPage />} />}

        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
