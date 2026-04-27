import React from 'react';
import { Plus } from 'lucide-react';
import { useCart } from '../contexts/CartContext';

interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  imageUrl: string;
  category: string;
}

export const ProductCard = ({ product }: { product: Product }) => {
  const { addItem } = useCart();

  return (
    <div className="bg-transparent py-4 border-b border-zinc-200/60 last:border-0">
      <div className="flex gap-4">
        {/* Image Left */}
        <div className="shrink-0">
          {product.imageUrl ? (
            <img 
              src={product.imageUrl} 
              alt={product.name} 
              className="w-28 h-28 object-cover rounded-2xl shadow-sm"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="w-28 h-28 bg-zinc-100 rounded-2xl flex items-center justify-center shadow-sm">
              <span className="text-zinc-400 text-xs">Sem imagem</span>
            </div>
          )}
        </div>

        {/* Content Right */}
        <div className="flex-1 flex flex-col justify-between py-1">
          <div>
            <h3 className="text-[16px] font-bold text-[#1A1A1A] leading-tight mb-1">{product.name}</h3>
            <p className="text-[#666666] text-[13px] line-clamp-2 leading-snug">{product.description}</p>
          </div>
          
          <div className="mt-3 flex flex-wrap gap-2">
            {/* Price / Add Button styled like the variation buttons in the screenshot */}
            <button 
              onClick={() => addItem(product)}
              className="bg-white border border-zinc-200 rounded-xl px-4 py-2 flex flex-col items-center justify-center shadow-sm hover:border-[#FF6B00] transition-colors min-w-[100px]"
            >
              <span className="text-[11px] text-zinc-500 mb-0.5">Adicionar</span>
              <span className="text-[14px] font-bold text-[#1A1A1A]">R$ {product.price.toFixed(2)}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
