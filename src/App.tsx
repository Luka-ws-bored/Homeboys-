import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { BagProvider } from './context/BagContext';
import { StoreProvider } from './context/StoreContext';
import { WishlistProvider } from './context/WishlistContext';
import { AdminPage } from './pages/AdminPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { CollectionPage } from './pages/CollectionPage';
import { HomePage } from './pages/HomePage';
import { NotFoundPage } from './pages/NotFoundPage';
import { PolicyPage } from './pages/PolicyPage';
import { ProductPage } from './pages/ProductPage';
import { WishlistPage } from './pages/WishlistPage';

export default function App() {
  return (
    <BrowserRouter>
      <StoreProvider>
        <BagProvider>
          <WishlistProvider>
            <Layout>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/collection" element={<CollectionPage />} />
                <Route path="/collection/:category" element={<CollectionPage />} />
                <Route path="/product/:slug" element={<ProductPage />} />
                <Route path="/wishlist" element={<WishlistPage />} />
                <Route path="/checkout" element={<CheckoutPage />} />
                <Route path="/checkout/confirm" element={<CheckoutPage />} />
                <Route path="/admin" element={<AdminPage />} />
                <Route path="/support" element={<PolicyPage title="Support" />} />
                <Route
                  path="/accessibility"
                  element={<PolicyPage title="Accessibility Statement" />}
                />
                <Route
                  path="/privacy-policy"
                  element={<PolicyPage title="Privacy Policy" />}
                />
                <Route
                  path="/terms"
                  element={<PolicyPage title="Terms & Conditions" />}
                />
                <Route
                  path="/shipping-policy"
                  element={<PolicyPage title="Shipping Policy" />}
                />
                <Route
                  path="/refund-policy"
                  element={<PolicyPage title="Refund Policy" />}
                />
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </Layout>
          </WishlistProvider>
        </BagProvider>
      </StoreProvider>
    </BrowserRouter>
  );
}
