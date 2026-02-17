import React, { useState, useEffect, useMemo, useRef } from 'react';
import { HashRouter, Routes, Route, useNavigate, Link, useLocation } from 'react-router-dom';
import { 
  LayoutDashboard, Users, Trophy, PlayCircle, History, 
  PlusCircle, ChevronLeft, Trash2, Edit2, 
  X, Camera, Clock, Upload, List, Check, ArrowLeft,
  TrendingUp, Minus, Plus, TrendingDown, Archive, Rocket, ChevronDown, Download, AlertTriangle, User, Calendar, LogIn, Lock, Mail, LogOut, Settings, UserPlus, Activity, Target, Zap
} from 'lucide-react';
import { Player, Match, League, GameType, Goal, Season } from './types';

// --- Configuração Padrão ---
const CONFIG_PADRAO = {
  teamName: 'WOLVES',
  primaryColor: '#06b6d4',
  secondaryColor: '#1e40af'
};

// --- Estado Inicial da Partida Ativa ---
const PARTIDA_ATIVA_INICIAL = {
  matchStarted: false,
  squadSelected: false,
  paused: true,
  seconds: 0,
  currentHalf: 1,
  opponentName: '',
  opponentLogo: undefined,
  configMinutes: 20,
  participatingPlayers: [],
  matchGoals: [],
  scoreWolves: 0,
  scoreOpp: 0,
  isPenalties: false,
  penaltiesWolves: 0,
  penaltiesOpponent: 0,
  gameType: 'Amistoso' as GameType,
  leagueId: ''
};

// --- Auxiliares ---

const comprimirImagem = (base64Str: string, maxWidth = 400, maxHeight = 400): Promise<string> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.src = base64Str;
    img.onload = () => {
      const canvas = document.createElement('canvas');
      let width = img.width;
      let height = img.height;
      if (width > height) {
        if (width > maxWidth) { height *= maxWidth / width; width = maxWidth; }
      } else {
        if (height > maxHeight) { width *= maxHeight / height; height = maxHeight; }
      }
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', 0.7));
    };
    img.onerror = () => resolve(base64Str);
  });
};

const salvarSeguro = (key: string, value: any) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.error("Erro ao salvar no localStorage:", e);
  }
};

const obterResultadoPartida = (m: Match) => {
  if (m.scoreWolves > m.scoreOpponent) return 'V';
  if (m.scoreWolves < m.scoreOpponent) return 'D';
  if (m.penaltiesWolves !== undefined && m.penaltiesOpponent !== undefined) {
    if (m.penaltiesWolves > m.penaltiesOpponent) return 'V';
    if (m.penaltiesWolves < m.penaltiesOpponent) return 'D';
  }
  return 'E';
};

const calcularRanking = (jogadoresMestre: Player[], partidas: Match[], idsElencoAtual: string[] = []) => {
  const stats: Record<string, any> = {};
  
  jogadoresMestre.forEach(p => { 
    stats[p.id] = { ...p, goals: 0, assists: 0, played: 0 }; 
  });

  const partidasConcluidas = (partidas || []).filter(m => m.completed);
  partidasConcluidas.forEach(m => {
    (m.participatingPlayers || []).forEach(pid => { 
      if (stats[pid]) stats[pid].played += 1; 
    });
    (m.goals || []).forEach(g => {
      if (!g.isOpponent && g.playerId) {
        if (stats[g.playerId]) stats[g.playerId].goals += 1;
        if (g.assistId && stats[g.assistId]) stats[g.assistId].assists += 1;
      }
    });
  });

  return Object.values(stats)
    .filter((s: any) => s.played > 0 || idsElencoAtual.includes(s.id))
    .map((s: any) => ({ 
      ...s, 
      avgGoals: s.played > 0 ? (s.goals / s.played).toFixed(2) : '0.00', 
      avgAssists: s.played > 0 ? (s.assists / s.played).toFixed(2) : '0.00' 
    }))
    .sort((a, b) => b.goals - a.goals || b.assists - a.assists || b.played - a.played);
};

