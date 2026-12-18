import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { addCartItem, getCart, removeCartItem, updateCartItem } from '../services/api';

const ShopCartContext = createContext(null);

export function ShopCartProvider({ children }) {
  const [cart, setCart] = useState(null);
  const [error, setError] = useState('');
  const refresh = useCallback(async () => {
    try {
      const result = await getCart();
      setCart(result?.data?.cart ?? null);
      setError('');
    } catch (requestError) {
      setError(requestError.message);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const add = useCallback(async (variantId, quantity = 1) => {
    const result = await addCartItem({ variantId, quantity, measurements: {} });
    setCart(result?.data?.cart ?? null);
    return result;
  }, []);
  const update = useCallback(async (id, quantity) => {
    const result = await updateCartItem(id, { quantity });
    setCart(result?.data?.cart ?? null);
  }, []);
  const remove = useCallback(async (id) => {
    await removeCartItem(id);
    await refresh();
  }, [refresh]);

  const value = useMemo(() => ({ cart, error, refresh, add, update, remove }), [cart, error, refresh, add, update, remove]);
  return <ShopCartContext.Provider value={value}>{children}</ShopCartContext.Provider>;
}

export function useShopCart() {
  const value = useContext(ShopCartContext);
  if (!value) throw new Error('useShopCart must be used within ShopCartProvider');
  return value;
}
