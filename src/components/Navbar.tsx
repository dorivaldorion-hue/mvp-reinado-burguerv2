import React from 'react';
import { ShoppingBag, Crown, LogIn, LogOut, ShieldCheck } from 'lucide-react';
import { useCart } from '../contexts/CartContext';
import { useAuth } from '../contexts/AuthContext';
import { loginWithGoogle, logout } from '../firebase';
import { Link, useNavigate } from 'react-router-dom';

export const Navbar = () => {
  const { items, setIsOpen } = useCart();
  const { user, isAdmin, loading } = useAuth();
  const navigate = useNavigate();
  const [justLoggedIn, setJustLoggedIn] = React.useState(false);

  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);

  const handleLogin = async () => {
    try {
      await loginWithGoogle();
      setJustLoggedIn(true);
    } catch (error) {
      console.error("Login failed:", error);
    }
  };

  React.useEffect(() => {
    if (justLoggedIn && isAdmin) {
      setJustLoggedIn(false);
      navigate('/admin');
    }
  }, [isAdmin, justLoggedIn, navigate]);

  return (
    <nav className="sticky top-0 z-40 w-full bg-zinc-950/80 backdrop-blur-md border-b border-orange-500/20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <Link to="/" className="flex items-center gap-2">
            <Crown className="h-8 w-8 text-orange-500" />
            <span className="font-bold text-xl tracking-tight text-white">
              Reinado <span className="text-orange-500">Burger</span>
            </span>
          </Link>

          <div className="flex items-center gap-4">
            {isAdmin && (
              <Link to="/admin" className="flex items-center gap-2 text-sm font-medium text-zinc-300 hover:text-white bg-zinc-900 px-3 py-1.5 rounded-full border border-zinc-800">
                <ShieldCheck className="h-4 w-4" />
                <span className="hidden sm:inline">Painel Admin</span>
              </Link>
            )}
            
            {user ? (
              <button onClick={logout} className="text-sm font-medium text-zinc-400 hover:text-white flex items-center gap-2">
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Sair</span>
              </button>
            ) : (
              <button onClick={handleLogin} className="text-sm font-medium text-zinc-400 hover:text-white flex items-center gap-2">
                <LogIn className="h-4 w-4" />
                <span className="hidden sm:inline">Entrar</span>
              </button>
            )}

            <button 
              onClick={() => setIsOpen(true)}
              className="relative p-2 text-zinc-300 hover:text-orange-500 transition-colors"
            >
              <ShoppingBag className="h-6 w-6" />
              {itemCount > 0 && (
                <span className="absolute top-0 right-0 inline-flex items-center justify-center px-2 py-1 text-xs font-bold leading-none text-white transform translate-x-1/4 -translate-y-1/4 bg-orange-500 rounded-full">
                  {itemCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>
    </nav>
  );
};