const dispararDownload = async (elementId: string, filename: string, teamName: string) => {
  const element = document.getElementById(elementId);
  if (!element) return;
  try {
    const html2canvas = (await import('https://esm.sh/html2canvas@1.4.1')).default;
    const canvas = await html2canvas(element, {
      backgroundColor: '#020617',
      scale: 2,
      logging: false,
      useCORS: true,
      onclone: (clonedDoc) => {
        const el = clonedDoc.getElementById(elementId);
        if (el) {
          el.style.padding = '32px';
          el.style.height = 'auto';
          el.style.overflow = 'visible';
          const exportBlocks = el.querySelectorAll('.block-export');
          exportBlocks.forEach((b: any) => b.style.display = 'block');
        }
      }
    });
    const link = document.createElement('a');
    link.download = `${teamName.toLowerCase()}-futsal-${filename}-${new Date().getTime()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  } catch (error) {
    console.error("Erro ao exportar imagem:", error);
    alert("Erro ao gerar imagem.");
  }
};

// --- Componentes Compartilhados ---

const ModalConfirmacao = ({ isOpen, title, message, onConfirm, onCancel, type = 'danger' }: any) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-[600] bg-black/95 flex items-center justify-center p-6 backdrop-blur-md animate-in fade-in duration-200">
      <div className="glass w-full max-w-xs rounded-[40px] p-8 border border-white/10 text-center space-y-4 shadow-2xl">
        <div className={`w-16 h-16 mx-auto rounded-full flex items-center justify-center ${type === 'danger' ? 'bg-red-500/10 text-red-500' : 'bg-orange-500/10 text-orange-500'}`}>
          <AlertTriangle size={32} />
        </div>
        <h3 className="text-lg font-display text-white uppercase tracking-tighter">{title}</h3>
        <p className="text-gray-400 text-xs leading-relaxed">{message}</p>
        <div className="flex flex-col gap-2 pt-4">
          <button onClick={onConfirm} className={`w-full py-4 rounded-2xl font-display text-xs text-white ${type === 'danger' ? 'bg-red-600' : 'bg-orange-600 shadow-orange-500/20 shadow-lg'}`}>CONFIRMAR</button>
          <button onClick={onCancel} className="w-full py-4 rounded-2xl font-display text-[10px] text-gray-500 uppercase tracking-widest">Cancelar</button>
        </div>
      </div>
    </div>
  );
};

const ListaRanking = ({ ranking }: { ranking: any[] }) => {
  return (
    <div className="space-y-6 pb-32" id="ranking-list-content">
      {ranking.length === 0 ? (
        <div className="text-center py-20 text-gray-700 italic bg-white/5 rounded-[40px]">Sem dados para o ranking.</div>
      ) : (
        ranking.map((p, index) => (
          <div key={p.id} className="relative group animate-in slide-in-from-right duration-500" style={{ animationDelay: `${index * 80}ms` }}>
            <div className={`glass p-5 rounded-[32px] border-l-4 flex flex-col gap-5 transition-all hover:translate-x-1 ${index === 0 ? 'border-wolves-cyan shadow-[0_0_25px_rgba(6,182,212,0.15)] bg-gradient-to-r from-wolves-cyan/10 to-transparent' : 'border-white/10 hover:border-white/20'}`}>
              
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="relative">
                    <div className={`w-16 h-16 rounded-2xl overflow-hidden border-2 shadow-2xl transition-transform group-hover:scale-105 ${index === 0 ? 'border-yellow-500 scale-110 -rotate-2' : index === 1 ? 'border-gray-300' : index === 2 ? 'border-amber-600' : 'border-white/10'}`}>
                      {p.photo ? <img src={p.photo} className="w-full h-full object-cover" /> : <div className="w-full h-full bg-white/5 flex items-center justify-center font-display text-2xl text-white/20">{p.number}</div>}
                    </div>
                    <div className={`absolute -top-3 -left-3 w-8 h-8 rounded-xl flex items-center justify-center text-[10px] font-display shadow-2xl border-2 border-wolves-dark z-10 ${index === 0 ? 'bg-yellow-500 text-yellow-950 neon-glow' : index === 1 ? 'bg-gray-300 text-gray-800' : index === 2 ? 'bg-amber-600 text-amber-50' : 'bg-gray-800 text-gray-400'}`}>
                      {index + 1}
                    </div>
                  </div>
                  <div>
                    <h4 className="font-display text-base text-white tracking-tight mb-1.5 uppercase">{p.name}</h4>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-black text-wolves-cyan bg-wolves-cyan/10 px-2 py-0.5 rounded border border-wolves-cyan/20 uppercase tracking-tighter">#{p.number}</span>
                      <span className="text-[9px] font-bold text-gray-500 uppercase tracking-widest">{p.position}</span>
                    </div>
                  </div>
                </div>
                
                <div className="text-right">
                   <p className="text-3xl font-display text-white leading-none tracking-tighter">{p.goals}</p>
                   <p className="text-[9px] font-black text-wolves-cyan uppercase tracking-widest mt-1">Gols</p>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2 pt-4 border-t border-white/5">
                <div className="flex flex-col items-center">
                   <div className="flex items-center gap-1 mb-1 text-gray-600">
                     <Rocket size={10} />
                     <span className="text-[7px] font-black uppercase">Jogos</span>
                   </div>
                   <p className="text-sm font-display text-white">{p.played}</p>
                </div>
                <div className="flex flex-col items-center border-l border-white/5">
                   <div className="flex items-center gap-1 mb-1 text-gray-600">
                     <Target size={10} />
                     <span className="text-[7px] font-black uppercase">Assis.</span>
                   </div>
                   <p className="text-sm font-display text-white/70">{p.assists}</p>
                </div>
                <div className="flex flex-col items-center border-l border-white/5">
                   <div className="flex items-center gap-1 mb-1 text-gray-600">
                     <Activity size={10} />
                     <span className="text-[7px] font-black uppercase">Méd. G</span>
                   </div>
                   <p className="text-sm font-display text-wolves-cyan">{p.avgGoals}</p>
                </div>
                <div className="flex flex-col items-center border-l border-white/5">
                   <div className="flex items-center gap-1 mb-1 text-gray-600">
                     <Zap size={10} />
                     <span className="text-[7px] font-black uppercase">Méd. A</span>
                   </div>
                   <p className="text-sm font-display text-blue-400">{p.avgAssists}</p>
                </div>
              </div>
            </div>
          </div>
        ))
      )}
    </div>
  );
};

const BarraNavegacao = ({ onLogout }: any) => {
  const location = useLocation();
  const itensNav = [
    { path: '/', icon: LayoutDashboard, label: 'Painel' },
    { path: '/jogadores', icon: Users, label: 'Elenco' },
    { path: '/ranking', icon: Trophy, label: 'Ranking' },
    { path: '/historico', icon: History, label: 'Histórico' },
    { path: '/ligas', icon: List, label: 'Ligas' },
  ];
  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-[#020617]/95 backdrop-blur-xl border-t border-white/10 px-6 py-4 flex justify-between items-center z-50 max-w-lg mx-auto shadow-[0_-10px_40px_rgba(0,0,0,0.5)]">
      {itensNav.map(item => (
        <Link key={item.path} to={item.path} className={`flex flex-col items-center gap-1.5 transition-all relative ${location.pathname === item.path ? 'text-wolves-cyan scale-110' : 'text-gray-600 hover:text-gray-400'}`}>
          <item.icon size={22} strokeWidth={location.pathname === item.path ? 2.5 : 2} />
          <span className="text-[8px] font-black uppercase tracking-widest">{item.label}</span>
          {location.pathname === item.path && <div className="absolute -top-6 left-1/2 -translate-x-1/2 w-1.5 h-1.5 bg-wolves-cyan rounded-full shadow-[0_0_10px_#06b6d4]"></div>}
        </Link>
      ))}
      <button onClick={onLogout} className="flex flex-col items-center gap-1.5 text-red-500/50 hover:text-red-500 transition-all">
        <LogOut size={22} />
        <span className="text-[8px] font-black uppercase tracking-widest">Sair</span>
      </button>
    </nav>
  );
};

const TelaAutenticacao = ({ onLogin, config }: any) => {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    const users = JSON.parse(localStorage.getItem('wolves_users') || '[]');
    if (users.length === 0) {
      const defaultUser = { email: 'admin@wolves.com', password: 'wolves123', createdAt: Date.now() };
      localStorage.setItem('wolves_users', JSON.stringify([defaultUser]));
    }
  }, []);
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanEmail = email.trim().toLowerCase();
    const cleanPassword = password.trim();
    if (!cleanEmail || !cleanPassword) { setError('Preencha todos os campos.'); return; }
    const users = JSON.parse(localStorage.getItem('wolves_users') || '[]');
    if (isLogin) {
      const user = users.find((u: any) => u.email.toLowerCase() === cleanEmail && u.password === cleanPassword);
      if (user) onLogin(user); else setError('E-mail ou senha incorretos.');
    } else {
      if (users.find((u: any) => u.email.toLowerCase() === cleanEmail)) { setError('Este e-mail já está cadastrado.'); return; }
      const newUser = { email: cleanEmail, password: cleanPassword, createdAt: Date.now() };
      users.push(newUser);
      localStorage.setItem('wolves_users', JSON.stringify(users));
      onLogin(newUser);
    }
  };
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-wolves-dark animate-in fade-in duration-700">
      <div className="w-24 h-24 bg-wolves-blue rounded-3xl flex items-center justify-center border-2 border-wolves-cyan mb-8 neon-glow shadow-2xl scale-110">
        <span className="font-display text-4xl text-white">{config.teamName.substring(0, 2).toUpperCase()}</span>
      </div>
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center space-y-2">
          <h1 className="font-display text-2xl tracking-tighter text-white">{config.teamName} <span className="text-wolves-cyan">FUTSAL</span></h1>
          <p className="text-gray-500 text-[10px] font-black uppercase tracking-widest bg-white/5 inline-block px-3 py-1 rounded-full border border-white/5">{isLogin ? 'Painel Administrativo' : 'Novo Administrador'}</p>
        </div>
        <form onSubmit={handleSubmit} className="glass p-8 rounded-[40px] border border-white/10 space-y-5 shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-wolves-cyan to-transparent opacity-50"></div>
          <div className="space-y-4">
            <div className="relative group"><Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-600" size={18} /><input type="email" required placeholder="Seu e-mail" className="w-full bg-black/40 border border-white/5 rounded-2xl pl-12 pr-4 py-4 text-white focus:border-wolves-cyan outline-none text-sm" value={email} onChange={e => setEmail(e.target.value)} /></div>
            <div className="relative group"><Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-600" size={18} /><input type="password" required placeholder="Sua senha" className="w-full bg-black/40 border border-white/5 rounded-2xl pl-12 pr-4 py-4 text-white focus:border-wolves-cyan outline-none text-sm" value={password} onChange={e => setPassword(e.target.value)} /></div>
          </div>
          {error && <div className="flex items-center gap-2 text-red-400 text-[10px] font-bold uppercase bg-red-400/10 p-4 rounded-2xl border border-red-400/20"><AlertTriangle size={16} className="shrink-0" /><span>{error}</span></div>}
          <button type="submit" className="w-full bg-wolves-cyan text-wolves-dark font-display py-5 rounded-2xl shadow-xl uppercase mt-2">{isLogin ? 'Entrar' : 'Cadastrar'}</button>
        </form>
        <button onClick={() => setIsLogin(!isLogin)} className="text-gray-500 text-[10px] font-black uppercase tracking-[0.2em] hover:text-wolves-cyan block mx-auto py-2">{isLogin ? 'Criar Nova Conta' : 'Voltar para Login'}</button>
      </div>
    </div>
  );
};

// --- Telas ---

const ListaJogadores = ({ jogadores, jogadoresMestre, onAdd, onDelete, onUpdate }: any) => {
  const [showForm, setShowForm] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [isEditing, setIsEditing] = useState<string | null>(null);
  const [formData, setFormData] = useState({ name: '', number: '', position: 'Ala' as const, photo: '' });
  const photoInputRef = useRef<HTMLInputElement>(null);

  const disponiveisParaImportar = useMemo(() => {
    const idsAtuais = (jogadores || []).map((p: Player) => p.id);
    return (jogadoresMestre || []).filter((p: Player) => !idsAtuais.includes(p.id));
  }, [jogadores, jogadoresMestre]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.number) return;
    if (isEditing) {
      onUpdate(isEditing, { ...formData, number: parseInt(formData.number as any) });
      setIsEditing(null);
    } else {
      onAdd({ ...formData, number: parseInt(formData.number as any) });
    }
    setFormData({ name: '', number: '', position: 'Ala', photo: '' });
    setShowForm(false);
  };

  const handleEdit = (p: Player) => {
    setFormData({ name: p.name, number: p.number.toString(), position: p.position, photo: p.photo || '' });
    setIsEditing(p.id);
    setShowForm(true);
  };

  return (
    <div className="space-y-6 animate-in slide-in-from-right duration-300">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-display text-white uppercase tracking-tighter">Elenco Atual</h2>
        <div className="flex gap-2">
          <button onClick={() => setShowImport(true)} className="p-3 bg-wolves-blue text-wolves-cyan rounded-2xl shadow-xl active:scale-95 transition-all flex items-center gap-2 border border-wolves-cyan/20">
             <UserPlus size={20} /> <span className="text-[10px] font-black uppercase tracking-widest hidden sm:inline">Importar</span>
          </button>
          <button onClick={() => { setShowForm(!showForm); setIsEditing(null); if(!showForm) setFormData({name: '', number: '', position: 'Ala', photo: ''}); }} className="p-3 bg-wolves-cyan text-wolves-dark rounded-2xl shadow-xl active:scale-95 transition-all">
            {showForm ? <X size={24} /> : <PlusCircle size={24} />}
          </button>
        </div>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="glass p-8 rounded-[40px] border border-white/10 space-y-5 animate-in slide-in-from-top duration-300">
          <div className="flex justify-center mb-4">
            <div onClick={() => photoInputRef.current?.click()} className="w-24 h-24 rounded-3xl bg-black/40 border-2 border-dashed border-white/10 flex items-center justify-center cursor-pointer overflow-hidden relative group">
              {formData.photo ? <img src={formData.photo} className="w-full h-full object-cover" /> : <Camera size={32} className="text-gray-700" />}
              <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"><Upload size={20}/></div>
              <input type="file" ref={photoInputRef} className="hidden" accept="image/*" onChange={async (e) => {
                const file = e.target.files?.[0];
                if(file) {
                  const reader = new FileReader();
                  reader.onloadend = async () => {
                    const compressed = await comprimirImagem(reader.result as string);
                    setFormData({...formData, photo: compressed});
                  };
                  reader.readAsDataURL(file);
                }
              }} />
            </div>
          </div>
          <div className="space-y-4">
            <input placeholder="Nome do Atleta" className="w-full bg-black/40 border border-white/10 rounded-2xl px-5 py-4 text-white focus:border-wolves-cyan outline-none font-bold" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} required />
            <div className="flex gap-4">
              <input placeholder="Nº" type="number" className="w-1/3 bg-black/40 border border-white/10 rounded-2xl px-5 py-4 text-white focus:border-wolves-cyan outline-none font-bold" value={formData.number} onChange={e => setFormData({...formData, number: e.target.value})} required />
              <div className="flex-1 relative">
                <select className="w-full bg-black/40 border border-white/10 rounded-2xl px-5 py-4 text-white focus:border-wolves-cyan outline-none font-bold appearance-none cursor-pointer" value={formData.position} onChange={e => setFormData({...formData, position: e.target.value as any})}>
                  <option value="Goleiro" className="bg-[#020617] text-white">Goleiro</option>
                  <option value="Fixo" className="bg-[#020617] text-white">Fixo</option>
                  <option value="Ala" className="bg-[#020617] text-white">Ala</option>
                  <option value="Pivô" className="bg-[#020617] text-white">Pivô</option>
                </select>
                <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" size={18} />
              </div>
            </div>
          </div>
          <button type="submit" className="w-full bg-wolves-cyan text-wolves-dark font-display py-5 rounded-2xl shadow-xl uppercase tracking-widest text-sm">{isEditing ? 'ATUALIZAR' : 'CADASTRAR'}</button>
        </form>
      )}

      {showImport && (
        <div className="fixed inset-0 z-[500] bg-black/95 backdrop-blur-xl flex flex-col p-6 animate-in fade-in">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-xl font-display text-white uppercase tracking-tighter">Importar Atletas</h3>
            <button onClick={() => setShowImport(false)} className="p-2 text-gray-500 hover:text-white"><X /></button>
          </div>
          <div className="flex-1 overflow-y-auto space-y-3 custom-scrollbar px-1">
            {disponiveisParaImportar.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-gray-600 space-y-4">
                 <Users size={48} className="opacity-20" />
                 <p className="text-center font-bold uppercase tracking-widest text-xs">Nenhum atleta histórico <br/>disponível para importação.</p>
              </div>
            ) : (
              disponiveisParaImportar.map((p: Player) => (
                <div key={p.id} className="glass p-4 rounded-3xl flex items-center justify-between border border-white/5 hover:border-wolves-cyan/30 transition-all">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-wolves-blue/20 flex items-center justify-center border border-white/10 overflow-hidden">
                       {p.photo ? <img src={p.photo} className="w-full h-full object-cover" /> : <span className="font-display text-wolves-cyan">{p.number}</span>}
                    </div>
                    <div>
                      <p className="font-bold text-white text-sm uppercase tracking-tight">{p.name}</p>
                      <p className="text-[9px] text-gray-500 uppercase font-black">{p.position}</p>
                    </div>
                  </div>
                  <button onClick={() => { onAdd(p, true); }} className="p-3 bg-wolves-cyan/10 text-wolves-cyan rounded-xl hover:bg-wolves-cyan hover:text-wolves-dark transition-all">
                    <PlusCircle size={20} />
                  </button>
                </div>
              ))
            )}
          </div>
          <button onClick={() => setShowImport(false)} className="w-full bg-wolves-blue text-white py-5 rounded-2xl mt-6 font-display uppercase tracking-widest shadow-2xl">Concluir</button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 pb-32">
        {jogadores.length === 0 ? (
          <div className="col-span-2 text-center py-20 text-gray-700 italic glass rounded-[40px]">Nenhum jogador ativo na temporada.</div>
        ) : (
          jogadores.map((p: any) => (
            <div key={p.id} className="glass p-4 rounded-[32px] border border-white/5 flex flex-col items-center gap-3 relative group transition-all hover:border-white/20">
              <div className="absolute top-2 right-2 flex gap-1">
                <button onClick={() => handleEdit(p)} className="p-2 text-blue-400 opacity-0 group-hover:opacity-100 transition-opacity"><Edit2 size={14}/></button>
                <button onClick={() => onDelete(p.id)} className="p-2 text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"><Trash2 size={14}/></button>
              </div>
              <div className="w-20 h-20 rounded-2xl overflow-hidden border border-white/10 shadow-lg">
                {p.photo ? <img src={p.photo} className="w-full h-full object-cover" /> : <div className="w-full h-full bg-wolves-blue/20 flex items-center justify-center text-wolves-cyan font-display text-2xl">{p.number}</div>}
              </div>
              <div className="text-center">
                <p className="text-xs font-bold text-white uppercase tracking-tight truncate w-full px-2">{p.name}</p>
                <div className="flex items-center justify-center gap-2 mt-1">
                  <span className="text-[8px] font-black bg-wolves-cyan/10 text-wolves-cyan px-2 py-0.5 rounded border border-wolves-cyan/20">#{p.number}</span>
                  <span className="text-[8px] font-bold text-gray-500 uppercase">{p.position}</span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

const ListaLigas = ({ ligas, onAdd, onDelete }: any) => {
  const [name, setName] = useState('');
  return (
    <div className="space-y-6 animate-in slide-in-from-right duration-300">
      <h2 className="text-2xl font-display text-white uppercase tracking-tighter">Competições</h2>
      <div className="glass p-6 rounded-[32px] border border-white/10 space-y-4">
        <div className="flex gap-2">
          <input placeholder="Nome da Liga" className="flex-1 bg-black/40 border border-white/10 rounded-2xl px-5 py-4 text-white focus:border-wolves-cyan outline-none font-bold" value={name} onChange={e => setName(e.target.value)} />
          <button onClick={() => { if(name) { onAdd(name); setName(''); } }} className="px-6 bg-wolves-cyan text-wolves-dark rounded-2xl active:scale-95 transition-all"><PlusCircle /></button>
        </div>
      </div>
      <div className="space-y-3 pb-32">
        {(ligas || []).map((l: any) => (
          <div key={l.id} className="glass p-5 rounded-3xl flex items-center justify-between border border-white/5 transition-all hover:border-white/10">
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 bg-wolves-blue/40 rounded-xl flex items-center justify-center text-wolves-cyan border border-wolves-cyan/20"><Trophy size={20}/></div>
              <span className="font-bold text-white uppercase text-sm tracking-tight">{l.name}</span>
            </div>
            <button onClick={() => onDelete(l.id)} className="p-2 text-gray-700 hover:text-red-500"><Trash2 size={18}/></button>
          </div>
        ))}
      </div>
    </div>
  );
};

const CardPartida = ({ partida, logoTime, nomeTime, onClick, onDelete }: any) => {
  const res = obterResultadoPartida(partida);
  return (
    <div onClick={onClick} className={`glass rounded-[32px] p-6 border border-white/5 relative group cursor-pointer shadow-lg transition-all overflow-hidden hover:border-white/20 match-card-selector ${res === 'V' ? 'animate-victory-glow border-green-500/20' : ''}`}>
      {onDelete && <div className="absolute top-0 right-0 p-2"><button onClick={(e) => { e.stopPropagation(); onDelete(partida.id); }} className="p-2 text-gray-800 hover:text-red-500"><Trash2 size={16} /></button></div>}
      <div className="flex justify-between items-center mb-6"><span className="text-[9px] font-display text-gray-500 bg-white/5 px-2 py-1 rounded-lg">{new Date(partida.date).toLocaleDateString('pt-BR')}</span><span className={`text-[8px] font-black px-3 py-1 rounded-full border ${res === 'V' ? 'bg-green-500/10 text-green-400 border-green-500/20' : res === 'E' ? 'bg-gray-500/10 text-gray-400 border-gray-400/20' : 'bg-red-500/10 text-red-400 border-red-500/20'}`}>{res === 'V' ? 'VITÓRIA' : res === 'E' ? 'EMPATE' : 'DERROTA'}</span></div>
      <div className="flex justify-around items-center">
        <div className="flex flex-col items-center gap-2 w-1/3 text-center"><div className="w-12 h-12 bg-wolves-blue/40 rounded-2xl flex items-center justify-center font-display border border-wolves-cyan/20 overflow-hidden">{logoTime ? <img src={logoTime} className="w-full h-full object-cover" /> : nomeTime.substring(0,2)}</div><span className="text-[8px] font-black uppercase text-gray-500 truncate w-full tracking-widest">{nomeTime}</span></div>
        <div className="w-1/3 text-center flex flex-col items-center"><div className="text-4xl font-display text-white tracking-tighter leading-none">{partida.scoreWolves} : {partida.scoreOpponent}</div>{partida.penaltiesWolves !== undefined && <div className="text-[8px] text-wolves-cyan mt-3 tracking-widest font-bold">({partida.penaltiesWolves}) PK ({partida.penaltiesOpponent})</div>}</div>
        <div className="flex flex-col items-center gap-2 w-1/3 text-center"><div className="w-12 h-12 bg-gray-900 rounded-2xl flex items-center justify-center font-display border border-white/5 overflow-hidden">{partida.opponentLogo ? <img src={partida.opponentLogo} className="w-full h-full object-cover" /> : partida.opponent.charAt(0).toUpperCase()}</div><span className="text-[8px] font-black uppercase text-gray-500 truncate w-full tracking-widest">{partida.opponent}</span></div>
      </div>
    </div>
  );
};

const TelaPartida = ({ jogadores, ligas, logoTime, nomeTime, partidaAtiva, atualizarPartidaAtiva, finalizarPartida }: any) => {
  const [modalGol, setModalGol] = useState<any>({ open: false, type: 'wolves' });
  const [confirmandoFim, setConfirmandoFim] = useState(false);
  const [modalProrrogacao, setModalProrrogacao] = useState(false);
  const [modalPenaltis, setModalPenaltis] = useState(false);
  const [marcadorSelecionado, setMarcadorSelecionado] = useState('');
  const [assistenteSelecionado, setAssistenteSelecionado] = useState('');
  const [golParaExcluir, setGolParaExcluir] = useState<string | null>(null);
  const [minutosProrrogacao, setMinutosProrrogacao] = useState(10);
  const oppLogoRef = useRef<HTMLInputElement>(null);
  const isMeioTempo = partidaAtiva.seconds === 0;

  const formatarTempo = (s: number) => { 
    const min = Math.floor(s / 60); 
    const sec = s % 60; 
    return `${min.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`; 
  };

  const obterNomeTempo = (h: number) => h === 1 ? '1ºT' : h === 2 ? '2ºT' : 'PRO';

  const salvarGol = () => { 
    const golsExistentes = partidaAtiva.matchGoals || []; 
    if (modalGol.editingGoalId) { 
      atualizarPartidaAtiva({ matchGoals: golsExistentes.map((g: any) => g.id === modalGol.editingGoalId ? { ...g, playerId: marcadorSelecionado, assistId: assistenteSelecionado || undefined } : g) }); 
    } else { 
      if (modalGol.type === 'opp') { 
        atualizarPartidaAtiva({ 
          matchGoals: [...golsExistentes, { id: Date.now().toString(), isOpponent: true, time: formatarTempo(partidaAtiva.seconds), half: partidaAtiva.currentHalf }], 
          scoreOpp: partidaAtiva.scoreOpp + 1 
        }); 
      } else if (marcadorSelecionado) { 
        atualizarPartidaAtiva({ 
          matchGoals: [...golsExistentes, { id: Date.now().toString(), isOpponent: false, playerId: marcadorSelecionado, assistId: assistenteSelecionado || undefined, time: formatarTempo(partidaAtiva.seconds), half: partidaAtiva.currentHalf }], 
          scoreWolves: partidaAtiva.scoreWolves + 1 
        }); 
      } 
    } 
    setModalGol({ open: false, type: 'wolves' }); 
    setMarcadorSelecionado(''); 
    setAssistenteSelecionado(''); 
  };

  const handleFinish = () => {
    const match: Match = { 
      id: Date.now().toString(), 
      date: Date.now(), 
      opponent: partidaAtiva.opponentName || 'Oponente', 
      opponentLogo: partidaAtiva.opponentLogo || undefined, 
      scoreWolves: partidaAtiva.scoreWolves, 
      scoreOpponent: partidaAtiva.scoreOpp, 
      penaltiesWolves: partidaAtiva.isPenalties ? partidaAtiva.penaltiesWolves : undefined, 
      penaltiesOpponent: partidaAtiva.isPenalties ? partidaAtiva.penaltiesOpponent : undefined, 
      duration: partidaAtiva.configMinutes, 
      goals: partidaAtiva.matchGoals, 
      completed: true, 
      gameType: partidaAtiva.gameType, 
      leagueName: (ligas || []).find((l:any) => l.id === partidaAtiva.leagueId)?.name, 
      participatingPlayers: partidaAtiva.participatingPlayers 
    }; 
    finalizarPartida(match);
  };

  if (!partidaAtiva.matchStarted) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] space-y-8 animate-in zoom-in-95 duration-300 px-4">
        <h2 className="text-2xl font-display text-white uppercase tracking-tighter">Preparar Jogo</h2>
        <div className="glass p-8 rounded-[40px] w-full max-w-sm space-y-6 text-center border-2 border-wolves-cyan/20 shadow-2xl">
          <div onClick={() => oppLogoRef.current?.click()} className="w-24 h-24 rounded-3xl bg-black/40 border-2 border-dashed border-white/10 flex items-center justify-center cursor-pointer overflow-hidden relative mx-auto group transition-all hover:border-wolves-cyan/50">
            {partidaAtiva.opponentLogo ? <img src={partidaAtiva.opponentLogo} className="w-full h-full object-cover" /> : <Camera size={32} className="text-gray-700" />}
            <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"><Upload size={20}/></div>
            <input type="file" ref={oppLogoRef} className="hidden" accept="image/*" onChange={async (e) => { const file = e.target.files?.[0]; if(file) { const reader = new FileReader(); reader.onloadend = async () => { const compressed = await comprimirImagem(reader.result as string); atualizarPartidaAtiva({ opponentLogo: compressed }); }; reader.readAsDataURL(file); } }} />
          </div>
          <input placeholder="Nome do Oponente" className="w-full bg-black/40 border border-white/10 rounded-2xl px-5 py-4 text-white focus:border-wolves-cyan outline-none font-bold text-center" value={partidaAtiva.opponentName} onChange={e => atualizarPartidaAtiva({ opponentName: e.target.value })} />
          
          <div className="space-y-4 pt-2">
            <div className="space-y-2">
              <label className="text-[10px] text-gray-500 uppercase font-black tracking-widest">Tipo de Jogo</label>
              <div className="flex gap-2 p-1 glass rounded-2xl border border-white/5">
                <button onClick={() => atualizarPartidaAtiva({ gameType: 'Amistoso' })} className={`flex-1 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${partidaAtiva.gameType === 'Amistoso' ? 'bg-wolves-cyan text-wolves-dark shadow-xl' : 'text-gray-500'}`}>Amistoso</button>
                <button onClick={() => atualizarPartidaAtiva({ gameType: 'Liga' })} className={`flex-1 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${partidaAtiva.gameType === 'Liga' ? 'bg-wolves-cyan text-wolves-dark shadow-xl' : 'text-gray-500'}`}>Liga</button>
              </div>
            </div>

            {partidaAtiva.gameType === 'Liga' && (
              <div className="space-y-2 animate-in slide-in-from-top-2">
                <label className="text-[10px] text-gray-500 uppercase font-black tracking-widest">Selecionar Competição</label>
                <div className="relative">
                  <select value={partidaAtiva.leagueId} onChange={e => atualizarPartidaAtiva({ leagueId: e.target.value })} className="w-full bg-black/40 border border-white/10 rounded-2xl py-4 px-5 text-white font-bold text-sm appearance-none outline-none focus:border-wolves-cyan transition-all">
                    <option value="">Selecione a Liga...</option>
                    {ligas.map((l: League) => (
                      <option key={l.id} value={l.id}>{l.name}</option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" size={18} />
                </div>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <label className="text-[10px] text-gray-500 uppercase font-black tracking-widest">Tempo Total (Minutos)</label>
            <div className="flex items-center justify-center gap-4">
              <button onClick={() => atualizarPartidaAtiva({ configMinutes: Math.max(5, partidaAtiva.configMinutes - 5) })} className="w-12 h-12 glass rounded-2xl text-wolves-cyan active:scale-90 transition-transform flex items-center justify-center"><Minus size={20}/></button>
              <input type="number" className="w-20 bg-transparent text-4xl font-display text-center text-white outline-none" value={partidaAtiva.configMinutes} onChange={e => atualizarPartidaAtiva({ configMinutes: parseInt(e.target.value) || 20 })} />
              <button onClick={() => atualizarPartidaAtiva({ configMinutes: partidaAtiva.configMinutes + 5 })} className="w-12 h-12 glass rounded-2xl text-wolves-cyan active:scale-90 transition-transform flex items-center justify-center"><Plus size={20}/></button>
            </div>
          </div>
          <button disabled={!partidaAtiva.opponentName || (partidaAtiva.gameType === 'Liga' && !partidaAtiva.leagueId)} onClick={() => atualizarPartidaAtiva({ matchStarted: true })} className="w-full bg-wolves-cyan text-wolves-dark font-display py-6 rounded-3xl text-xl uppercase shadow-2xl disabled:opacity-30 active:scale-95 transition-all">PROSSEGUIR</button>
        </div>
      </div>
    );
  }

  if (partidaAtiva.matchStarted && !partidaAtiva.squadSelected) {
    return (
      <div className="space-y-6 animate-in slide-in-from-right duration-300">
        <div className="flex items-center gap-4"><button onClick={() => atualizarPartidaAtiva({ matchStarted: false })} className="p-2 text-gray-500"><ChevronLeft/></button><h2 className="text-2xl font-display text-white uppercase tracking-tighter">Convocação</h2></div>
        <div className="grid grid-cols-2 gap-3 pb-32">
          {jogadores.map((p: any) => { 
            const isSelected = partidaAtiva.participatingPlayers.includes(p.id); 
            return ( 
              <button key={p.id} onClick={() => atualizarPartidaAtiva({ participatingPlayers: isSelected ? partidaAtiva.participatingPlayers.filter((id: any) => id !== p.id) : [...partidaAtiva.participatingPlayers, p.id] })} className={`glass p-4 rounded-3xl border-2 transition-all flex flex-col items-center gap-2 ${isSelected ? 'border-wolves-cyan bg-wolves-cyan/10' : 'border-white/5 opacity-40'}`}> 
                <div className={`w-14 h-14 rounded-2xl overflow-hidden border ${isSelected ? 'border-wolves-cyan' : 'border-white/10 grayscale'}`}>{p.photo ? <img src={p.photo} className="w-full h-full object-cover" /> : <div className="w-full h-full bg-wolves-blue/20 flex items-center justify-center text-white">{p.number}</div>}</div> 
                <p className="text-[10px] font-black uppercase text-white truncate w-full text-center tracking-tight">{p.name.split(' ')[0]}</p><span className="text-[8px] font-display text-wolves-cyan">#{p.number}</span> 
              </button> 
            ) 
          })}
        </div>
        <div className="fixed bottom-24 left-0 right-0 px-6 max-w-lg mx-auto">
          <button disabled={partidaAtiva.participatingPlayers.length === 0} onClick={() => atualizarPartidaAtiva({ squadSelected: true, paused: false, seconds: (partidaAtiva.configMinutes / 2) * 60, currentHalf: 1 })} className="w-full bg-wolves-cyan text-wolves-dark font-display py-6 rounded-3xl text-xl shadow-2xl disabled:opacity-30 uppercase active:scale-95 transition-all">INICIAR CRONÔMETRO</button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-32 animate-in fade-in duration-500">
      <div className="glass rounded-[40px] p-8 border-b-8 border-wolves-cyan/50 shadow-2xl relative overflow-hidden">
        <div className="flex justify-between items-center mb-6">
          <div className="flex flex-col items-center gap-3 w-1/3 text-center">
            <div className="w-16 h-16 bg-wolves-blue rounded-3xl flex items-center justify-center border border-wolves-cyan/30 overflow-hidden shadow-inner">{logoTime ? <img src={logoTime} className="w-full h-full object-cover" /> : nomeTime.substring(0,2)}</div>
            <span className="text-[9px] font-black uppercase text-gray-500">{nomeTime}</span>
          </div>
          <div className="text-center w-1/3 flex flex-col items-center">
            <div className="text-6xl font-display text-white tracking-tighter">{partidaAtiva.scoreWolves}:{partidaAtiva.scoreOpp}</div>
            {partidaAtiva.isPenalties && <div className="text-[8px] font-bold text-wolves-cyan mt-2 uppercase tracking-widest bg-wolves-cyan/5 px-2 py-1 rounded-lg border border-wolves-cyan/20">Pênaltis: ({partidaAtiva.penaltiesWolves}-{partidaAtiva.penaltiesOpponent})</div>}
            <div className={`mt-3 px-3 py-1.5 rounded-full font-display text-[8px] ${partidaAtiva.paused ? 'bg-orange-500/20 text-orange-400' : 'bg-wolves-cyan/10 text-wolves-cyan'}`}>{partidaAtiva.currentHalf === 3 ? 'PRO' : `${partidaAtiva.currentHalf}º TEMPO`} • {formatarTempo(partidaAtiva.seconds)}</div>
          </div>
          <div className="flex flex-col items-center gap-3 w-1/3 text-center">
            <div className="w-16 h-16 bg-gray-800 rounded-3xl flex items-center justify-center border border-white/5 overflow-hidden shadow-inner">{partidaAtiva.opponentLogo ? <img src={partidaAtiva.opponentLogo} className="w-full h-full object-cover" /> : partidaAtiva.opponentName.charAt(0).toUpperCase()}</div>
            <span className="text-[9px] font-black uppercase text-gray-400 truncate w-full">{partidaAtiva.opponentName}</span>
          </div>
        </div>
        <div className="flex flex-col gap-3">
          <div className="flex gap-2">
            <button onClick={() => atualizarPartidaAtiva({ paused: !partidaAtiva.paused })} className={`flex-1 py-4 rounded-2xl font-display text-[10px] uppercase transition-all ${partidaAtiva.paused ? 'bg-wolves-cyan text-wolves-dark' : 'glass text-white'}`}>{partidaAtiva.paused ? 'RESUMIR' : 'PAUSAR'}</button>
            <button onClick={() => setConfirmandoFim(true)} className="px-4 py-4 glass border border-red-500/30 text-red-500 rounded-2xl font-display text-[10px] uppercase active:bg-red-500/10 transition-all">FINALIZAR</button>
          </div>
          <div className="flex gap-2">
            {isMeioTempo && partidaAtiva.currentHalf === 1 && (<button onClick={() => atualizarPartidaAtiva({ currentHalf: 2, seconds: (partidaAtiva.configMinutes/2)*60, paused: false })} className="flex-1 py-5 bg-wolves-cyan text-wolves-dark rounded-2xl font-display text-sm animate-pulse uppercase">Iniciar 2º Tempo</button>)}
            {isMeioTempo && partidaAtiva.currentHalf >= 2 && (<><button onClick={() => setModalProrrogacao(true)} className="flex-1 py-4 bg-orange-500 text-white rounded-2xl font-display text-[10px] uppercase active:scale-95 transition-all">PRO</button><button onClick={() => setModalPenaltis(true)} className="flex-1 py-4 bg-blue-600 text-white rounded-2xl font-display text-[10px] uppercase active:scale-95 transition-all">Pênaltis</button></>)}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <button onClick={() => setModalGol({ open: true, type: 'wolves' })} className="bg-wolves-blue text-wolves-cyan font-display py-8 rounded-[32px] flex flex-col items-center gap-3 shadow-2xl active:scale-95 transition-all border border-wolves-cyan/20"><PlusCircle size={32} />GOL {nomeTime}</button>
        <button onClick={() => setModalGol({ open: true, type: 'opp' })} className="glass text-gray-500 font-display py-8 rounded-[32px] flex flex-col items-center gap-3 shadow-2xl active:scale-95 transition-all"><PlusCircle size={32} />GOL OPONENTE</button>
      </div>

      <div className="space-y-4">
        <h4 className="text-[10px] font-black text-gray-500 uppercase tracking-widest px-2">Data Feed • Linha do Tempo</h4>
        <div className="space-y-3">
          {[...partidaAtiva.matchGoals].reverse().map((g: any) => { 
            const player = jogadores.find((p: any) => p.id === g.playerId); 
            const assistant = jogadores.find((p: any) => p.id === g.assistId); 
            const photoUrl = g.isOpponent ? partidaAtiva.opponentLogo : (player?.photo || logoTime); 
            return ( 
              <div key={g.id} className={`glass p-4 rounded-3xl border-l-4 flex items-center justify-between ${g.isOpponent ? 'border-red-500' : 'border-wolves-cyan'} animate-in slide-in-from-left shadow-lg`}> 
                <div className="flex items-center gap-4"> 
                  <div className="w-12 h-12 rounded-xl bg-black/40 overflow-hidden border border-white/5 flex items-center justify-center shadow-inner">{photoUrl ? <img src={photoUrl} className="w-full h-full object-cover" /> : <User size={20} className="text-gray-800 opacity-20" />}</div> 
                  <div><p className="text-xs font-bold text-white uppercase tracking-tighter mb-1">{g.isOpponent ? partidaAtiva.opponentName : player?.name}</p>{assistant && <p className="text-[8px] text-wolves-cyan/70 font-black uppercase tracking-widest">Assist: {assistant.name}</p>}<p className="text-[8px] font-black text-gray-600 uppercase tracking-tighter mt-1">{obterNomeTempo(g.half)} • {g.time.split(':')[0]} Min</p></div> 
                </div> 
                <div className="flex gap-1"> 
                  {!g.isOpponent && <button onClick={() => { setMarcadorSelecionado(g.playerId); setAssistenteSelecionado(g.assistId || ''); setModalGol({ open: true, type: 'wolves', editingGoalId: g.id }); }} className="p-2 text-blue-400 hover:bg-blue-400/10 rounded-xl transition-all"><Edit2 size={16}/></button>} 
                  <button onClick={() => setGolParaExcluir(g.id)} className="p-2.5 text-gray-700 hover:text-red-500 transition-all"><Trash2 size={16} /></button> 
                </div> 
              </div> 
            ); 
          })}
        </div>
      </div>

      <ModalConfirmacao isOpen={!!golParaExcluir} title="Excluir Lance?" message="O gol será removido e o placar voltará ao estado anterior." onConfirm={() => { if (golParaExcluir) { const gol = partidaAtiva.matchGoals.find((x: any) => x.id === golParaExcluir); if(gol) { atualizarPartidaAtiva({ matchGoals: partidaAtiva.matchGoals.filter((x: any) => x.id !== golParaExcluir), scoreWolves: !gol.isOpponent ? partidaAtiva.scoreWolves-1 : partidaAtiva.scoreWolves, scoreOpp: gol.isOpponent ? partidaAtiva.scoreOpp-1 : partidaAtiva.scoreOpp }); } } setGolParaExcluir(null); }} onCancel={() => setGolParaExcluir(null)} />
      
      {modalGol.open && (
        <div className="fixed inset-0 z-[500] bg-black/95 backdrop-blur-xl flex items-center justify-center p-6">
          <div className="glass w-full max-md:max-w-md rounded-[40px] p-8 border border-white/10 space-y-6 animate-in slide-in-from-bottom duration-300 shadow-2xl max-h-[90vh] flex flex-col overflow-hidden relative">
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-wolves-cyan to-transparent opacity-30"></div>
            <div className="flex justify-between items-center shrink-0">
              <h3 className="font-display text-white text-xl uppercase tracking-tighter">
                {modalGol.editingGoalId ? 'EDITAR GOL' : `GOL ${modalGol.type === 'wolves' ? nomeTime : 'OPONENTE'}`}
              </h3>
              <button onClick={() => setModalGol({ open: false })} className="p-2 text-gray-500 hover:text-white"><X /></button>
            </div>
            
            {modalGol.type === 'wolves' ? (
              <div className="flex-1 overflow-y-auto custom-scrollbar space-y-6 py-2 px-1">
                <div className="space-y-4">
                  <label className="text-[10px] text-gray-500 uppercase font-black tracking-[0.2em] ml-1">Quem Marcou?</label>
                  <div className="grid grid-cols-3 gap-3">
                    {partidaAtiva.participatingPlayers.map((id: string) => {
                      const p = jogadores.find((pl: Player) => pl.id === id);
                      if (!p) return null;
                      const isSelected = marcadorSelecionado === p.id;
                      return (
                        <button key={p.id} onClick={() => setMarcadorSelecionado(isSelected ? '' : p.id)} className={`flex flex-col items-center gap-2 p-3 rounded-2xl transition-all border-2 ${isSelected ? 'bg-wolves-cyan border-wolves-cyan shadow-[0_0_15px_#06b6d444]' : 'bg-white/5 border-white/5 opacity-60 hover:opacity-100 hover:border-white/10'}`}>
                           <div className="w-12 h-12 rounded-xl overflow-hidden border border-white/10 shadow-lg">
                             {p.photo ? <img src={p.photo} className="w-full h-full object-cover" /> : <div className="w-full h-full bg-black/40 flex items-center justify-center font-display text-xs">{p.number}</div>}
                           </div>
                           <p className={`text-[8px] font-black uppercase truncate w-full text-center tracking-tight ${isSelected ? 'text-wolves-dark' : 'text-gray-400'}`}>{p.name.split(' ')[0]}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-4">
                  <label className="text-[10px] text-gray-500 uppercase font-black tracking-[0.2em] ml-1">Assistência de...</label>
                  <div className="grid grid-cols-4 gap-2">
                    {partidaAtiva.participatingPlayers.map((id: string) => {
                      const p = jogadores.find((pl: Player) => pl.id === id);
                      if (!p || p.id === marcadorSelecionado) return null;
                      const isSelected = assistenteSelecionado === p.id;
                      return (
                        <button key={p.id} onClick={() => setAssistenteSelecionado(isSelected ? '' : p.id)} className={`flex flex-col items-center gap-1.5 p-2 rounded-xl transition-all border ${isSelected ? 'bg-wolves-blue border-wolves-cyan shadow-[0_0_10px_#1e40af]' : 'bg-black/40 border-white/5 opacity-40 hover:opacity-100 hover:border-white/10'}`}>
                           <p className={`text-[10px] font-display leading-none mb-1 ${isSelected ? 'text-white' : 'text-gray-600'}`}>{p.number}</p>
                           <p className={`text-[7px] font-black uppercase truncate w-full text-center tracking-tighter ${isSelected ? 'text-wolves-cyan' : 'text-gray-500'}`}>{p.name.split(' ')[0]}</p>
                        </button>
                      );
                    })}
                    <button onClick={() => setAssistenteSelecionado('')} className={`flex flex-col items-center justify-center gap-1 p-2 rounded-xl border transition-all ${assistenteSelecionado === '' ? 'bg-white/10 border-white/20' : 'bg-black/40 border-white/5 opacity-40 hover:border-white/10'}`}>
                       <X size={14} className="text-gray-500" />
                       <p className="text-[6px] font-black uppercase text-gray-600 tracking-tighter">Ninguém</p>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-12 flex flex-col items-center space-y-4">
                <Target size={48} className="text-red-500/30" />
                <p className="text-gray-400 text-sm leading-relaxed tracking-tight">Confirmar registro de gol adversário <br/>para a equipe <span className="text-white font-bold uppercase">{partidaAtiva.opponentName}</span>?</p>
              </div>
            )}
            
            <button onClick={salvarGol} disabled={modalGol.type === 'wolves' && !marcadorSelecionado} className="w-full bg-wolves-cyan text-wolves-dark font-display py-5 rounded-2xl shadow-xl uppercase active:scale-95 transition-all disabled:opacity-30 tracking-widest text-sm shrink-0 border-b-4 border-cyan-800">
              {modalGol.editingGoalId ? 'ATUALIZAR DADOS' : 'REGISTRAR GOL'}
            </button>
          </div>
        </div>
      )}

      {modalPenaltis && (<div className="fixed inset-0 z-[500] bg-black/95 flex items-center justify-center p-6 backdrop-blur-xl animate-in zoom-in-95"><div className="glass w-full max-sm:max-w-[95%] max-w-sm rounded-[40px] p-8 border border-white/10 text-center space-y-6 shadow-2xl relative"><div className="absolute top-0 left-0 w-full h-1 bg-blue-600/30"></div><h3 className="text-xl font-display text-white uppercase tracking-tight">Pênaltis</h3><div className="grid grid-cols-2 gap-8 py-4"><div className="space-y-3"><p className="text-[8px] font-black text-gray-500 uppercase tracking-widest">Wolves</p><input type="number" className="w-full bg-white/5 border border-white/5 rounded-xl py-4 text-center text-3xl font-display focus:border-wolves-cyan outline-none transition-all" value={partidaAtiva.penaltiesWolves ?? 0} onChange={e => atualizarPartidaAtiva({ penaltiesWolves: parseInt(e.target.value) || 0 })} /></div><div className="space-y-3"><p className="text-[8px] font-black text-gray-500 uppercase tracking-widest truncate">{partidaAtiva.opponentName}</p><input type="number" className="w-full bg-white/5 border border-white/5 rounded-xl py-4 text-center text-3xl font-display focus:border-wolves-cyan outline-none transition-all" value={partidaAtiva.penaltiesOpponent ?? 0} onChange={e => atualizarPartidaAtiva({ penaltiesOpponent: parseInt(e.target.value) || 0 })} /></div></div><button onClick={() => { atualizarPartidaAtiva({ isPenalties: true }); setModalPenaltis(false); }} className="w-full bg-blue-600 text-white font-display py-5 rounded-2xl shadow-2xl uppercase text-sm tracking-widest border-b-4 border-blue-800 active:translate-y-1 active:border-b-0 transition-all">Salvar Decisão</button><button onClick={() => setModalPenaltis(false)} className="text-gray-500 text-[10px] font-black uppercase tracking-widest mt-2 block mx-auto py-2">Voltar</button></div></div>)}
      
      {modalProrrogacao && (<div className="fixed inset-0 z-[500] bg-black/95 flex items-center justify-center p-6 backdrop-blur-xl animate-in zoom-in-95"><div className="glass w-full max-sm:max-w-[95%] max-w-sm rounded-[40px] p-8 border border-white/10 text-center space-y-6 shadow-2xl relative"><div className="absolute top-0 left-0 w-full h-1 bg-orange-600/30"></div><h3 className="text-xl font-display text-white uppercase tracking-tighter">Prorrogação</h3><div className="flex items-center justify-center gap-4 py-6"><input type="number" className="w-24 bg-white/5 border border-white/10 rounded-2xl py-5 text-center text-4xl font-display focus:border-wolves-cyan outline-none transition-all" value={minutosProrrogacao} onChange={e => setMinutosProrrogacao(parseInt(e.target.value) || 0)} /><span className="font-black text-gray-500 uppercase tracking-widest text-[10px]">Minutos</span></div><button onClick={() => { atualizarPartidaAtiva({ currentHalf: 3, seconds: minutosProrrogacao * 60, paused: false, isOvertime: true }); setModalProrrogacao(false); }} className="w-full bg-orange-600 text-white font-display py-5 rounded-2xl uppercase tracking-widest shadow-xl border-b-4 border-orange-800 active:translate-y-1 active:border-b-0 transition-all">Iniciar Tempo Extra</button><button onClick={() => setModalProrrogacao(false)} className="text-gray-500 text-[10px] font-black uppercase tracking-widest mt-2 block mx-auto py-2">Cancelar</button></div></div>)}

      {confirmandoFim && (
        <div className="fixed inset-0 z-[600] bg-black/98 flex items-center justify-center p-6 backdrop-blur-xl animate-in fade-in">
          <div className="glass w-full max-sm:max-w-[90%] max-w-sm rounded-[40px] p-8 border border-white/10 text-center space-y-6 shadow-2xl relative">
            <div className="absolute top-0 left-0 w-full h-1 bg-wolves-cyan/30"></div>
            <Trophy className="mx-auto text-wolves-cyan" size={56} />
            <h3 className="text-2xl font-display text-white uppercase tracking-tighter">Encerrar Partida?</h3>
            <p className="text-gray-500 text-sm leading-relaxed px-4">O placar final de <span className="text-white font-black">{partidaAtiva.scoreWolves} x {partidaAtiva.scoreOpp}</span> será consolidado e arquivado.</p>
            <div className="space-y-3 pt-4">
              <button onClick={handleFinish} className="w-full bg-wolves-cyan text-wolves-dark font-display py-5 rounded-2xl shadow-2xl uppercase tracking-widest text-lg active:scale-95 transition-all border-b-4 border-cyan-800">CONSOLIDAR</button>
              <button onClick={() => setConfirmandoFim(false)} className="w-full py-4 text-gray-500 font-display text-[10px] uppercase tracking-[0.2em] hover:text-white transition-colors">Abortar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const TelaHistorico = ({ partidas, temporadas, logoTime, nomeTime, onDeleteMatch, onFinalizeSeason, onDeleteSeason, jogadoresMestre }: any) => {
  const [tab, setTab] = useState<'current' | 'archive'>('current');
  const [partidaSelecionada, setPartidaSelecionada] = useState<Match | null>(null);
  const [temporadaSelecionada, setTemporadaSelecionada] = useState<Season | null>(null);
  const [tabTemporada, setTabTemporada] = useState<'matches' | 'ranking'>('matches');
  const [estaFinalizando, setEstaFinalizando] = useState(false);
  const [estaExportando, setEstaExportando] = useState(false);
  const [nomeTemporada, setNomeTemporada] = useState('');
  const [confirmarApagarPartida, setConfirmarApagarPartida] = useState<string | null>(null);
  const [confirmarApagarTemporada, setConfirmarApagarTemporada] = useState<string | null>(null);

  const rankingTemporada = useMemo(() => { if (!temporadaSelecionada) return []; return calcularRanking(jogadoresMestre, temporadaSelecionada.matches); }, [temporadaSelecionada, jogadoresMestre]);
  const handleExportHistory = async () => { setEstaExportando(true); await dispararDownload(tab === 'current' ? 'history-list-export' : 'archive-list-export', 'historico', nomeTime); setEstaExportando(false); };
  const handleExportMatchDetail = async () => { setEstaExportando(true); await dispararDownload('match-detail-export', 'ficha-tecnica', nomeTime); setEstaExportando(false); };

  return (
    <div className="space-y-6 pb-24 animate-in fade-in duration-300">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-display text-white uppercase tracking-tighter">Histórico</h2>
        <div className="flex gap-2">
          <button disabled={estaExportando || (tab === 'current' ? (partidas || []).length === 0 : (temporadas || []).length === 0)} onClick={handleExportHistory} className="p-2.5 bg-wolves-blue text-white rounded-2xl border border-white/10 shadow-xl disabled:opacity-30 active:scale-95 transition-all hover:bg-wolves-blue/80" title="Exportar">
            {estaExportando ? <Clock size={20} className="animate-spin" /> : <Download size={20}/>}
          </button>
          {tab === 'current' && (partidas || []).length > 0 && (
            <button onClick={() => setEstaFinalizando(true)} className="flex items-center gap-2 bg-wolves-blue text-wolves-cyan px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border border-wolves-cyan/30 shadow-xl active:bg-wolves-cyan/10 transition-all">
              <Archive size={14} /> Fechar Ciclo
            </button>
          )}
        </div>
      </div>

      <div className="flex gap-2 p-1.5 glass rounded-[24px] border border-white/5">
        <button onClick={() => setTab('current')} className={`flex-1 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${tab === 'current' ? 'bg-wolves-cyan text-wolves-dark shadow-xl' : 'text-gray-500 hover:text-gray-300'}`}>Temp. Atual</button>
        <button onClick={() => setTab('archive')} className={`flex-1 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${tab === 'archive' ? 'bg-wolves-cyan text-wolves-dark shadow-xl' : 'text-gray-500 hover:text-gray-300'}`}>Arquivos ({(temporadas || []).length})</button>
      </div>

      {tab === 'current' && (
        <div id="history-list-export" className="space-y-4">
          <div className="hidden block-export mb-8 text-center">
            <h1 className="font-display text-3xl text-white uppercase tracking-tighter">{nomeTime} <span className="text-wolves-cyan">FUTSAL</span></h1>
            <p className="text-[10px] text-gray-500 uppercase font-black tracking-[0.4em] mt-1">Battle Records • Season Cycle</p>
          </div>
          {(partidas || []).length === 0 ? (
            <div className="text-center py-20 text-gray-700 italic glass rounded-[40px]">Nenhum confronto registrado nesta temporada.</div>
          ) : (
            [...partidas].sort((a, b) => b.date - a.date).map(match => ( 
              <CardPartida key={match.id} partida={match} logoTime={logoTime} nomeTime={nomeTime} onClick={() => setPartidaSelecionada(match)} onDelete={setConfirmarApagarPartida} /> 
            ))
          )}
        </div>
      )}

      {tab === 'archive' && (
        <div id="archive-list-export" className="space-y-4">
          <div className="hidden block-export mb-8 text-center">
            <h1 className="font-display text-3xl text-white uppercase tracking-tighter">{nomeTime} <span className="text-wolves-cyan">FUTSAL</span></h1>
            <p className="text-[10px] text-gray-500 uppercase font-black tracking-[0.4em] mt-1">Archived History • Legacy Data</p>
          </div>
          {(temporadas || []).length === 0 ? (
            <div className="text-center py-20 text-gray-700 italic glass rounded-[40px]">Nenhuma temporada arquivada no sistema.</div>
          ) : (
            temporadas.map((s: Season) => ( 
              <div key={s.id} onClick={() => setTemporadaSelecionada(s)} className="glass p-5 rounded-[32px] flex items-center justify-between border border-white/5 shadow-xl cursor-pointer hover:border-wolves-cyan/30 group transition-all"> 
                <div className="flex items-center gap-4"> 
                  <div className="w-14 h-14 bg-wolves-cyan/10 rounded-[20px] flex items-center justify-center text-wolves-cyan border border-wolves-cyan/20 shadow-sm transition-all group-hover:scale-105"> 
                    <Rocket size={24} /> 
                  </div> 
                  <div> 
                    <h4 className="text-white font-display uppercase tracking-tight text-sm leading-tight">{s.name}</h4> 
                    <p className="text-[9px] text-gray-500 uppercase font-black mt-1 tracking-widest">{s.matches.length} Confrontos • {new Date(s.endDate).getFullYear()}</p> 
                  </div> 
                </div> 
                <button onClick={(e) => { e.stopPropagation(); setConfirmarApagarTemporada(s.id); }} className="p-3 text-red-400/20 hover:text-red-400 hover:bg-red-400/10 rounded-2xl transition-all"> 
                  <Trash2 size={18} /> 
                </button> 
              </div> 
            ))
          )}
        </div>
      )}

      {temporadaSelecionada && (
        <div className="fixed inset-0 z-[250] bg-wolves-dark flex flex-col animate-in slide-in-from-bottom-8 overflow-y-auto custom-scrollbar">
          <div className="sticky top-0 z-20 glass p-5 flex items-center gap-4 border-b border-white/10 backdrop-blur-xl">
            <button onClick={() => setTemporadaSelecionada(null)} className="p-2.5 text-wolves-cyan bg-wolves-cyan/10 rounded-xl transition-all hover:bg-wolves-cyan/20 active:scale-90"><ArrowLeft size={20}/></button>
            <div className="flex-1">
              <h3 className="font-display text-white text-lg tracking-tighter uppercase leading-none mb-1">{temporadaSelecionada.name}</h3>
              <p className="text-[8px] text-gray-500 uppercase font-black tracking-widest">Snapshot • Legacy Record</p>
            </div>
          </div>
          <div className="p-6 space-y-6 pb-32">
            <div className="flex gap-2 p-1 glass rounded-[24px] border border-white/5">
              <button onClick={() => setTabTemporada('matches')} className={`flex-1 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2 transition-all ${tabTemporada === 'matches' ? 'bg-wolves-cyan text-wolves-dark shadow-xl' : 'text-gray-500 hover:text-gray-300'}`}><Calendar size={14}/> Jogos</button>
              <button onClick={() => setTabTemporada('ranking')} className={`flex-1 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2 transition-all ${tabTemporada === 'ranking' ? 'bg-wolves-cyan text-wolves-dark shadow-xl' : 'text-gray-500 hover:text-gray-300'}`}><Trophy size={14}/> Ranking</button>
            </div>
            {tabTemporada === 'matches' ? (
              <div className="space-y-4">
                {[...temporadaSelecionada.matches].sort((a, b) => b.date - a.date).map(match => ( 
                  <CardPartida key={match.id} partida={match} logoTime={logoTime} nomeTime={nomeTime} onClick={() => setPartidaSelecionada(match)} /> 
                ))}
              </div>
            ) : (
              <ListaRanking ranking={rankingTemporada} />
            )}
          </div>
        </div>
      )}

      {partidaSelecionada && (
        <div className="fixed inset-0 z-[300] bg-wolves-dark flex flex-col animate-in slide-in-from-bottom-8 overflow-y-auto custom-scrollbar">
          <div className="sticky top-0 z-20 glass p-5 flex items-center gap-4 border-b border-white/10 backdrop-blur-xl">
            <button onClick={() => setPartidaSelecionada(null)} className="p-2.5 text-wolves-cyan bg-wolves-cyan/10 rounded-xl transition-all hover:bg-wolves-cyan/20"><ArrowLeft size={20}/></button>
            <h3 className="flex-1 font-display text-white text-lg tracking-tighter uppercase leading-none">Ficha Técnica</h3>
            <button disabled={estaExportando} onClick={handleExportMatchDetail} className="p-2.5 text-white bg-wolves-blue rounded-xl transition-all hover:bg-wolves-blue/80 active:scale-90">
              {estaExportando ? <Clock size={20} className="animate-spin" /> : <Download size={20}/>}
            </button>
          </div>
          <div id="match-detail-export" className="p-6 space-y-8 pb-32">
            <div className="hidden block-export text-center mb-8">
              <h1 className="font-display text-3xl text-white uppercase tracking-tighter">{nomeTime} <span className="text-wolves-cyan">FUTSAL</span></h1>
              <p className="text-[10px] text-gray-500 uppercase font-black tracking-[0.4em] mt-1">Confronto • Battle Report</p>
            </div>
            
            <div className="glass rounded-[40px] p-8 border-b-4 border-wolves-cyan text-center shadow-2xl relative">
              <div className="absolute inset-0 bg-gradient-to-b from-white/5 to-transparent rounded-[40px] pointer-events-none"></div>
              <div className="flex justify-between items-center relative">
                <div className="w-1/3 flex flex-col items-center">
                  <div className="w-14 h-14 bg-wolves-blue/40 rounded-2xl mb-2 flex items-center justify-center border border-white/10 overflow-hidden">
                    {logoTime ? <img src={logoTime} className="w-full h-full object-cover" /> : <span className="font-display text-2xl">{nomeTime.substring(0,2)}</span>}
                  </div>
                  <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest truncate w-full">{nomeTime}</p>
                </div>
                <div className="flex-1 flex flex-col items-center">
                  <p className="text-5xl font-display tracking-tighter text-white drop-shadow-[0_0_15px_rgba(255,255,255,0.2)]">{partidaSelecionada.scoreWolves} : {partidaSelecionada.scoreOpponent}</p>
                  <p className="text-[7px] font-black text-wolves-cyan uppercase tracking-[0.3em] mt-3">Placar Final</p>
                </div>
                <div className="w-1/3 flex flex-col items-center">
                  <div className="w-14 h-14 bg-gray-800 rounded-2xl mb-2 flex items-center justify-center border border-white/10 overflow-hidden">
                    {partidaSelecionada.opponentLogo ? <img src={partidaSelecionada.opponentLogo} className="w-full h-full object-cover" /> : <span className="font-display text-2xl">{partidaSelecionada.opponent.charAt(0).toUpperCase()}</span>}
                  </div>
                  <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest truncate w-full">{partidaSelecionada.opponent}</p>
                </div>
              </div>
            </div>

            <div className="relative pl-10 space-y-6 pt-2">
              <div className="absolute left-4.5 top-0 bottom-4 w-0.5 bg-gradient-to-b from-wolves-cyan/40 via-white/5 to-transparent"></div>
              <h4 className="text-[9px] font-black text-gray-600 uppercase tracking-[0.4em] mb-4">Sequência de Eventos</h4>
              {(partidaSelecionada.goals || []).map((goal: any) => { 
                const player = jogadoresMestre.find((p: any) => p.id === goal.playerId); 
                const assist = jogadoresMestre.find((p: any) => p.id === goal.assistId); 
                const photo = goal.isOpponent ? partidaSelecionada.opponentLogo : (player?.photo || logoTime); 
                return ( 
                  <div key={goal.id} className="relative flex items-center gap-4 animate-in fade-in slide-in-from-left duration-300"> 
                    <div className={`absolute -left-8 w-6 h-6 rounded-full z-10 shadow-lg border-2 border-wolves-dark flex items-center justify-center ${goal.isOpponent ? 'bg-red-500 shadow-red-500/20' : 'bg-wolves-cyan shadow-wolves-cyan/20'}`}> 
                      <Target size={12} strokeWidth={3} className="text-wolves-dark"/> 
                    </div> 
                    <div className="glass flex-1 p-5 rounded-[28px] border border-white/5 flex items-center gap-4 transition-all hover:border-white/15"> 
                      <div className="w-12 h-12 rounded-xl overflow-hidden bg-black/40 border border-white/5 shrink-0 flex items-center justify-center"> 
                        {photo ? <img src={photo} className="w-full h-full object-cover" /> : <User size={20} className="text-gray-800 opacity-20" />} 
                      </div> 
                      <div className="flex-1 min-w-0"> 
                        <p className="text-xs font-bold text-white uppercase tracking-tight truncate leading-none mb-1">{goal.isOpponent ? partidaSelecionada.opponent : (player?.name || 'Atleta')}</p> 
                        {assist && <p className="text-[8px] text-wolves-cyan font-black uppercase tracking-widest leading-none">Assist: {assist.name}</p>} 
                        <p className="text-[8px] font-black text-gray-600 uppercase tracking-tighter mt-1">{goal.half === 1 ? '1º Tempo' : goal.half === 2 ? '2º Tempo' : 'PRO'} • Min {goal.time.split(':')[0]}</p> 
                      </div> 
                      <div className="text-right shrink-0">
                         <span className="text-[9px] font-display text-white bg-white/5 px-2 py-1 rounded-lg border border-white/5">{goal.time}</span> 
                      </div>
                    </div> 
                  </div> 
                ); 
              })}
            </div>
          </div>
        </div>
      )}

      <ModalConfirmacao isOpen={!!confirmarApagarPartida} title="Apagar Registro?" message="Esta partida será removida permanentemente do histórico." onConfirm={() => { if(confirmarApagarPartida) onDeleteMatch(confirmarApagarPartida); setConfirmarApagarPartida(null); }} onCancel={() => setConfirmarApagarPartida(null)} />
      <ModalConfirmacao isOpen={!!confirmarApagarTemporada} title="Excluir Temporada?" message="Isso apagará todos os registros desta temporada arquivada." onConfirm={() => { if(confirmarApagarTemporada) onDeleteSeason(confirmarApagarTemporada); setConfirmarApagarTemporada(null); }} onCancel={() => setConfirmarApagarTemporada(null)} />
      
      {estaFinalizando && (
        <div className="fixed inset-0 z-[150] bg-black/95 flex items-center justify-center p-6 backdrop-blur-xl animate-in fade-in">
          <div className="glass w-full max-sm:max-w-[95%] max-w-sm rounded-[40px] p-8 border border-white/10 text-center space-y-6 shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-wolves-cyan to-transparent"></div>
            <Archive className="mx-auto text-wolves-cyan mb-2" size={64} />
            <h3 className="text-xl font-display text-white uppercase tracking-tighter">Finalizar Ciclo</h3>
            <p className="text-gray-400 text-xs leading-relaxed px-4">Os registros atuais serão movidos para o arquivo legado e o elenco ativo será limpo para o novo ciclo.</p>
            <div className="space-y-2 text-left pt-2">
               <label className="text-[9px] font-black text-gray-600 uppercase tracking-widest ml-1">Codinome da Temporada</label>
               <input placeholder="Ex: VERÃO 2025" className="w-full bg-[#111827] border border-white/10 rounded-2xl px-5 py-4 text-white focus:border-wolves-cyan outline-none font-bold transition-all" value={nomeTemporada} onChange={e => setNomeTemporada(e.target.value.toUpperCase())} />
            </div>
            <div className="space-y-3 pt-4">
              <button onClick={() => { if(nomeTemporada) { onFinalizeSeason(nomeTemporada); setEstaFinalizando(false); setNomeTemporada(''); } }} className="w-full bg-wolves-cyan text-wolves-dark font-display py-5 rounded-2xl shadow-2xl uppercase tracking-widest border-b-4 border-cyan-800">EXECUTAR ARQUIVAMENTO</button>
              <button onClick={() => setEstaFinalizando(false)} className="text-gray-500 text-[10px] font-black uppercase tracking-widest mt-2 block mx-auto py-2 hover:text-white transition-colors">Abortar Operação</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const VisualizacaoRanking = ({ jogadoresMestre, partidas, temporadas, idsElencoAtual, config }: any) => {
  const [filtro, setFiltro] = useState<'current' | 'all' | string>('current');
  const [estaExportando, setEstaExportando] = useState(false);
  
  const partidasAlvo = useMemo(() => { 
    if (filtro === 'current') return partidas || []; 
    if (filtro === 'all') return [...(partidas || []), ...(temporadas || []).flatMap((s:any) => s.matches || [])]; 
    return (temporadas || []).find((s:any) => s.id === filtro)?.matches || []; 
  }, [filtro, partidas, temporadas]);

  const ranking = useMemo(() => 
    calcularRanking(jogadoresMestre || [], partidasAlvo, filtro === 'current' ? (idsElencoAtual || []) : []), 
    [jogadoresMestre, partidasAlvo, filtro, idsElencoAtual]
  );

  const formaTime = useMemo(() => 
    (partidas || []).filter((m:any) => m.completed).sort((a:any,b:any) => b.date - a.date).slice(0, 5).map((m:any) => { 
      const res = obterResultadoPartida(m); 
      return { res, color: res === 'V' ? 'bg-green-500' : res === 'E' ? 'bg-gray-500' : 'bg-red-500' }; 
    }), 
    [partidas]
  );

  const handleExportRanking = async () => { 
    setEstaExportando(true); 
    await dispararDownload('ranking-list-content', 'ranking', config.teamName); 
    setEstaExportando(false); 
  };

  return (
    <div className="space-y-8 pb-24 animate-in fade-in duration-300">
      <div className="flex justify-between items-end">
        <div>
           <h2 className="text-3xl font-display text-white uppercase tracking-tighter leading-none">Ranking</h2>
           <div className="flex items-center gap-2 mt-2">
              <Activity size={14} className="text-wolves-cyan" />
              <p className="text-[10px] text-gray-500 uppercase font-black tracking-widest">Dados Estatísticos</p>
           </div>
        </div>
        <div className="flex flex-col items-end gap-3">
          <button disabled={estaExportando || ranking.length === 0} onClick={handleExportRanking} className="p-3 bg-wolves-blue text-white rounded-2xl shadow-xl border border-white/5 active:scale-95 transition-all disabled:opacity-30 group hover:bg-wolves-blue/80">
            {estaExportando ? <Clock size={20} className="animate-spin" /> : <Download size={20} className="group-hover:translate-y-0.5 transition-transform" />}
          </button>
          <div className="flex flex-col items-end gap-1.5">
             <span className="text-[8px] font-black text-gray-600 uppercase tracking-widest">Desempenho Recente</span>
             <div className="flex gap-1">{(formaTime || []).map((f:any, i:number) => (<div key={i} className={`w-5 h-5 rounded-lg ${f.color} flex items-center justify-center text-[8px] font-black text-white shadow-lg border border-white/10`}>{f.res}</div>))}</div>
          </div>
        </div>
      </div>

      <div className="relative">
        <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none">
           <LayoutDashboard size={16} className="text-wolves-cyan/40" />
        </div>
        <select value={filtro} onChange={e => setFiltro(e.target.value)} className="w-full bg-[#020617] border border-white/10 text-white text-[11px] font-black uppercase tracking-widest py-5 pl-12 pr-10 rounded-3xl outline-none focus:border-wolves-cyan shadow-2xl appearance-none cursor-pointer transition-all relative z-10">
          <option value="current" className="bg-[#020617] text-white">Temporada Ativa</option>
          <option value="all" className="bg-[#020617] text-white">Histórico Geral</option>
          {(temporadas || []).map((s:any) => <option key={s.id} value={s.id} className="bg-[#020617] text-white">{s.name}</option>)}
        </select>
        <ChevronDown className="absolute right-5 top-1/2 -translate-y-1/2 text-wolves-cyan pointer-events-none z-20" size={18} />
      </div>

      <ListaRanking ranking={ranking} />
    </div>
  );
};

const Painel = ({ jogadoresMestre, partidas, temporadas, logoTime, onLogoUpload, isMatchActive, config }: any) => {
  const navigate = useNavigate();
  const logoInputRef = useRef<HTMLInputElement>(null);
  const [filtro, setFiltro] = useState<'current' | 'all' | string>('current');

  const stats = useMemo(() => {
    let targetMatches: Match[] = [];
    if (filtro === 'current') targetMatches = (partidas || []).filter(m => m.completed);
    else if (filtro === 'all') targetMatches = [...(partidas || []).filter(m => m.completed), ...(temporadas || []).flatMap(s => s.matches || [])];
    else { const season = (temporadas || []).find(s => s.id === filtro); targetMatches = season ? (season.matches || []) : []; }
    
    let totalGoals = 0, wins = 0, drawsMatches = 0, losses = 0;
    const goalScorers: Record<string, number> = {};
    const assistMakers: Record<string, number> = {};

    targetMatches.forEach(m => {
      totalGoals += (m.scoreWolves || 0);
      const res = obterResultadoPartida(m);
      if (res === 'V') wins++; else if (res === 'E') drawsMatches++; else losses++;
      
      (m.goals || []).forEach(g => { 
        if (!g.isOpponent && g.playerId) { 
          goalScorers[g.playerId] = (goalScorers[g.playerId] || 0) + 1; 
          if (g.assistId) assistMakers[g.assistId] = (assistMakers[g.assistId] || 0) + 1; 
        } 
      });
    });

    const sortedScorers = Object.entries(goalScorers).sort((a, b) => b[1] - a[1]);
    const sortedAssists = Object.entries(assistMakers).sort((a, b) => b[1] - a[1]);
    const topScorerPlayer = (jogadoresMestre || []).find(p => p.id === sortedScorers[0]?.[0]);
    const topAssistPlayer = (jogadoresMestre || []).find(p => p.id === sortedAssists[0]?.[0]);

    return { 
      totalMatches: targetMatches.length, 
      totalGoals, wins, draws: drawsMatches, losses, 
      topScorer: topScorerPlayer ? `${topScorerPlayer.name} (${sortedScorers[0][1]})` : '---', 
      topAssist: topAssistPlayer ? `${topAssistPlayer.name} (${sortedAssists[0][1]})` : '---' 
    };
  }, [partidas, temporadas, filtro, jogadoresMestre]);

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex justify-end pt-2"><button onClick={() => navigate('/configuracoes')} className="p-3 bg-white/5 rounded-2xl text-gray-500 hover:text-wolves-cyan transition-all active:scale-95"><Settings size={22}/></button></div>
      <div className="flex flex-col items-center py-4">
        <div onClick={() => logoInputRef.current?.click()} className="w-28 h-28 bg-wolves-blue rounded-[40px] flex items-center justify-center border-2 border-wolves-cyan mb-6 neon-glow relative overflow-hidden group cursor-pointer shadow-2xl transition-all hover:scale-105">
          {logoTime ? <img src={logoTime} className="w-full h-full object-cover" alt="Logo" /> : <span className="font-display text-5xl text-white">{config.teamName.substring(0, 2).toUpperCase()}</span>}
          <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"><Upload size={24} className="text-wolves-cyan" /></div>
          <input type="file" ref={logoInputRef} onChange={async (e) => { const file = e.target.files?.[0]; if (file) { const reader = new FileReader(); reader.onloadend = async () => { const compressed = await comprimirImagem(reader.result as string); onLogoUpload(compressed); }; reader.readAsDataURL(file); } }} className="hidden" accept="image/*" />
        </div>
        <h1 className="font-display text-3xl tracking-tighter text-white">{config.teamName} <span className="text-wolves-cyan">FUTSAL</span></h1>
        <p className="text-[9px] font-black text-gray-500 uppercase tracking-[0.4em] mt-2 bg-white/5 px-4 py-1.5 rounded-full border border-white/5">Painel Administrativo</p>
      </div>
      
      <div className="relative pt-2">
        <div className="absolute inset-y-0 left-4 top-2 flex items-center pointer-events-none">
           <Calendar size={14} className="text-wolves-cyan/40" />
        </div>
        <select value={filtro} onChange={(e) => setFiltro(e.target.value)} className="w-full bg-black/60 border border-white/10 text-white text-[10px] font-black uppercase tracking-widest py-4 pl-12 pr-10 rounded-2xl appearance-none outline-none focus:border-wolves-cyan transition-all shadow-xl cursor-pointer">
          <option value="current" className="bg-[#020617]">Temporada Atual</option>
          <option value="all" className="bg-[#020617]">Histórico Geral</option>
          {(temporadas || []).map(s => <option key={s.id} value={s.id} className="bg-[#020617]">{s.name}</option>)}
        </select>
        <ChevronDown className="absolute right-4 top-2 top-1/2 -translate-y-1/2 text-wolves-cyan pointer-events-none" size={16} />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="glass p-5 rounded-3xl border-l-4 border-white/10 shadow-lg relative group transition-all hover:border-white/20">
          <p className="text-[10px] text-gray-500 uppercase font-black tracking-widest mb-1.5">Jogos</p>
          <p className="text-3xl font-display text-white">{stats.totalMatches}</p>
          <Rocket className="absolute top-4 right-4 opacity-10 text-white" size={20} />
        </div>
        <div className="glass p-5 rounded-3xl border-l-4 border-wolves-cyan shadow-lg relative group transition-all hover:border-wolves-cyan/40">
          <p className="text-[10px] text-gray-500 uppercase font-black tracking-widest mb-1.5">Gols Totais</p>
          <p className="text-3xl font-display text-wolves-cyan">{stats.totalGoals}</p>
          <Target className="absolute top-4 right-4 opacity-20 text-wolves-cyan" size={20} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="glass p-5 rounded-3xl border-l-4 border-blue-500/50 shadow-lg">
          <p className="text-[9px] text-gray-500 uppercase font-black tracking-widest mb-1.5">Artilheiro</p>
          <p className="text-xs font-bold text-white truncate leading-tight">{stats.topScorer}</p>
        </div>
        <div className="glass p-5 rounded-3xl border-l-4 border-purple-500/50 shadow-lg">
          <p className="text-[9px] text-gray-500 uppercase font-black tracking-widest mb-1.5">Assistente</p>
          <p className="text-xs font-bold text-white truncate leading-tight">{stats.topAssist}</p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="glass p-4 rounded-3xl flex flex-col items-center shadow-lg border border-white/5 hover:bg-green-500/5 transition-all">
          <TrendingUp size={16} className="text-green-400 mb-2" />
          <p className="text-xl font-display text-white">{stats.wins}</p>
          <p className="text-[8px] text-gray-500 uppercase font-black tracking-widest">Vitórias</p>
        </div>
        <div className="glass p-4 rounded-3xl flex flex-col items-center shadow-lg border border-white/5 hover:bg-gray-500/5 transition-all">
          <Minus size={16} className="text-gray-400 mb-2" />
          <p className="text-xl font-display text-white">{stats.draws}</p>
          <p className="text-[8px] text-gray-500 uppercase font-black tracking-widest">Empates</p>
        </div>
        <div className="glass p-4 rounded-3xl flex flex-col items-center shadow-lg border border-white/5 hover:bg-red-500/5 transition-all">
          <TrendingDown size={16} className="text-red-400 mb-2" />
          <p className="text-xl font-display text-white">{stats.losses}</p>
          <p className="text-[8px] text-gray-500 uppercase font-black tracking-widest">Derrotas</p>
        </div>
      </div>
      
      <button onClick={() => navigate('/partida')} className={`w-full ${isMatchActive ? 'bg-orange-500' : 'bg-wolves-cyan'} text-wolves-dark font-display py-6 rounded-[32px] flex items-center justify-center gap-3 active:scale-95 shadow-[0_15px_30px_-10px_rgba(6,182,212,0.3)] border-b-4 ${isMatchActive ? 'border-orange-700' : 'border-cyan-800'} transition-all mt-4`}>
        {isMatchActive ? <Zap size={28} fill="currentColor" className="animate-pulse" /> : <PlayCircle size={28} fill="currentColor" />}
        {isMatchActive ? 'RESUMIR SESSÃO' : 'INICIAR CONFRONTO'}
      </button>
    </div>
  );
};

const TelaConfiguracoes = ({ config, setConfig }: any) => {
  const navigate = useNavigate();
  const [form, setForm] = useState(config);
  const presets = [
    { primary: '#06b6d4', secondary: '#1e40af', name: 'Cyber Blue' },
    { primary: '#ef4444', secondary: '#7f1d1d', name: 'Heat Red' },
    { primary: '#10b981', secondary: '#064e3b', name: 'Grid Emerald' },
    { primary: '#f59e0b', secondary: '#78350f', name: 'Neon Gold' },
    { primary: '#8b5cf6', secondary: '#4c1d95', name: 'Vapor Purple' },
  ];

  const handleSave = () => {
    setConfig(form);
    salvarSeguro('wolves_app_config', form);
    document.documentElement.style.setProperty('--theme-primary', form.primaryColor);
    document.documentElement.style.setProperty('--theme-secondary', form.secondaryColor);
    navigate('/');
  };

  return (
    <div className="space-y-6 animate-in slide-in-from-right duration-300 pb-32">
      <div className="flex items-center gap-4">
        <button onClick={() => navigate(-1)} className="p-2 text-wolves-cyan bg-wolves-cyan/10 rounded-xl transition-all hover:bg-wolves-cyan/20"><ArrowLeft size={20}/></button>
        <h2 className="text-2xl font-display text-white uppercase tracking-tighter">Configurações</h2>
      </div>
      <div className="glass p-8 rounded-[40px] border border-white/10 space-y-6 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-1 bg-white/5"></div>
        <div className="space-y-2">
          <label className="text-[10px] text-gray-500 uppercase font-black tracking-[0.2em] ml-1">Identidade do Time</label>
          <input className="w-full bg-black/60 border border-white/5 rounded-2xl px-5 py-4 text-white focus:border-wolves-cyan outline-none font-bold transition-all" value={form.teamName} onChange={e => setForm({...form, teamName: e.target.value.toUpperCase()})} />
        </div>
        <div className="space-y-4">
          <label className="text-[10px] text-gray-500 uppercase font-black tracking-[0.2em] ml-1">Engine Visual</label>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <span className="text-[8px] text-gray-600 uppercase font-black">Cor Primária</span>
              <div className="relative group overflow-hidden rounded-2xl border border-white/5">
                 <input type="color" className="w-full h-16 bg-transparent border-none outline-none cursor-pointer scale-150" value={form.primaryColor} onChange={e => setForm({...form, primaryColor: e.target.value})} />
              </div>
            </div>
            <div className="space-y-2">
              <span className="text-[8px] text-gray-600 uppercase font-black">Cor Secundária</span>
              <div className="relative group overflow-hidden rounded-2xl border border-white/5">
                 <input type="color" className="w-full h-16 bg-transparent border-none outline-none cursor-pointer scale-150" value={form.secondaryColor} onChange={e => setForm({...form, secondaryColor: e.target.value})} />
              </div>
            </div>
          </div>
          <div className="space-y-2 pt-2">
             <span className="text-[8px] text-gray-600 uppercase font-black">Paletas de Sistema</span>
             <div className="flex flex-wrap gap-2 pt-1">
               {presets.map(p => (
                 <button key={p.name} onClick={() => setForm({...form, primaryColor: p.primary, secondaryColor: p.secondary})} className={`w-10 h-10 rounded-xl border-2 transition-all hover:scale-110 active:scale-95 shadow-xl ${form.primaryColor === p.primary ? 'border-white scale-110 shadow-white/10' : 'border-transparent'}`} style={{ backgroundColor: p.primary }} title={p.name} />
               ))}
             </div>
          </div>
        </div>
        <button onClick={handleSave} className="w-full bg-wolves-cyan text-wolves-dark font-display py-5 rounded-2xl shadow-xl uppercase tracking-widest text-sm active:scale-95 transition-all border-b-4 border-cyan-800">SINCRONIZAR CONFIGS</button>
      </div>
    </div>
  );
};

const Principal = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(() => {
    try { return JSON.parse(localStorage.getItem('wolves_active_user') || 'null'); } catch { return null; }
  });
  const [config, setConfig] = useState<any>(() => {
    try { return JSON.parse(localStorage.getItem('wolves_app_config') || JSON.stringify(CONFIG_PADRAO)); } catch { return CONFIG_PADRAO; }
  });
  const [jogadoresMestre, setJogadoresMestre] = useState<Player[]>(() => {
    try { return JSON.parse(localStorage.getItem('wolves_master_players_v1') || '[]'); } catch { return []; }
  });
  const [jogadores, setJogadores] = useState<Player[]>(() => {
    try { return JSON.parse(localStorage.getItem('wolves_players_v12') || '[]'); } catch { return []; }
  });
  const [partidas, setPartidas] = useState<Match[]>(() => {
    try { return JSON.parse(localStorage.getItem('wolves_matches_v12') || '[]'); } catch { return []; }
  });
  const [temporadas, setTemporadas] = useState<Season[]>(() => {
    try { return JSON.parse(localStorage.getItem('wolves_seasons_v12') || '[]'); } catch { return []; }
  });
  const [ligas, setLigas] = useState<League[]>(() => {
    try { return JSON.parse(localStorage.getItem('wolves_leagues_v12') || '[]'); } catch { return []; }
  });
  const [logoTime, setLogoTime] = useState<string | null>(() => localStorage.getItem('wolves_team_logo_v12'));
  const [partidaAtiva, setPartidaAtiva] = useState<any>(() => {
    try { return JSON.parse(localStorage.getItem('wolves_active_match_v12') || JSON.stringify(PARTIDA_ATIVA_INICIAL)); } catch { return PARTIDA_ATIVA_INICIAL; }
  });

  // --- Efeito de Tema ---
  useEffect(() => {
    document.documentElement.style.setProperty('--theme-primary', config.primaryColor);
    document.documentElement.style.setProperty('--theme-secondary', config.secondaryColor);
  }, [config]);

  // --- Efeitos de Persistência ---
  useEffect(() => salvarSeguro('wolves_active_user', user), [user]);
  useEffect(() => salvarSeguro('wolves_master_players_v1', jogadoresMestre), [jogadoresMestre]);
  useEffect(() => salvarSeguro('wolves_players_v12', jogadores), [jogadores]);
  useEffect(() => salvarSeguro('wolves_matches_v12', partidas), [partidas]);
  useEffect(() => salvarSeguro('wolves_seasons_v12', temporadas), [temporadas]);
  useEffect(() => salvarSeguro('wolves_leagues_v12', ligas), [ligas]);
  useEffect(() => { if(logoTime) localStorage.setItem('wolves_team_logo_v12', logoTime); }, [logoTime]);
  useEffect(() => salvarSeguro('wolves_active_match_v12', partidaAtiva), [partidaAtiva]);

  // --- Lógica do Cronômetro ---
  useEffect(() => {
    let interval: any;
    if (partidaAtiva.matchStarted && partidaAtiva.squadSelected && !partidaAtiva.paused && partidaAtiva.seconds > 0) {
      interval = setInterval(() => {
        setPartidaAtiva((prev: any) => ({ ...prev, seconds: Math.max(0, prev.seconds - 1) }));
      }, 1000);
    }
    if (partidaAtiva.seconds === 0 && !partidaAtiva.paused && partidaAtiva.matchStarted && partidaAtiva.squadSelected) {
      setPartidaAtiva((prev: any) => ({ ...prev, paused: true }));
    }
    return () => clearInterval(interval);
  }, [partidaAtiva.matchStarted, partidaAtiva.squadSelected, partidaAtiva.paused, partidaAtiva.seconds]);

  const addJogador = (pData: any, preserveId = false) => {
    const newId = preserveId ? pData.id : (pData.id || Date.now().toString());
    const novoJogador = { ...pData, id: newId, createdAt: pData.createdAt || Date.now() };
    
    setJogadores((prev: Player[]) => {
      if (prev.find(p => p.id === newId)) return prev;
      return [...prev, novoJogador];
    });

    setJogadoresMestre((prev: Player[]) => {
      const filtered = prev.filter((x: Player) => x.id !== newId);
      return [...filtered, novoJogador];
    });
  };

  const updateJogador = (id: string, updates: Partial<Player>) => {
    const updateFn = (list: Player[]) => list.map(p => p.id === id ? { ...p, ...updates } : p);
    setJogadores(updateFn);
    setJogadoresMestre(updateFn);
  };

  const finalizarTemporada = (name: string) => {
    const rawSnapshot = calcularRanking(jogadoresMestre, partidas, jogadores.map(p => p.id));
    const newSeason: Season = { 
      id: Date.now().toString(), 
      name, 
      startDate: partidas.length > 0 ? Math.min(...partidas.map(m => m.date)) : Date.now(), 
      endDate: Date.now(), 
      matches: [...partidas], 
      rankingSnapshot: rawSnapshot 
    };
    setTemporadas((prev: Season[]) => [...prev, newSeason]);
    setPartidas([]);
    setJogadores([]); // Limpa o elenco ativo para o novo ciclo
    setPartidaAtiva(PARTIDA_ATIVA_INICIAL);
  };

  if (!user) return <TelaAutenticacao onLogin={setUser} config={config} />;

  return (
    <div className="max-w-lg mx-auto bg-wolves-dark min-h-screen text-white font-sans selection:bg-wolves-cyan relative border-x border-white/5 shadow-2xl">
      <div className="px-5 pt-8 pb-32">
        <Routes>
          <Route path="/" element={<Painel jogadoresMestre={jogadoresMestre} partidas={partidas} temporadas={temporadas} logoTime={logoTime} onLogoUpload={setLogoTime} isMatchActive={partidaAtiva.matchStarted} config={config} />} />
          <Route path="/configuracoes" element={<TelaConfiguracoes config={config} setConfig={setConfig} />} />
          <Route path="/jogadores" element={<ListaJogadores jogadores={jogadores} jogadoresMestre={jogadoresMestre} onAdd={addJogador} onDelete={(id:any) => setJogadores((prev:any) => prev.filter((p:any) => p.id !== id))} onUpdate={updateJogador} />} />
          <Route path="/ligas" element={<ListaLigas ligas={ligas} onAdd={(n:any) => setLigas((p:any) => [...p, {id: Date.now().toString(), name: n}])} onDelete={(id:any) => setLigas((p:any) => p.filter((x:any) => x.id !== id))} />} />
          <Route path="/partida" element={<TelaPartida jogadores={jogadores} ligas={ligas} logoTime={logoTime} nomeTime={config.teamName} partidaAtiva={partidaAtiva} atualizarPartidaAtiva={(u:any) => setPartidaAtiva((p: any) => ({...p, ...u}))} finalizarPartida={(m:any) => { setPartidas((p:any) => [...p, m]); setPartidaAtiva(PARTIDA_ATIVA_INICIAL); navigate('/historico'); }} />} />
          <Route path="/ranking" element={<VisualizacaoRanking jogadoresMestre={jogadoresMestre} idsElencoAtual={jogadores.map(p => p.id)} partidas={partidas} temporadas={temporadas} config={config} />} />
          <Route path="/historico" element={<TelaHistorico partidas={partidas} jogadores={jogadores} jogadoresMestre={jogadoresMestre} temporadas={temporadas} logoTime={logoTime} nomeTime={config.teamName} onDeleteMatch={(id:any) => setPartidas((p:any) => p.filter((m:any) => m.id !== id))} onFinalizeSeason={finalizarTemporada} onDeleteSeason={(id:any) => setTemporadas((p:any) => p.filter((s:any) => s.id !== id))} />} />
        </Routes>
      </div>
      <BarraNavegacao onLogout={() => setUser(null)} />
    </div>
  );
};

export default function App() { 
  return ( 
    <HashRouter> 
      <Principal /> 
    </HashRouter> 
  ); 
}