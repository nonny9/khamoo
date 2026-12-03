import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import MenuManage from './pages/MenuManage';
import KitchenDisplay from './pages/KitchenDisplay';
import CustomerOrder from './pages/CustomerOrder';
import CashierPOS from './pages/CashierPOS';
import InventoryRecipes from './pages/InventoryRecipes';
import UserManage from './pages/UserManage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" />} />
        <Route path="/login" element={<Login />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/menus" element={<MenuManage />} />
        <Route path="/inventory" element={<InventoryRecipes defaultTab="stock" />} />
        <Route path="/recipes" element={<InventoryRecipes defaultTab="recipe" />} />
        <Route path="/kitchen" element={<KitchenDisplay />} />
        <Route path="/pos" element={<CashierPOS />} />
        <Route path="/users" element={<UserManage />} />
        <Route path="/order/:tableNumber" element={<CustomerOrder />} />
      </Routes>
    </BrowserRouter>
  );
}