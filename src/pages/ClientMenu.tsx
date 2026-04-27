import React, { useEffect, useState } from 'react';
import { collection, getDocs, setDoc, doc } from 'firebase/firestore';
import { db } from '../firebase';
import { ProductCard } from '../components/ProductCard';
import { initialProducts } from '../data/initialProducts';
import { Flame, ChevronDown, List, ShoppingCart, Search } from 'lucide-react';
import { useCart } from '../contexts/CartContext';

export const ClientMenu = () => {
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState('Todos');
  
  const { items, isOpen, setIsOpen } = useCart();
  const cartItemsCount = items.reduce((sum, item) => sum + item.quantity, 0);

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const querySnapshot = await getDocs(collection(db, 'products'));
        let fetchedProducts = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

        // Seed initial products if empty
        if (fetchedProducts.length === 0) {
          for (const p of initialProducts) {
            const newDocRef = doc(collection(db, 'products'));
            await setDoc(newDocRef, p);
            fetchedProducts.push({ id: newDocRef.id, ...p });
          }
        }
        setProducts(fetchedProducts);
      } catch (error) {
        console.error("Error fetching products:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchProducts();
  }, []);

  const categories = ['Todos', ...Array.from(new Set(products.map(p => p.category)))];
  
  const filteredProducts = activeCategory === 'Todos' 
    ? products 
    : products.filter(p => p.category === activeCategory);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FDFBF7] pb-24 font-sans">
      {/* Top Header */}
      <div className="bg-[#FF6B00] text-white py-4 px-4 sticky top-0 z-40">
        <h1 className="text-3xl font-burger tracking-wider">Reinado Burger</h1>
      </div>

      {/* Hero Banner */}
      <div className="relative h-[300px] flex items-center justify-center overflow-hidden bg-[#FF6B00]">
        <video 
          src="https://res.cloudinary.com/dezwlu6p2/video/upload/v1775850800/Hamburger_assembled_all_202604101652_iuvz9c.mp4" 
          autoPlay 
          loop 
          muted 
          playsInline
          className="absolute inset-0 w-full h-full object-cover opacity-40 mix-blend-overlay"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#FF6B00] via-transparent to-transparent" />
        <div className="relative z-10 text-center px-4 flex flex-col items-center">
          <div className="inline-flex items-center justify-center gap-2 bg-[#FFC107]/20 text-[#FFC107] px-4 py-1.5 rounded-full text-xs font-bold mb-2 border border-[#FFC107]/30">
            <Flame className="h-3 w-3" />
            DESDE 2020
          </div>
          <div className="inline-flex items-center justify-center gap-2 bg-white/10 text-white px-4 py-1.5 rounded-full text-xs font-medium mb-4 backdrop-blur-sm">
            TER A DOM • 18:30 ÀS 23:30
          </div>
          <h2 className="text-6xl font-burger text-white tracking-wider mb-2">
            Reinado Burger
          </h2>
          <p className="text-zinc-200 text-sm max-w-md mx-auto font-medium mb-6">
            Para curtir com quem ama viver bons momentos
          </p>
          <button className="bg-[#FFC107] text-black px-6 py-2.5 rounded-full font-bold flex items-center gap-2 hover:bg-yellow-500 transition-colors">
            Ver Cardápio <ChevronDown className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Sticky Category Menu */}
      <div className="sticky top-[72px] z-30 bg-[#FDFBF7] border-b border-zinc-200 py-3 shadow-sm">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex overflow-x-auto gap-3 pb-2 scrollbar-thin scrollbar-thumb-zinc-300 scrollbar-track-transparent snap-x">
            {categories.map(category => (
              <button
                key={category}
                onClick={() => setActiveCategory(category)}
                className={`whitespace-nowrap px-5 py-2 rounded-full font-medium text-sm transition-all border snap-start ${
                  activeCategory === category 
                    ? 'bg-[#FF6B00] text-white border-[#FF6B00]' 
                    : 'bg-white text-zinc-700 border-zinc-200 hover:border-zinc-300 shadow-sm'
                }`}
              >
                {category}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Product List */}
      <div className="max-w-3xl mx-auto px-4 py-6">
        <div className="flex items-center gap-2 mb-4">
          <h2 className="text-2xl font-bold text-[#1A1A1A] flex items-center gap-2">
            <span className="text-[#FFC107]">🍔</span> {activeCategory}
          </h2>
        </div>
        
        <div className="flex flex-col">
          {filteredProducts.map(product => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </div>

      {/* Fixed Bottom Navigation */}
      <div className="fixed bottom-0 left-0 right-0 bg-[#FDFBF7] border-t border-zinc-200 pb-4 pt-2 z-40">
        <div className="flex justify-between items-center px-8 max-w-md mx-auto relative">
          <button 
            onClick={() => {
              window.scrollTo({ top: 300, behavior: 'smooth' });
            }}
            className="flex flex-col items-center gap-1 text-zinc-500 hover:text-[#FF6B00] transition-colors"
          >
            <List className="h-6 w-6" />
            <span className="text-[10px] font-medium">Categorias</span>
          </button>
          
          <div className="absolute left-1/2 -translate-x-1/2 -top-6">
            <button 
              onClick={() => setIsOpen(true)}
              className="bg-[#FF6B00] text-white p-4 rounded-full shadow-lg shadow-orange-500/30 hover:bg-[#e65a00] transition-colors relative"
            >
              <ShoppingCart className="h-7 w-7" />
              {cartItemsCount > 0 && (
                <span className="absolute 0 right-0 bg-white text-[#FF6B00] text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center border-2 border-[#FDFBF7]">
                  {cartItemsCount}
                </span>
              )}
            </button>
          </div>

          <button 
            onClick={() => setIsOpen(true)}
            className="flex flex-col items-center gap-1 text-zinc-500 hover:text-[#FF6B00] transition-colors"
          >
            <ShoppingCart className="h-6 w-6" />
            <span className="text-[10px] font-medium">Buscar</span>
          </button>
        </div>
      </div>
    </div>
  );
};
