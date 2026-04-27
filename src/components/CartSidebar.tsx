import React, { useState } from 'react';
import { X, Minus, Plus, ShoppingCart, Trash2, Info } from 'lucide-react';
import { useCart } from '../contexts/CartContext';
import { useAuth } from '../contexts/AuthContext';
import { loginWithGoogle, db } from '../firebase';
import { collection, addDoc, doc, setDoc } from 'firebase/firestore';
import { motion, AnimatePresence } from 'motion/react';

export const CartSidebar = () => {
  const { items, isOpen, setIsOpen, updateQuantity, removeItem, total, clearCart } = useCart();
  const { user, profile } = useAuth();
  const [orderSuccess, setOrderSuccess] = useState(false);
  const [whatsappLink, setWhatsappLink] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [orderType, setOrderType] = useState<'delivery' | 'pickup'>('delivery');
  const [address, setAddress] = useState('');
  const [addressNumber, setAddressNumber] = useState('');
  const [addressRef, setAddressRef] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Pix (Chave no WhatsApp)');
  const [observations, setObservations] = useState('');

  // Pre-fill if profile exists
  React.useEffect(() => {
    if (profile) {
      setName(profile.name || '');
      setPhone(profile.phone || '');
    }
  }, [profile]);

  const confirmOrder = async () => {
    if (!name || !phone) {
      alert("Por favor, preencha nome e telefone.");
      return;
    }

    try {
      // Save or update user profile with name and phone
      if (user) {
        const userRef = doc(db, 'users', user.uid);
        await setDoc(userRef, {
          name,
          phone,
          role: profile?.role || 'client',
          createdAt: profile?.createdAt || Date.now()
        }, { merge: true });
      }

      const orderData = {
        userId: user?.uid || 'anonymous',
        customerName: name,
        customerPhone: phone,
        orderType,
        address: orderType === 'delivery' ? `${address}, ${addressNumber} - ${addressRef}` : 'Retirada no Local',
        paymentMethod,
        observations,
        items: items,
        total: total,
        status: 'pending',
        createdAt: Date.now()
      };

      await addDoc(collection(db, 'orders'), orderData);
      
      // Format WhatsApp message
      let message = `*Novo Pedido - Reinado Burger* 🍔\n\n`;
      message += `*Cliente:* ${name}\n`;
      message += `*Telefone:* ${phone}\n\n`;
      message += `*Tipo de Pedido:* ${orderType === 'delivery' ? '🛵 Delivery' : '🥡 Retirada'}\n`;
      
      if (orderType === 'delivery') {
        message += `*Endereço:* ${address}, ${addressNumber}\n`;
        if (addressRef) message += `*Referência:* ${addressRef}\n`;
      }
      
      message += `\n*Forma de Pagamento:* ${paymentMethod}\n`;
      if (observations) message += `*Observações:* ${observations}\n`;
      
      message += `\n*Itens:*\n`;
      items.forEach(item => {
        message += `${item.quantity}x ${item.name} - R$ ${(item.price * item.quantity).toFixed(2)}\n`;
      });
      message += `\n*Total: R$ ${total.toFixed(2)}*`;

      const encodedMessage = encodeURIComponent(message);
      const url = `https://wa.me/5534997701990?text=${encodedMessage}`;
      
      // Open WhatsApp directly
      window.open(url, '_blank') || (window.location.href = url);

      clearCart();
      setIsOpen(false);
    } catch (error) {
      console.error("Error creating order:", error);
      alert("Erro ao criar pedido. Tente novamente.");
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50"
          />
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed inset-y-0 right-0 w-full max-w-md bg-[#FDFBF7] border-l border-zinc-200 shadow-2xl z-50 flex flex-col font-sans"
          >
            <div className="flex items-center justify-between p-4 border-b border-zinc-200 bg-white">
              <h2 className="text-xl font-bold text-[#FF6B00] flex items-center gap-2 uppercase tracking-wide">
                <ShoppingCart className="h-5 w-5" />
                Meu Pedido
              </h2>
              <div className="flex items-center gap-2">
                <button onClick={() => setIsOpen(false)} className="p-2 text-zinc-400 hover:text-zinc-600 rounded-full hover:bg-zinc-100 transition-colors">
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {items.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-zinc-400 space-y-4">
                  <ShoppingCart className="h-16 w-16 opacity-20" />
                  <p>Seu carrinho está vazio</p>
                </div>
              ) : (
                <div className="space-y-6 pb-6">
                  {/* Items List */}
                  <div className="space-y-4">
                    {items.map(item => (
                      <div key={item.id} className="flex gap-4 bg-white p-4 rounded-2xl border border-zinc-200 shadow-sm">
                        <div className="flex-1 flex flex-col justify-between">
                          <div>
                            <h3 className="font-bold text-[#1A1A1A] text-[15px] leading-tight">{item.name}</h3>
                            <p className="text-zinc-500 text-sm mt-1">R$ {item.price.toFixed(2)} x {item.quantity} = R$ {(item.price * item.quantity).toFixed(2)}</p>
                          </div>
                          <div className="flex items-center justify-between mt-4">
                            <div className="flex items-center gap-4 bg-white rounded-xl px-2 py-1 border border-zinc-200 shadow-sm">
                              <button onClick={() => updateQuantity(item.id, item.quantity - 1)} className="text-zinc-500 hover:text-[#1A1A1A] p-1">
                                <Minus className="h-4 w-4" />
                              </button>
                              <span className="text-[15px] font-bold text-[#1A1A1A] w-4 text-center">{item.quantity}</span>
                              <button onClick={() => updateQuantity(item.id, item.quantity + 1)} className="text-zinc-500 hover:text-[#1A1A1A] p-1">
                                <Plus className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        </div>
                        <div className="flex flex-col justify-between items-end">
                          <button onClick={() => removeItem(item.id)} className="p-2 text-red-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-colors">
                            <Trash2 className="h-5 w-5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Totals */}
                  <div className="bg-white p-4 rounded-2xl border border-zinc-200 shadow-sm">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-zinc-500">Subtotal</span>
                      <span className="font-bold text-[#1A1A1A]">R$ {total.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between items-center pt-2 border-t border-zinc-100">
                      <span className="font-bold text-[#1A1A1A] text-lg">Total</span>
                      <span className="font-bold text-[#00A859] text-xl">R$ {total.toFixed(2)}</span>
                    </div>
                  </div>

                  {/* Checkout Form */}
                  <div className="space-y-6 pt-4 border-t border-zinc-200">
                    {/* Dados do Cliente */}
                    <div>
                      <h3 className="font-bold text-[#FF6B00] mb-4 border-b border-zinc-200 pb-2">Dados do Cliente</h3>
                      <div className="space-y-4">
                        <div>
                          <label className="block text-[11px] font-bold text-zinc-500 uppercase tracking-wider mb-1">Seu Nome *</label>
                          <input
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            className="w-full bg-white border border-zinc-200 rounded-xl px-4 py-3 text-[#1A1A1A] focus:outline-none focus:border-[#FF6B00] focus:ring-1 focus:ring-[#FF6B00] transition-all placeholder:text-zinc-400"
                            placeholder="Como te chamamos?"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-zinc-500 uppercase tracking-wider mb-1">WhatsApp *</label>
                          <input
                            type="text"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            className="w-full bg-white border border-zinc-200 rounded-xl px-4 py-3 text-[#1A1A1A] focus:outline-none focus:border-[#FF6B00] focus:ring-1 focus:ring-[#FF6B00] transition-all placeholder:text-zinc-400"
                            placeholder="(34) 99999-9999"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Tipo de Pedido */}
                    <div>
                      <label className="block text-[11px] font-bold text-zinc-500 uppercase tracking-wider mb-2">Tipo de Pedido</label>
                      <div className="flex bg-white rounded-xl border border-zinc-200 p-1">
                        <button
                          onClick={() => setOrderType('delivery')}
                          className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all ${
                            orderType === 'delivery' ? 'bg-[#FF6B00]/10 text-[#FF6B00]' : 'text-zinc-500 hover:bg-zinc-50'
                          }`}
                        >
                          <span className="text-lg">🛵</span> Delivery
                        </button>
                        <button
                          onClick={() => setOrderType('pickup')}
                          className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all ${
                            orderType === 'pickup' ? 'bg-[#FF6B00]/10 text-[#FF6B00]' : 'text-zinc-500 hover:bg-zinc-50'
                          }`}
                        >
                          <span className="text-lg">🥡</span> Retirada
                        </button>
                      </div>
                    </div>

                    {/* Endereço (só mostra se for delivery) */}
                    {orderType === 'delivery' && (
                      <div className="space-y-4 animate-in fade-in slide-in-from-top-2">
                        <div>
                          <label className="block text-[11px] font-bold text-zinc-500 uppercase tracking-wider mb-1">Endereço *</label>
                          <input
                            type="text"
                            value={address}
                            onChange={(e) => setAddress(e.target.value)}
                            className="w-full bg-white border border-zinc-200 rounded-xl px-4 py-3 text-[#1A1A1A] focus:outline-none focus:border-[#FF6B00] focus:ring-1 focus:ring-[#FF6B00] transition-all placeholder:text-zinc-400"
                            placeholder="Rua / Avenida"
                          />
                        </div>
                        <div className="flex gap-4">
                          <div className="w-1/3">
                            <label className="block text-[11px] font-bold text-zinc-500 uppercase tracking-wider mb-1">Nº *</label>
                            <input
                              type="text"
                              value={addressNumber}
                              onChange={(e) => setAddressNumber(e.target.value)}
                              className="w-full bg-white border border-zinc-200 rounded-xl px-4 py-3 text-[#1A1A1A] focus:outline-none focus:border-[#FF6B00] focus:ring-1 focus:ring-[#FF6B00] transition-all placeholder:text-zinc-400"
                              placeholder="123"
                            />
                          </div>
                          <div className="flex-1">
                            <label className="block text-[11px] font-bold text-zinc-500 uppercase tracking-wider mb-1">Referência</label>
                            <input
                              type="text"
                              value={addressRef}
                              onChange={(e) => setAddressRef(e.target.value)}
                              className="w-full bg-white border border-zinc-200 rounded-xl px-4 py-3 text-[#1A1A1A] focus:outline-none focus:border-[#FF6B00] focus:ring-1 focus:ring-[#FF6B00] transition-all placeholder:text-zinc-400"
                              placeholder="Apto, casa, etc"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Forma de Pagamento */}
                    <div>
                      <label className="block text-[11px] font-bold text-zinc-500 uppercase tracking-wider mb-1">Forma de Pagamento</label>
                      <select
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                        className="w-full bg-white border border-zinc-200 rounded-xl px-4 py-3 text-[#1A1A1A] focus:outline-none focus:border-[#FF6B00] focus:ring-1 focus:ring-[#FF6B00] transition-all appearance-none"
                      >
                        <option value="Pix (Chave no WhatsApp)">📱 Pix (Chave no WhatsApp)</option>
                        <option value="Cartão (Maquininha)">💳 Cartão (Maquininha)</option>
                        <option value="Dinheiro">💵 Dinheiro</option>
                      </select>
                    </div>

                    {/* Observações */}
                    <div>
                      <label className="block text-[11px] font-bold text-zinc-500 uppercase tracking-wider mb-1">Observações do pedido (Opcional)</label>
                      <textarea
                        value={observations}
                        onChange={(e) => setObservations(e.target.value)}
                        className="w-full bg-white border border-zinc-200 rounded-xl px-4 py-3 text-[#1A1A1A] focus:outline-none focus:border-[#FF6B00] focus:ring-1 focus:ring-[#FF6B00] transition-all placeholder:text-zinc-400 min-h-[80px]"
                        placeholder="EX: tirar cebola, carne bem passada..."
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {items.length > 0 && (
              <div className="p-4 bg-white border-t border-zinc-200">
                <div className="flex flex-col gap-2">
                  <button
                    onClick={confirmOrder}
                    className="w-full bg-[#00A859] hover:bg-[#008f4c] text-white font-bold py-4 rounded-2xl transition-colors flex items-center justify-center gap-2"
                  >
                    📱 ENVIAR PEDIDO AGORA
                  </button>
                  <p className="text-[10px] text-center text-zinc-500 font-medium">
                    Complete o nome e endereço (*) para enviar.
                  </p>
                </div>
              </div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
