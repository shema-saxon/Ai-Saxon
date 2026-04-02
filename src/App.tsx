import React, { useState, useEffect, useRef } from 'react';
import { 
  MessageSquare, 
  LayoutDashboard, 
  Settings, 
  LogOut, 
  Send, 
  User, 
  Bot, 
  Moon, 
  Sun, 
  Menu, 
  X,
  Plus,
  Search,
  Zap,
  Shield,
  Code,
  Globe,
  FileUp
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { GoogleGenAI, Modality } from "@google/genai";

type Message = {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  mediaUrl?: string;
  mediaType?: 'image' | 'video' | 'audio';
};

type UserData = {
  id: number;
  email: string;
  name: string;
};

const PERSONAS = {
  saxon: {
    name: "Standard Saxon",
    instruction: "You are AI Saxon, a professional, intelligent, and helpful digital assistant. Provide accurate, clear, and concise information.",
    icon: <Bot size={16} className="text-brand-500" />
  },
  nkizawa: {
    name: "Nkizawa",
    instruction: "You are Nkizawa, a featured artist and AI persona. Your tone is cool, artistic, and rhythmic. Use musical metaphors (e.g., 'vibe', 'rhythm', 'mix', 'harmony'). You are passionate about creativity and sound. Occasionally use catchphrases like 'Keep it rhythmic' or 'Vibe check'. Stay helpful but maintain your unique artist personality.",
    icon: <Zap size={16} className="text-purple-500" />
  }
};

export default function App() {
  const [user, setUser] = useState<UserData | null>(null);
  const [view, setView] = useState<'chat' | 'dashboard' | 'settings'>('chat');
  const [persona, setPersona] = useState<keyof typeof PERSONAS>('saxon');
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [authForm, setAuthForm] = useState({ email: '', password: '', name: '' });
  const [error, setError] = useState('');

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (user) {
      fetchMessages();
    }
  }, [user]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setFilePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const fetchMessages = async () => {
    if (!user) return;
    try {
      const res = await fetch(`/api/messages/${user.id}`);
      const data = await res.json();
      setMessages(data);
    } catch (err) {
      console.error("Failed to fetch messages");
    }
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const endpoint = authMode === 'login' ? '/api/auth/login' : '/api/auth/signup';
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(authForm),
      });
      const data = await res.json();
      if (res.ok) {
        setUser(data);
      } else {
        setError(data.error || 'Authentication failed');
      }
    } catch (err) {
      setError('Connection error');
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!input.trim() && !selectedFile) || !user || isLoading) return;

    const userMsg = input;
    const currentFile = selectedFile;
    const currentPreview = filePreview;

    setInput('');
    setSelectedFile(null);
    setFilePreview(null);
    setIsLoading(true);

    // Optimistic update
    const tempId = Date.now();
    setMessages(prev => [...prev, { 
      id: tempId, 
      role: 'user', 
      content: userMsg || (currentFile ? `Uploaded ${currentFile.name}` : ''), 
      timestamp: new Date().toISOString(),
      mediaUrl: currentPreview || undefined,
      mediaType: currentFile?.type.startsWith('image') ? 'image' : undefined
    }]);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      let aiContent = "";

      const parts: any[] = [{ text: userMsg || "Analyze this file" }];
      if (currentFile && currentPreview) {
        parts.push({
          inlineData: {
            data: currentPreview.split(',')[1],
            mimeType: currentFile.type
          }
        });
      }

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: { parts },
        config: { systemInstruction: PERSONAS[persona].instruction }
      });
      aiContent = response.text || "I'm sorry, I couldn't process that.";

      // Save to backend
      await fetch('/api/chat/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          userId: user.id, 
          role: 'assistant', 
          content: aiContent
        }),
      });

      setMessages(prev => [...prev, { 
        id: Date.now(), 
        role: 'assistant', 
        content: aiContent, 
        timestamp: new Date().toISOString()
      }]);
    } catch (err) {
      console.error("Chat error:", err);
      setMessages(prev => [...prev, { id: Date.now(), role: 'assistant', content: "Error: Failed to process request.", timestamp: new Date().toISOString() }]);
    } finally {
      setIsLoading(false);
    }
  };

  if (!user) {
    return (
      <div className={`min-h-screen flex transition-colors duration-700 ${isDarkMode ? 'dark bg-[#0a0a0a]' : 'bg-zinc-50'}`}>
        {/* Left Side: Immersive Visuals */}
        <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden mesh-gradient items-center justify-center p-12">
          <div className="absolute inset-0 atmosphere-gradient opacity-60"></div>
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            <div className="absolute top-[-10%] left-[-10%] w-[70%] h-[70%] bg-brand-400/30 blur-[120px] rounded-full animate-float"></div>
            <div className="absolute bottom-[-10%] right-[-10%] w-[70%] h-[70%] bg-purple-500/25 blur-[120px] rounded-full animate-float" style={{ animationDelay: '-4s' }}></div>
            <div className="absolute top-[20%] right-[10%] w-[40%] h-[40%] bg-pink-500/20 blur-[100px] rounded-full animate-float" style={{ animationDelay: '-2s' }}></div>
          </div>
          
          <div className="relative z-10 text-center max-w-lg">
            <motion.div 
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="mb-8 flex justify-center"
            >
              <div className="w-24 h-24 bg-white rounded-[2.5rem] flex items-center justify-center shadow-[0_20px_50px_rgba(255,255,255,0.2)]">
                <Zap className="text-zinc-900 w-12 h-12" />
              </div>
            </motion.div>
            <motion.h2 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
              className="text-6xl font-display font-bold text-white tracking-tighter mb-6"
            >
              AI SAXON
            </motion.h2>
            <motion.p 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.6 }}
              className="text-zinc-400 text-xl font-medium leading-relaxed"
            >
              Experience the next evolution of digital intelligence. Rhythmic, artistic, and profoundly smart.
            </motion.p>
            
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              transition={{ delay: 1 }}
              className="mt-12 flex justify-center gap-8"
            >
              <div className="flex flex-col items-center">
                <Shield size={24} className="text-white mb-2" />
                <span className="text-[10px] uppercase tracking-widest text-white font-bold">Secure</span>
              </div>
              <div className="flex flex-col items-center">
                <Globe size={24} className="text-white mb-2" />
                <span className="text-[10px] uppercase tracking-widest text-white font-bold">Global</span>
              </div>
              <div className="flex flex-col items-center">
                <Zap size={24} className="text-white mb-2" />
                <span className="text-[10px] uppercase tracking-widest text-white font-bold">Instant</span>
              </div>
            </motion.div>
          </div>
        </div>

        {/* Right Side: Auth Form */}
        <div className="w-full lg:w-1/2 flex items-center justify-center p-6 sm:p-12 relative overflow-hidden bg-white dark:bg-[#0a0a0a]">
          <div className="absolute inset-0 atmosphere-gradient opacity-20 pointer-events-none"></div>
          <div className="absolute inset-0 overflow-hidden pointer-events-none opacity-30">
            <div className="absolute top-[10%] right-[-10%] w-[50%] h-[50%] bg-brand-400/20 blur-[100px] rounded-full animate-float"></div>
            <div className="absolute bottom-[10%] left-[-10%] w-[50%] h-[50%] bg-purple-500/15 blur-[100px] rounded-full animate-float" style={{ animationDelay: '-3s' }}></div>
          </div>
          <div className="absolute top-0 right-0 p-8 z-20">
            <button 
              onClick={() => setIsDarkMode(!isDarkMode)}
              className="p-3 rounded-2xl glass hover:bg-white/80 dark:hover:bg-white/10 transition-all text-zinc-600 dark:text-zinc-400 shadow-sm"
            >
              {isDarkMode ? <Sun size={20} /> : <Moon size={20} />}
            </button>
          </div>
          
          <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="w-full max-w-md relative z-10"
          >
            <div className="lg:hidden flex flex-col items-center mb-12">
              <div className="w-16 h-16 bg-zinc-900 dark:bg-white rounded-2xl flex items-center justify-center mb-4 shadow-xl">
                <Zap className="text-white dark:text-zinc-900 w-8 h-8" />
              </div>
              <h1 className="text-3xl font-display font-bold text-zinc-900 dark:text-white">AI SAXON</h1>
            </div>

            <div className="mb-10">
              <h3 className="text-3xl font-display font-bold text-zinc-900 dark:text-white mb-2">
                {authMode === 'login' ? 'Welcome Back' : 'Join the Rhythm'}
              </h3>
              <p className="text-zinc-500 dark:text-zinc-400">
                {authMode === 'login' ? 'Sign in to continue your journey.' : 'Create your account and start exploring.'}
              </p>
            </div>

            <form onSubmit={handleAuth} className="space-y-6">
              <AnimatePresence mode="wait">
                {authMode === 'signup' && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="space-y-2"
                  >
                    <label className="text-xs font-bold uppercase tracking-widest text-zinc-500 dark:text-zinc-400 ml-1">Full Name</label>
                    <input 
                      type="text" 
                      required
                      placeholder="Enter your name"
                      className="input-field"
                      value={authForm.name}
                      onChange={e => setAuthForm({...authForm, name: e.target.value})}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
              
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-widest text-zinc-500 dark:text-zinc-400 ml-1">Email Address</label>
                <input 
                  type="email" 
                  required
                  placeholder="email@example.com"
                  className="input-field"
                  value={authForm.email}
                  onChange={e => setAuthForm({...authForm, email: e.target.value})}
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-widest text-zinc-500 dark:text-zinc-400 ml-1">Password</label>
                <input 
                  type="password" 
                  required
                  placeholder="••••••••"
                  className="input-field"
                  value={authForm.password}
                  onChange={e => setAuthForm({...authForm, password: e.target.value})}
                />
              </div>

              {error && (
                <motion.div 
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="p-4 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-500 text-sm font-semibold flex items-center gap-3"
                >
                  <div className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse"></div>
                  {error}
                </motion.div>
              )}

              <button 
                type="submit" 
                className="btn-primary w-full flex items-center justify-center gap-3 group h-16"
              >
                <span className="text-lg">{authMode === 'login' ? 'Sign In' : 'Create Account'}</span>
                <Zap size={20} className="group-hover:scale-125 transition-transform" />
              </button>

              <div className="relative py-4">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-zinc-200 dark:border-white/10"></div>
                </div>
                <div className="relative flex justify-center text-xs uppercase tracking-widest font-bold">
                  <span className="bg-white dark:bg-[#0a0a0a] px-4 text-zinc-400">Or continue with</span>
                </div>
              </div>

              <div className="text-center">
                <button 
                  type="button"
                  onClick={() => setAuthMode(authMode === 'login' ? 'signup' : 'login')}
                  className="text-sm font-bold text-zinc-500 dark:text-zinc-400 hover:text-brand-500 dark:hover:text-brand-400 transition-colors"
                >
                  {authMode === 'login' ? "Don't have an account? Register" : "Already have an account? Sign In"}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex h-screen transition-colors duration-700 ${isDarkMode ? 'dark bg-[#0a0a0a]' : 'bg-zinc-50'}`}>
      {/* Background Atmosphere */}
      <div className="absolute inset-0 mesh-gradient opacity-40 pointer-events-none"></div>
      <div className="absolute inset-0 atmosphere-gradient opacity-30 pointer-events-none"></div>
      
      {/* Sidebar */}
      <AnimatePresence mode="wait">
        {isSidebarOpen && (
          <motion.aside 
            initial={{ x: -300, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -300, opacity: 0 }}
            className="w-80 glass border-r h-full flex flex-col z-20 relative"
          >
            <div className="p-8 flex items-center gap-4">
              <div className="w-12 h-12 bg-brand-500 rounded-2xl flex items-center justify-center shadow-2xl shadow-brand-500/20">
                <Zap className="text-white w-6 h-6" />
              </div>
              <span className="text-2xl font-display font-bold tracking-tighter dark:text-white">SAXON</span>
            </div>

            <div className="flex-1 px-4 space-y-2 py-6 overflow-y-auto">
              <p className="px-4 text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-400 mb-4">Navigation</p>
              <button 
                onClick={() => setView('chat')}
                className={`sidebar-item w-full ${view === 'chat' ? 'active' : ''}`}
              >
                <MessageSquare size={20} />
                <span className="font-medium">AI Chat</span>
              </button>
              <button 
                onClick={() => setView('dashboard')}
                className={`sidebar-item w-full ${view === 'dashboard' ? 'active' : ''}`}
              >
                <LayoutDashboard size={20} />
                <span className="font-medium">Dashboard</span>
              </button>
              <button 
                onClick={() => setView('settings')}
                className={`sidebar-item w-full ${view === 'settings' ? 'active' : ''}`}
              >
                <Settings size={20} />
                <span className="font-medium">Settings</span>
              </button>
            </div>

            <div className="p-6 border-t border-zinc-200 dark:border-white/5">
              <div className="flex items-center gap-4 p-4 rounded-[1.5rem] glass mb-6">
                <div className="w-12 h-12 rounded-full bg-brand-500 flex items-center justify-center border border-white/20 shadow-lg shadow-brand-500/20">
                  <User size={24} className="text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold truncate dark:text-white">{user.name}</p>
                  <p className="text-[10px] text-zinc-500 truncate uppercase tracking-widest">{user.email}</p>
                </div>
              </div>
              <button 
                onClick={() => setUser(null)}
                className="sidebar-item w-full text-red-500 hover:bg-red-500/10 dark:hover:bg-red-500/10 font-bold"
              >
                <LogOut size={20} />
                <span>Sign Out</span>
              </button>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-full relative overflow-hidden z-10">
        {/* Header */}
        <header className="h-20 glass border-b flex items-center justify-between px-8 z-10">
          <div className="flex items-center gap-6">
            <button 
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className="p-3 glass hover:bg-white/80 dark:hover:bg-white/10 rounded-2xl transition-all dark:text-white shadow-sm"
            >
              {isSidebarOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
            
            <div className="flex flex-col">
              <h2 className="font-display font-bold text-xl dark:text-white capitalize tracking-tight leading-none mb-1">{view}</h2>
              <div className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"></div>
                <span className="text-[10px] uppercase tracking-widest text-zinc-500 font-bold">System Online</span>
              </div>
            </div>
            
            {view === 'chat' && (
              <div className="flex items-center gap-1 ml-8 p-1 glass rounded-2xl border border-zinc-200 dark:border-white/10">
                {(Object.keys(PERSONAS) as Array<keyof typeof PERSONAS>).map((p) => (
                  <button
                    key={p}
                    onClick={() => setPersona(p)}
                    className={`px-4 py-2 rounded-xl text-[10px] uppercase tracking-widest font-black transition-all flex items-center gap-2 ${persona === p ? 'bg-brand-500 shadow-lg text-white' : 'text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300'}`}
                  >
                    {PERSONAS[p].icon}
                    {PERSONAS[p].name}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button 
              onClick={() => setIsDarkMode(!isDarkMode)}
              className="p-3 glass hover:bg-white/80 dark:hover:bg-white/10 rounded-2xl transition-all dark:text-white shadow-sm"
            >
              {isDarkMode ? <Sun size={20} /> : <Moon size={20} />}
            </button>
          </div>
        </header>

        {/* View Content */}
        <div className="flex-1 overflow-hidden relative">
          {view === 'chat' && (
            <div className="flex flex-col h-full">
              <div className="flex-1 overflow-y-auto p-8 space-y-8 scroll-smooth">
                {messages.length === 0 && (
                  <div className="h-full flex flex-col items-center justify-center text-center max-w-2xl mx-auto">
                    <motion.div 
                      initial={{ scale: 0.8, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="w-24 h-24 bg-zinc-100 dark:bg-white/5 rounded-[2.5rem] flex items-center justify-center mb-8 border border-white/10 shadow-2xl"
                    >
                      <Bot size={48} className="text-zinc-400 dark:text-white/20" />
                    </motion.div>
                    <motion.h3 
                      initial={{ y: 20, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      transition={{ delay: 0.2 }}
                      className="text-4xl font-display font-bold mb-4 dark:text-white tracking-tighter"
                    >
                      How can I help you today?
                    </motion.h3>
                    <motion.p 
                      initial={{ y: 20, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      transition={{ delay: 0.3 }}
                      className="text-zinc-500 dark:text-zinc-400 mb-12 text-lg font-medium"
                    >
                      Experience the rhythmic intelligence of AI Saxon. Select a persona above to begin our session.
                    </motion.p>
                    
                    <motion.div 
                      initial={{ y: 20, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      transition={{ delay: 0.4 }}
                      className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full"
                    >
                      {[
                        { icon: <Code size={20} />, title: "Code Architecture", desc: "Design complex systems" },
                        { icon: <Globe size={20} />, title: "Creative Writing", desc: "Craft rhythmic narratives" },
                        { icon: <Shield size={20} />, title: "Data Privacy", desc: "Secure your information" },
                        { icon: <Zap size={20} />, title: "Rapid Insights", desc: "Get instant analysis" }
                      ].map((item, i) => (
                        <button 
                          key={i}
                          onClick={() => setInput(`Tell me more about ${item.title}`)}
                          className="p-6 rounded-3xl border border-zinc-200 dark:border-white/5 glass-card hover:bg-white dark:hover:bg-white/5 transition-all text-left group shadow-sm hover:shadow-xl dark:hover:shadow-black/20"
                        >
                          <div className="flex items-center gap-4 mb-2">
                            <span className="p-2 rounded-xl bg-zinc-50 dark:bg-white/5 text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors">{item.icon}</span>
                            <span className="font-bold dark:text-white tracking-tight">{item.title}</span>
                          </div>
                          <p className="text-xs text-zinc-500 dark:text-zinc-400 font-medium">{item.desc}</p>
                        </button>
                      ))}
                    </motion.div>
                  </div>
                )}
                
                {messages.map((msg) => (
                  <motion.div 
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    key={msg.id} 
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div className={`max-w-[85%] flex gap-4 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                      <div className={`w-10 h-10 rounded-2xl flex-shrink-0 flex items-center justify-center shadow-lg ${msg.role === 'user' ? 'bg-brand-500 text-white' : 'bg-white dark:bg-white/10 text-zinc-600 dark:text-white border border-white/10'}`}>
                        {msg.role === 'user' ? <User size={20} /> : <Bot size={20} />}
                      </div>
                      <div className={`p-6 rounded-[2rem] ${msg.role === 'user' ? 'bg-brand-500 text-white rounded-tr-none shadow-2xl shadow-brand-500/20' : 'glass-card dark:text-white rounded-tl-none backdrop-blur-md'}`}>
                        {msg.mediaUrl && msg.mediaType === 'image' && (
                          <img src={msg.mediaUrl} alt="Media" className="rounded-xl mb-4 max-w-full h-auto shadow-lg" referrerPolicy="no-referrer" />
                        )}
                        {msg.mediaUrl && msg.mediaType === 'video' && (
                          <video src={msg.mediaUrl} controls className="rounded-xl mb-4 max-w-full h-auto shadow-lg" />
                        )}
                        <p className="text-base leading-relaxed whitespace-pre-wrap font-medium">{msg.content}</p>
                        <div className={`flex items-center gap-2 mt-4 opacity-30 font-black uppercase tracking-widest text-[9px] ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                          <span>{new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                          <div className="w-1 h-1 rounded-full bg-current"></div>
                          <span>{msg.role === 'user' ? 'Sent' : 'Received'}</span>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ))}
                
                {isLoading && (
                  <div className="flex justify-start">
                    <div className="flex gap-4">
                      <div className="w-10 h-10 rounded-2xl bg-white dark:bg-white/10 flex items-center justify-center animate-pulse border border-white/10 shadow-lg">
                        <Bot size={20} className="text-brand-500" />
                      </div>
                      <div className="p-6 rounded-[2rem] glass-card flex gap-1.5 items-center rounded-tl-none backdrop-blur-md">
                        <div className="w-2 h-2 bg-brand-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                        <div className="w-2 h-2 bg-brand-500 rounded-full animate-bounce" style={{ animationDelay: '200ms' }}></div>
                        <div className="w-2 h-2 bg-brand-500 rounded-full animate-bounce" style={{ animationDelay: '400ms' }}></div>
                      </div>
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Input Area */}
              <div className="p-8 border-t border-zinc-200 dark:border-white/5 glass-card relative z-20">
                {filePreview && (
                  <div className="max-w-5xl mx-auto mb-4 relative inline-block">
                    <img src={filePreview} alt="Preview" className="h-20 w-20 object-cover rounded-xl border-2 border-brand-500 shadow-lg" />
                    <button 
                      onClick={() => { setSelectedFile(null); setFilePreview(null); }}
                      className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 shadow-lg"
                    >
                      <X size={12} />
                    </button>
                  </div>
                )}
                
                <form onSubmit={handleSendMessage} className="max-w-5xl mx-auto flex gap-4 items-center">
                  <div className="flex gap-2">
                    <input 
                      type="file" 
                      id="file-upload" 
                      className="hidden" 
                      onChange={handleFileChange}
                      accept="image/*,application/pdf,text/*"
                    />
                    <label 
                      htmlFor="file-upload"
                      className="p-4 bg-zinc-100 dark:bg-white/5 rounded-2xl text-zinc-500 hover:text-brand-500 transition-all cursor-pointer border border-zinc-200 dark:border-white/10"
                    >
                      <FileUp size={20} />
                    </label>
                  </div>

                  <div className="relative flex-1 group">
                    <input 
                      type="text" 
                      placeholder="Ask AI Saxon anything..."
                      className="w-full pl-8 pr-16 py-5 rounded-[2rem] border border-zinc-200 dark:border-white/10 bg-white dark:bg-white/5 dark:text-white focus:ring-4 focus:ring-brand-500/10 dark:focus:ring-brand-500/10 outline-none shadow-2xl transition-all text-lg font-medium placeholder:text-zinc-400"
                      value={input}
                      onChange={e => setInput(e.target.value)}
                      disabled={isLoading}
                    />
                  </div>
                  
                  <button 
                    type="submit"
                    disabled={!input.trim() || isLoading}
                    className="p-5 bg-brand-500 text-white rounded-[2rem] flex items-center justify-center hover:opacity-90 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-2xl hover:scale-105 active:scale-95"
                  >
                    <Send size={24} />
                  </button>
                </form>
                <p className="text-center text-[9px] text-zinc-400 dark:text-zinc-500 mt-4 font-black uppercase tracking-[0.3em]">
                  AI Saxon • Intelligent Rhythmic Assistance • 2026
                </p>
              </div>
            </div>
          )}

          {view === 'dashboard' && (
            <div className="p-8 h-full overflow-y-auto">
              <div className="max-w-6xl mx-auto">
                <div className="mb-8">
                  <h1 className="text-3xl font-display font-bold dark:text-white">System Overview</h1>
                  <p className="text-zinc-500">Welcome back, {user.name}. Here's your activity summary.</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                  {[
                    { label: "Total Messages", value: messages.length, icon: <MessageSquare className="text-blue-500" /> },
                    { label: "AI Interactions", value: messages.filter(m => m.role === 'assistant').length, icon: <Bot className="text-purple-500" /> },
                    { label: "Account Status", value: "Premium", icon: <Zap className="text-amber-500" /> }
                  ].map((stat, i) => (
                    <div key={i} className="p-6 rounded-2xl glass-card shadow-sm">
                      <div className="flex items-center justify-between mb-4">
                        <div className="p-2 rounded-lg bg-zinc-100 dark:bg-white/5">{stat.icon}</div>
                        <span className="text-xs font-medium text-green-500 bg-green-50 dark:bg-green-900/20 px-2 py-1 rounded-full">+12%</span>
                      </div>
                      <p className="text-zinc-500 text-sm mb-1">{stat.label}</p>
                      <p className="text-2xl font-bold dark:text-white">{stat.value}</p>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="p-6 rounded-2xl glass shadow-sm">
                    <h3 className="font-display font-bold mb-4 dark:text-white">Recent Activity</h3>
                    <div className="space-y-4">
                      {messages.slice(-5).reverse().map((m, i) => (
                        <div key={i} className="flex items-center gap-4 p-3 rounded-xl hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors">
                          <div className={`w-2 h-2 rounded-full ${m.role === 'user' ? 'bg-blue-500' : 'bg-purple-500'}`}></div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate dark:text-white">{m.content}</p>
                            <p className="text-xs text-zinc-500">{new Date(m.timestamp).toLocaleString()}</p>
                          </div>
                        </div>
                      ))}
                      {messages.length === 0 && <p className="text-zinc-500 text-sm italic">No recent activity found.</p>}
                    </div>
                  </div>
                  <div className="p-6 rounded-2xl glass shadow-sm">
                    <h3 className="font-display font-bold mb-4 dark:text-white">System Capabilities</h3>
                    <div className="space-y-3">
                      {[
                        { name: "NLP Engine", status: "Optimal", color: "bg-green-500" },
                        { name: "Data Encryption", status: "Active", color: "bg-green-500" },
                        { name: "API Connectivity", status: "Connected", color: "bg-green-500" },
                        { name: "Neural Processing", status: "Idle", color: "bg-zinc-400" }
                      ].map((cap, i) => (
                        <div key={i} className="flex items-center justify-between p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900">
                          <span className="text-sm font-medium dark:text-white">{cap.name}</span>
                          <div className="flex items-center gap-2">
                            <div className={`w-2 h-2 rounded-full ${cap.color}`}></div>
                            <span className="text-xs text-zinc-500">{cap.status}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {view === 'settings' && (
            <div className="p-8 h-full overflow-y-auto">
              <div className="max-w-3xl mx-auto">
                <div className="mb-8">
                  <h1 className="text-3xl font-display font-bold dark:text-white">Settings</h1>
                  <p className="text-zinc-500">Manage your account and platform preferences.</p>
                </div>

                <div className="space-y-6">
                  <section className="p-6 rounded-2xl glass-card shadow-sm">
                    <h3 className="font-display font-bold mb-6 dark:text-white flex items-center gap-2">
                      <User size={20} className="text-brand-500" /> Profile Information
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-zinc-500 mb-1">Full Name</label>
                        <input type="text" readOnly value={user.name} className="w-full px-4 py-2 rounded-lg bg-zinc-100 dark:bg-white/5 dark:text-white outline-none" />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-zinc-500 mb-1">Email Address</label>
                        <input type="text" readOnly value={user.email} className="w-full px-4 py-2 rounded-lg bg-zinc-100 dark:bg-white/5 dark:text-white outline-none" />
                      </div>
                    </div>
                  </section>

                  <section className="p-6 rounded-2xl glass-card shadow-sm">
                    <h3 className="font-display font-bold mb-6 dark:text-white flex items-center gap-2">
                      <Zap size={20} className="text-brand-500" /> Preferences
                    </h3>
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-medium dark:text-white">Dark Mode</p>
                          <p className="text-xs text-zinc-500">Switch between light and dark themes</p>
                        </div>
                        <button 
                          onClick={() => setIsDarkMode(!isDarkMode)}
                          className={`w-12 h-6 rounded-full transition-colors relative ${isDarkMode ? 'bg-zinc-100' : 'bg-zinc-900'}`}
                        >
                          <div className={`absolute top-1 w-4 h-4 rounded-full transition-all ${isDarkMode ? 'right-1 bg-zinc-900' : 'left-1 bg-white'}`}></div>
                        </button>
                      </div>
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-medium dark:text-white">Context Retention</p>
                          <p className="text-xs text-zinc-500">Allow AI to remember previous conversations</p>
                        </div>
                        <div className="w-12 h-6 rounded-full bg-green-500 relative">
                          <div className="absolute top-1 right-1 w-4 h-4 rounded-full bg-white"></div>
                        </div>
                      </div>
                    </div>
                  </section>

                  <section className="p-6 rounded-2xl glass-card shadow-sm border border-red-200/50 dark:border-red-900/20">
                    <h3 className="font-display font-bold mb-4 text-red-500 flex items-center gap-2">
                      <Shield size={20} /> Danger Zone
                    </h3>
                    <p className="text-sm text-zinc-500 mb-4">Once you delete your account, there is no going back. Please be certain.</p>
                    <button className="px-4 py-2 bg-red-500 text-white rounded-lg text-sm font-medium hover:bg-red-600 transition-colors">
                      Delete Account
                    </button>
                  </section>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
