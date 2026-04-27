import React, { useState, useEffect, useRef } from 'react';
import { collection, getDocs, doc, updateDoc, deleteDoc, addDoc, onSnapshot, setDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage } from '../firebase';
import { useAuth } from '../contexts/AuthContext';
import { Navigate, Link } from 'react-router-dom';
import { LayoutDashboard, UtensilsCrossed, Users, TrendingUp, AlertCircle, Edit2, Trash2, Plus, ArrowLeft, Download, Upload, Megaphone } from 'lucide-react';
import { format, differenceInDays } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import * as XLSX from 'xlsx';

export const AdminDashboard = () => {
  const { isAdmin, isMaster, loading: authLoading } = useAuth();
  const [activeTab, setActiveTab] = useState<'menu' | 'crm' | 'users'>('menu');
  const [products, setProducts] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [invites, setInvites] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Form states
  const [isEditing, setIsEditing] = useState(false);
  const [currentProduct, setCurrentProduct] = useState<any>(null);
  const [formData, setFormData] = useState({ name: '', description: '', price: '', category: '', imageUrl: '' });
  const [isUploading, setIsUploading] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Invite states
  const [isInviting, setIsInviting] = useState(false);
  const [inviteForm, setInviteForm] = useState({ name: '', email: '', role: 'client' });

  // Modal states
  const [productToDelete, setProductToDelete] = useState<string | null>(null);
  const [inviteToDelete, setInviteToDelete] = useState<string | null>(null);
  const [alertMessage, setAlertMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }

    const unsubProducts = onSnapshot(collection(db, 'products'), (snap) => {
      setProducts(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    const unsubOrders = onSnapshot(collection(db, 'orders'), (snap) => {
      setOrders(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    let unsubUsers = () => {};
    let unsubInvites = () => {};

    if (isMaster) {
      unsubUsers = onSnapshot(collection(db, 'users'), (snap) => {
        setUsers(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      });

      unsubInvites = onSnapshot(collection(db, 'invites'), (snap) => {
        setInvites(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      });
    }

    setLoading(false);

    return () => {
      unsubProducts();
      unsubOrders();
      unsubUsers();
      unsubInvites();
    };
  }, [isAdmin, isMaster]);

  if (authLoading || loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-zinc-950">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-500"></div>
      </div>
    );
  }

  if (!isAdmin) {
    return <Navigate to="/" />;
  }

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const productData = {
        name: formData.name,
        description: formData.description,
        price: parseFloat(formData.price),
        category: formData.category,
        imageUrl: formData.imageUrl
      };

      if (currentProduct) {
        await updateDoc(doc(db, 'products', currentProduct.id), productData);
      } else {
        await addDoc(collection(db, 'products'), productData);
      }
      setIsEditing(false);
      setCurrentProduct(null);
      setFormData({ name: '', description: '', price: '', category: '', imageUrl: '' });
    } catch (error) {
      console.error("Error saving product:", error);
      setAlertMessage("Erro ao salvar produto.");
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      // If it's a PDF, we can't easily compress it to base64 in the browser without heavy libraries.
      // For PDFs, we'll just read it as a data URL if it's small enough (< 500kb).
      if (file.type === 'application/pdf') {
        if (file.size > 500 * 1024) {
          setAlertMessage("O PDF é muito grande. O tamanho máximo é 500KB.");
          setIsUploading(false);
          return;
        }
        const reader = new FileReader();
        reader.onloadend = () => {
          setFormData({ ...formData, imageUrl: reader.result as string });
          setIsUploading(false);
        };
        reader.readAsDataURL(file);
        return;
      }

      // For images, compress them using canvas
      const reader = new FileReader();
      reader.onload = (event) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;
          
          // Max dimensions
          const MAX_SIZE = 800;
          if (width > height && width > MAX_SIZE) {
            height *= MAX_SIZE / width;
            width = MAX_SIZE;
          } else if (height > MAX_SIZE) {
            width *= MAX_SIZE / height;
            height = MAX_SIZE;
          }
          
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, width, height);
          
          // Compress to JPEG with 0.7 quality
          const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
          
          // Check if the resulting base64 is too large for Firestore (1MB limit, we keep it under 800KB)
          if (dataUrl.length > 800 * 1024) {
            setAlertMessage("A imagem é muito grande mesmo após compressão. Tente uma imagem menor.");
          } else {
            setFormData({ ...formData, imageUrl: dataUrl });
          }
          setIsUploading(false);
        };
        img.src = event.target?.result as string;
      };
      reader.readAsDataURL(file);
    } catch (error) {
      console.error("Error processing image:", error);
      setAlertMessage("Erro ao processar a imagem.");
      setIsUploading(false);
    }
  };

  const handleDeleteProduct = (id: string) => {
    setProductToDelete(id);
  };

  const confirmDeleteProduct = async () => {
    if (productToDelete) {
      try {
        await deleteDoc(doc(db, 'products', productToDelete));
      } catch (error) {
        console.error("Error deleting product:", error);
        setAlertMessage("Erro ao excluir produto.");
      } finally {
        setProductToDelete(null);
      }
    }
  };

  const handleInviteUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const email = inviteForm.email.toLowerCase().trim();
      await setDoc(doc(db, 'invites', email), {
        name: inviteForm.name,
        email: email,
        role: inviteForm.role,
        createdAt: Date.now()
      });
      setIsInviting(false);
      setInviteForm({ name: '', email: '', role: 'client' });
    } catch (error) {
      console.error("Error inviting user:", error);
      setAlertMessage("Erro ao convidar usuário.");
    }
  };

  // CRM Calculations
  const totalRevenue = orders.reduce((sum, o) => sum + o.total, 0);
  
  // Top Items
  const itemCounts: Record<string, number> = {};
  orders.forEach(order => {
    order.items.forEach((item: any) => {
      itemCounts[item.name] = (itemCounts[item.name] || 0) + item.quantity;
    });
  });
  const topItems = Object.entries(itemCounts).sort((a, b) => b[1] - a[1]).slice(0, 5);

  // Top Customers
  const customerStats: Record<string, { name: string, phone: string, totalSpent: number, orderCount: number, lastOrder: number }> = {};
  orders.forEach(order => {
    const rawPhone = order.customerPhone || '';
    let normalizedPhone = rawPhone.replace(/\D/g, '');
    // Remove leading zeros for proper grouping (e.g., 034997071990 -> 34997071990)
    normalizedPhone = normalizedPhone.replace(/^0+/, '');
    
    const key = normalizedPhone || order.userId || 'unknown';

    if (!customerStats[key]) {
      customerStats[key] = { name: order.customerName, phone: order.customerPhone, totalSpent: 0, orderCount: 0, lastOrder: 0 };
    }
    customerStats[key].totalSpent += order.total;
    customerStats[key].orderCount += 1;
    if (order.createdAt > customerStats[key].lastOrder) {
      customerStats[key].lastOrder = order.createdAt;
      customerStats[key].name = order.customerName;
      // Keep the most recent phone format entered by the user for display
      customerStats[key].phone = order.customerPhone;
    }
  });
  const topCustomers = Object.values(customerStats).sort((a, b) => b.totalSpent - a.totalSpent).slice(0, 5);

  // Retention Alert (> 15 days)
  const now = Date.now();
  const atRiskCustomers = Object.values(customerStats).filter(c => differenceInDays(now, c.lastOrder) > 15);

  const activeEmails = new Set(users.map(u => u.email));
  const pendingInvites = invites.filter(i => !activeEmails.has(i.email));
  const allUsers = [
    ...users.map(u => ({ ...u, status: 'Ativo', isInvite: false })),
    ...pendingInvites.map(i => ({ ...i, status: 'Pendente', isInvite: true }))
  ];

  const exportMenuToExcel = () => {
    const data = products.map(p => ({
      'Nome': p.name,
      'Categoria': p.category,
      'Preço (R$)': p.price,
      'Descrição': p.description,
      'URL da Imagem': p.imageUrl || ''
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Cardápio");
    XLSX.writeFile(wb, "cardapio.xlsx");
  };

  const downloadMenuTemplate = () => {
    const templateData = [{
      'Nome': 'Exemplo: Hambúrguer Clássico',
      'Categoria': 'Lanches',
      'Preço (R$)': 25.90,
      'Descrição': 'Pão, carne 160g, queijo, alface e tomate.',
      'URL da Imagem': 'https://exemplo.com/imagem.jpg'
    }];
    const ws = XLSX.utils.json_to_sheet(templateData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Modelo");
    XLSX.writeFile(wb, "modelo_importacao_cardapio.xlsx");
  };

  const handleImportExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImporting(true);
    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data);
      const worksheet = workbook.Sheets[workbook.SheetNames[0]];
      const jsonData = XLSX.utils.sheet_to_json<any>(worksheet);

      let importedCount = 0;
      for (const row of jsonData) {
        if (row['Nome'] && row['Preço (R$)']) {
          const productData = {
            name: String(row['Nome']),
            category: String(row['Categoria'] || 'Geral'),
            price: Number(row['Preço (R$)']) || 0,
            description: String(row['Descrição'] || ''),
            imageUrl: String(row['URL da Imagem'] || '')
          };
          await addDoc(collection(db, 'products'), productData);
          importedCount++;
        }
      }
      setAlertMessage(`Importação concluída! ${importedCount} produtos adicionados.`);
    } catch (error) {
      console.error("Erro ao importar Excel:", error);
      setAlertMessage("Erro ao importar o arquivo. Verifique se o formato está correto.");
    } finally {
      setIsImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const exportCRMToExcel = () => {
    // Top Clientes
    const customersData = Object.values(customerStats)
      .sort((a, b) => b.totalSpent - a.totalSpent)
      .map(c => ({
        'Nome': c.name,
        'Telefone': c.phone,
        'Total Gasto (R$)': c.totalSpent,
        'Recorrência (Qtd. Pedidos)': c.orderCount,
        'Último Pedido': format(c.lastOrder, "dd/MM/yyyy HH:mm")
      }));
    const wsCustomers = XLSX.utils.json_to_sheet(customersData);

    // Pratos Mais Vendidos
    const itemsData = Object.entries(itemCounts)
      .sort((a, b) => b[1] - a[1])
      .map(([name, quantity]) => ({
        'Prato/Produto': name,
        'Quantidade Vendida': quantity
      }));
    const wsItems = XLSX.utils.json_to_sheet(itemsData);

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, wsCustomers, "Top Clientes");
    XLSX.utils.book_append_sheet(wb, wsItems, "Mais Vendidos");
    XLSX.writeFile(wb, "relatorio_crm.xlsx");
  };

  return (
    <div className="min-h-screen bg-zinc-950 flex flex-col md:flex-row">
      {/* Modals */}
      {alertMessage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-zinc-900 border border-zinc-800 p-6 rounded-2xl max-w-sm w-full">
            <p className="text-white mb-6">{alertMessage}</p>
            <div className="flex justify-end">
              <button onClick={() => setAlertMessage(null)} className="bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded-xl font-medium transition-colors">
                OK
              </button>
            </div>
          </div>
        </div>
      )}

      {productToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-zinc-900 border border-zinc-800 p-6 rounded-2xl max-w-sm w-full">
            <h3 className="text-xl font-bold text-white mb-2">Excluir Produto</h3>
            <p className="text-zinc-400 mb-6">Tem certeza que deseja excluir este produto? Esta ação não pode ser desfeita.</p>
            <div className="flex justify-end gap-3">
              <button onClick={() => setProductToDelete(null)} className="px-4 py-2 rounded-xl font-medium text-zinc-400 hover:text-white transition-colors">
                Cancelar
              </button>
              <button onClick={confirmDeleteProduct} className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-xl font-medium transition-colors">
                Excluir
              </button>
            </div>
          </div>
        </div>
      )}

      {inviteToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-zinc-900 border border-zinc-800 p-6 rounded-2xl max-w-sm w-full">
            <h3 className="text-xl font-bold text-white mb-2">Cancelar Convite</h3>
            <p className="text-zinc-400 mb-6">Tem certeza que deseja cancelar este convite?</p>
            <div className="flex justify-end gap-3">
              <button onClick={() => setInviteToDelete(null)} className="px-4 py-2 rounded-xl font-medium text-zinc-400 hover:text-white transition-colors">
                Voltar
              </button>
              <button onClick={async () => {
                try {
                  await deleteDoc(doc(db, 'invites', inviteToDelete));
                } catch (e) {
                  console.error(e);
                  setAlertMessage("Erro ao cancelar convite.");
                } finally {
                  setInviteToDelete(null);
                }
              }} className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-xl font-medium transition-colors">
                Cancelar Convite
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sidebar */}
      <div className="w-full md:w-64 bg-zinc-900 border-r border-zinc-800 p-4">
        <h2 className="text-xl font-bold text-white mb-8 px-4 flex items-center gap-2">
          <LayoutDashboard className="h-5 w-5 text-orange-500" />
          Painel Admin
        </h2>
        <nav className="space-y-2">
          <button
            onClick={() => setActiveTab('menu')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-colors ${
              activeTab === 'menu' ? 'bg-orange-500 text-white' : 'text-zinc-400 hover:bg-zinc-800 hover:text-white'
            }`}
          >
            <UtensilsCrossed className="h-5 w-5" />
            Gestão do Cardápio
          </button>
          <button
            onClick={() => setActiveTab('crm')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-colors ${
              activeTab === 'crm' ? 'bg-orange-500 text-white' : 'text-zinc-400 hover:bg-zinc-800 hover:text-white'
            }`}
          >
            <TrendingUp className="h-5 w-5" />
            CRM e Relatórios
          </button>
          {isMaster && (
            <button
              onClick={() => setActiveTab('users')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-colors ${
                activeTab === 'users' ? 'bg-orange-500 text-white' : 'text-zinc-400 hover:bg-zinc-800 hover:text-white'
              }`}
            >
              <Users className="h-5 w-5" />
              Usuários
            </button>
          )}

          <div className="pt-8 mt-8 border-t border-zinc-800">
            <Link
              to="/"
              className="w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-colors text-zinc-400 hover:bg-zinc-800 hover:text-white"
            >
              <ArrowLeft className="h-5 w-5" />
              Voltar ao Cardápio
            </Link>
          </div>
        </nav>
      </div>

      {/* Main Content */}
      <div className="flex-1 p-4 md:p-8 overflow-y-auto">
        {activeTab === 'menu' && (
          <div className="max-w-5xl mx-auto">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4">
              <h1 className="text-3xl font-bold text-white">Cardápio</h1>
              <div className="flex flex-wrap gap-3">
                <button
                  onClick={downloadMenuTemplate}
                  className="bg-zinc-800 hover:bg-zinc-700 text-white px-4 py-2 rounded-xl font-medium flex items-center gap-2 transition-colors"
                >
                  <Download className="h-5 w-5" />
                  <span className="hidden sm:inline">Baixar Modelo</span>
                </button>
                
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  onChange={handleImportExcel} 
                  accept=".xlsx, .xls" 
                  className="hidden" 
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isImporting}
                  className="bg-zinc-800 hover:bg-zinc-700 text-white px-4 py-2 rounded-xl font-medium flex items-center gap-2 transition-colors disabled:opacity-50"
                >
                  <Upload className="h-5 w-5" />
                  <span className="hidden sm:inline">{isImporting ? 'Importando...' : 'Importar Excel'}</span>
                </button>

                <button
                  onClick={exportMenuToExcel}
                  className="bg-zinc-800 hover:bg-zinc-700 text-white px-4 py-2 rounded-xl font-medium flex items-center gap-2 transition-colors"
                >
                  <Download className="h-5 w-5" />
                  <span className="hidden sm:inline">Exportar Excel</span>
                </button>
                <button
                  onClick={() => {
                    setCurrentProduct(null);
                    setFormData({ name: '', description: '', price: '', category: '', imageUrl: '' });
                    setIsEditing(true);
                  }}
                  className="bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded-xl font-medium flex items-center gap-2 transition-colors"
                >
                  <Plus className="h-5 w-5" />
                  <span className="hidden sm:inline">Novo Produto</span>
                </button>
              </div>
            </div>

            {isEditing ? (
              <div className="bg-zinc-900 p-6 rounded-2xl border border-zinc-800 mb-8">
                <h2 className="text-xl font-bold text-white mb-6">{currentProduct ? 'Editar Produto' : 'Novo Produto'}</h2>
                <form onSubmit={handleSaveProduct} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-zinc-400 mb-1">Nome</label>
                      <input required type="text" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2 text-white" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-zinc-400 mb-1">Preço (R$)</label>
                      <input required type="number" step="0.01" value={formData.price} onChange={e => setFormData({...formData, price: e.target.value})} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2 text-white" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-zinc-400 mb-1">Categoria</label>
                      <input required type="text" value={formData.category} onChange={e => setFormData({...formData, category: e.target.value})} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2 text-white" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-zinc-400 mb-1">Imagem do Produto</label>
                      <div className="flex gap-2 items-start">
                        <div className="flex-1 space-y-2">
                          <input 
                            type="url" 
                            value={formData.imageUrl} 
                            onChange={e => setFormData({...formData, imageUrl: e.target.value})} 
                            placeholder="https://exemplo.com/imagem.jpg"
                            className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2 text-white focus:outline-none focus:border-orange-500" 
                          />
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-zinc-500">OU</span>
                            <label className="cursor-pointer bg-zinc-800 hover:bg-zinc-700 text-white px-3 py-1.5 rounded-lg text-sm font-medium transition-colors flex items-center gap-2">
                              {isUploading ? (
                                <span className="animate-pulse">Enviando...</span>
                              ) : (
                                <>
                                  <Upload className="h-4 w-4" />
                                  Fazer Upload
                                </>
                              )}
                              <input 
                                type="file" 
                                accept=".png,.jpg,.jpeg,.pdf" 
                                onChange={handleImageUpload} 
                                className="hidden" 
                                disabled={isUploading}
                              />
                            </label>
                          </div>
                          <p className="text-xs text-zinc-500">Cole um link ou faça upload (PNG, JPG, PDF).</p>
                        </div>
                        {formData.imageUrl && (
                          <div className="shrink-0 flex flex-col items-center gap-2">
                            {formData.imageUrl.toLowerCase().includes('.pdf') ? (
                              <div className="h-16 w-16 bg-zinc-800 rounded-lg border border-zinc-700 flex items-center justify-center text-xs text-zinc-400 text-center p-1 font-bold">PDF</div>
                            ) : (
                              <img src={formData.imageUrl} alt="Preview" className="h-16 w-16 object-cover rounded-lg border border-zinc-800" />
                            )}
                            <button
                              type="button"
                              onClick={() => setFormData({ ...formData, imageUrl: '' })}
                              className="text-xs text-red-500 hover:text-red-400 flex items-center gap-1"
                            >
                              <Trash2 className="h-3 w-3" />
                              Remover
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-zinc-400 mb-1">Descrição</label>
                    <textarea required value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2 text-white h-24" />
                  </div>
                  <div className="flex gap-3 pt-4">
                    <button type="button" onClick={() => setIsEditing(false)} className="px-6 py-2 rounded-xl font-medium text-zinc-400 hover:bg-zinc-800 transition-colors">Cancelar</button>
                    <button type="submit" className="px-6 py-2 rounded-xl font-medium bg-orange-500 text-white hover:bg-orange-600 transition-colors">Salvar</button>
                  </div>
                </form>
              </div>
            ) : (
              <div className="bg-zinc-900 rounded-2xl border border-zinc-800 overflow-hidden">
                <table className="w-full text-left">
                  <thead className="bg-zinc-950 border-b border-zinc-800">
                    <tr>
                      <th className="p-4 text-sm font-medium text-zinc-400">Produto</th>
                      <th className="p-4 text-sm font-medium text-zinc-400">Categoria</th>
                      <th className="p-4 text-sm font-medium text-zinc-400">Preço</th>
                      <th className="p-4 text-sm font-medium text-zinc-400 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800">
                    {products.map(product => (
                      <tr key={product.id} className="hover:bg-zinc-800/50 transition-colors">
                        <td className="p-4">
                          <div className="flex items-center gap-3">
                            {product.imageUrl ? (
                              <img src={product.imageUrl} alt={product.name} className="w-10 h-10 rounded-lg object-cover" />
                            ) : (
                              <div className="w-10 h-10 rounded-lg bg-zinc-800 flex items-center justify-center">
                                <UtensilsCrossed className="h-5 w-5 text-zinc-500" />
                              </div>
                            )}
                            <span className="font-medium text-white">{product.name}</span>
                          </div>
                        </td>
                        <td className="p-4 text-zinc-300">{product.category}</td>
                        <td className="p-4 text-zinc-300">R$ {product.price.toFixed(2)}</td>
                        <td className="p-4 text-right">
                          <div className="flex justify-end gap-2">
                            <button 
                              onClick={() => {
                                setCurrentProduct(product);
                                setFormData({ name: product.name, description: product.description, price: product.price.toString(), category: product.category, imageUrl: product.imageUrl });
                                setIsEditing(true);
                              }}
                              className="p-2 text-zinc-400 hover:text-orange-500 transition-colors"
                            >
                              <Edit2 className="h-4 w-4" />
                            </button>
                            <button 
                              onClick={() => handleDeleteProduct(product.id)}
                              className="p-2 text-zinc-400 hover:text-red-500 transition-colors"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'crm' && (
          <div className="max-w-6xl mx-auto space-y-8">
            <div className="flex justify-between items-center mb-8">
              <h1 className="text-3xl font-bold text-white">CRM e Relatórios</h1>
              <button
                onClick={exportCRMToExcel}
                className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-xl font-medium flex items-center gap-2 transition-colors"
              >
                <Download className="h-5 w-5" />
                <span className="hidden sm:inline">Exportar Relatório (Excel)</span>
              </button>
            </div>
            
            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-zinc-900 p-6 rounded-2xl border border-zinc-800">
                <div className="flex items-center gap-4 mb-4">
                  <div className="p-3 bg-orange-500/20 text-orange-500 rounded-xl">
                    <TrendingUp className="h-6 w-6" />
                  </div>
                  <h3 className="text-lg font-medium text-zinc-400">Receita Total</h3>
                </div>
                <p className="text-3xl font-bold text-white">R$ {totalRevenue.toFixed(2)}</p>
              </div>
              <div className="bg-zinc-900 p-6 rounded-2xl border border-zinc-800">
                <div className="flex items-center gap-4 mb-4">
                  <div className="p-3 bg-blue-500/20 text-blue-500 rounded-xl">
                    <Users className="h-6 w-6" />
                  </div>
                  <h3 className="text-lg font-medium text-zinc-400">Total de Clientes</h3>
                </div>
                <p className="text-3xl font-bold text-white">{Object.keys(customerStats).length}</p>
              </div>
              <div className="bg-zinc-900 p-6 rounded-2xl border border-zinc-800">
                <div className="flex items-center gap-4 mb-4">
                  <div className="p-3 bg-green-500/20 text-green-500 rounded-xl">
                    <UtensilsCrossed className="h-6 w-6" />
                  </div>
                  <h3 className="text-lg font-medium text-zinc-400">Pedidos Realizados</h3>
                </div>
                <p className="text-3xl font-bold text-white">{orders.length}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Top Items */}
              <div className="bg-zinc-900 p-6 rounded-2xl border border-zinc-800">
                <h3 className="text-xl font-bold text-white mb-6">Pratos Mais Vendidos</h3>
                <div className="space-y-4">
                  {topItems.map(([name, count], index) => (
                    <div key={name} className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className="w-6 h-6 rounded-full bg-zinc-800 text-zinc-400 flex items-center justify-center text-sm font-bold">{index + 1}</span>
                        <span className="text-zinc-300">{name}</span>
                      </div>
                      <span className="font-bold text-white">{count}x</span>
                    </div>
                  ))}
                  {topItems.length === 0 && <p className="text-zinc-500">Nenhum dado disponível.</p>}
                </div>
              </div>

              {/* Top Customers */}
              <div className="bg-zinc-900 p-6 rounded-2xl border border-zinc-800">
                <h3 className="text-xl font-bold text-white mb-6">Top Clientes</h3>
                <div className="space-y-4">
                  {topCustomers.map((customer, index) => (
                    <div key={index} className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className="w-6 h-6 rounded-full bg-orange-500/20 text-orange-500 flex items-center justify-center text-sm font-bold">{index + 1}</span>
                        <div>
                          <p className="text-zinc-300 font-medium">{customer.name}</p>
                          <p className="text-xs text-zinc-500">{customer.phone}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-white">R$ {customer.totalSpent.toFixed(2)}</p>
                        <p className="text-xs text-zinc-500">Recorrência: {customer.orderCount} pedidos</p>
                      </div>
                    </div>
                  ))}
                  {topCustomers.length === 0 && <p className="text-zinc-500">Nenhum dado disponível.</p>}
                </div>
              </div>
            </div>

            {/* Retention Alert */}
            <div className="bg-red-500/10 border border-red-500/20 p-6 rounded-2xl">
              <div className="flex items-center gap-3 mb-6">
                <AlertCircle className="h-6 w-6 text-red-500" />
                <h3 className="text-xl font-bold text-white">Alerta de Retenção (&gt; 15 dias sem pedir)</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {atRiskCustomers.map((customer, index) => (
                  <div key={index} className="bg-zinc-950 p-4 rounded-xl border border-zinc-800/50">
                    <p className="font-bold text-white mb-1">{customer.name}</p>
                    <p className="text-sm text-zinc-400 mb-3">{customer.phone}</p>
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-red-400 font-medium">
                        Último pedido: {format(customer.lastOrder, "dd/MM/yyyy")}
                      </span>
                      <a 
                        href={`https://wa.me/55${customer.phone.replace(/\D/g, '')}?text=Olá ${customer.name}, estamos com saudades! Temos uma oferta especial para você no Reinado Burger.`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-orange-500 hover:text-orange-400 font-medium"
                      >
                        Enviar Oferta
                      </a>
                    </div>
                  </div>
                ))}
                {atRiskCustomers.length === 0 && <p className="text-zinc-500">Nenhum cliente em risco no momento.</p>}
              </div>
            </div>

          </div>
        )}

        {activeTab === 'users' && isMaster && (
          <div className="max-w-5xl mx-auto">
            <div className="flex justify-between items-center mb-8">
              <div>
                <h1 className="text-3xl font-bold text-white mb-2">Gestão de Usuários</h1>
                <p className="text-zinc-400">Gerencie quem tem acesso ao painel administrativo.</p>
              </div>
              <button
                onClick={() => setIsInviting(true)}
                className="bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded-xl font-medium flex items-center gap-2 transition-colors"
              >
                <Plus className="h-5 w-5" />
                Novo Usuário
              </button>
            </div>

            {isInviting && (
              <div className="bg-zinc-900 p-6 rounded-2xl border border-zinc-800 mb-8">
                <h2 className="text-xl font-bold text-white mb-6">Convidar Novo Usuário</h2>
                <form onSubmit={handleInviteUser} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-zinc-400 mb-1">Nome</label>
                      <input required type="text" value={inviteForm.name} onChange={e => setInviteForm({...inviteForm, name: e.target.value})} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2 text-white" placeholder="Nome do usuário" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-zinc-400 mb-1">Email</label>
                      <input required type="email" value={inviteForm.email} onChange={e => setInviteForm({...inviteForm, email: e.target.value})} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2 text-white" placeholder="email@exemplo.com" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-zinc-400 mb-1">Nível de Acesso</label>
                      <select required value={inviteForm.role} onChange={e => setInviteForm({...inviteForm, role: e.target.value})} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2 text-white">
                        <option value="client">Cliente</option>
                        <option value="admin">Administrador</option>
                      </select>
                    </div>
                  </div>
                  <div className="flex gap-3 pt-4">
                    <button type="button" onClick={() => setIsInviting(false)} className="px-6 py-2 rounded-xl font-medium text-zinc-400 hover:bg-zinc-800 transition-colors">Cancelar</button>
                    <button type="submit" className="px-6 py-2 rounded-xl font-medium bg-orange-500 text-white hover:bg-orange-600 transition-colors">Enviar Convite</button>
                  </div>
                </form>
              </div>
            )}

            <div className="bg-zinc-900 rounded-2xl border border-zinc-800 overflow-hidden">
              <table className="w-full text-left">
                <thead className="bg-zinc-950 border-b border-zinc-800">
                  <tr>
                    <th className="p-4 text-sm font-medium text-zinc-400">Nome</th>
                    <th className="p-4 text-sm font-medium text-zinc-400">Email</th>
                    <th className="p-4 text-sm font-medium text-zinc-400">Status</th>
                    <th className="p-4 text-sm font-medium text-zinc-400">Nível de Acesso</th>
                    <th className="p-4 text-sm font-medium text-zinc-400 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800">
                  {allUsers.map(user => (
                    <tr key={user.id} className="hover:bg-zinc-800/50 transition-colors">
                      <td className="p-4 font-medium text-white">{user.name}</td>
                      <td className="p-4 text-zinc-400">{user.email || '-'}</td>
                      <td className="p-4">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${user.status === 'Ativo' ? 'bg-green-500/10 text-green-500' : 'bg-yellow-500/10 text-yellow-500'}`}>
                          {user.status}
                        </span>
                      </td>
                      <td className="p-4">
                        {user.role === 'master' ? (
                          <span className="px-3 py-1.5 text-sm font-medium text-purple-500 border border-purple-500/50 rounded-lg bg-zinc-950">
                            Master
                          </span>
                        ) : (
                          <select
                            value={user.role}
                            onChange={async (e) => {
                              try {
                                if (user.isInvite) {
                                  await updateDoc(doc(db, 'invites', user.id), { role: e.target.value });
                                } else {
                                  await updateDoc(doc(db, 'users', user.id), { role: e.target.value });
                                }
                              } catch (error) {
                                console.error("Error updating user role:", error);
                                setAlertMessage("Erro ao atualizar nível de acesso.");
                              }
                            }}
                            className={`bg-zinc-950 border rounded-lg px-3 py-1.5 text-sm font-medium focus:outline-none focus:ring-1 focus:ring-orange-500 ${
                              user.role === 'admin' 
                                ? 'border-orange-500/50 text-orange-500' 
                                : 'border-zinc-700 text-zinc-300'
                            }`}
                          >
                            <option value="client">Cliente</option>
                            <option value="admin">Administrador</option>
                          </select>
                        )}
                      </td>
                      <td className="p-4 text-right">
                        {user.isInvite && (
                          <button 
                            onClick={() => setInviteToDelete(user.id)}
                            className="text-red-400 hover:text-red-300 p-2"
                            title="Cancelar Convite"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {allUsers.length === 0 && (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-zinc-500">
                        Nenhum usuário encontrado.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
