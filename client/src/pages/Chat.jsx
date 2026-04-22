import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import {
  Send, Loader2, BookOpen, Trash2, Plus, ChevronDown, Bot, User,
  MessageCircle, Sparkles, Database, AlertTriangle
} from 'lucide-react';

const API = '/api';

const QUICK_QUESTIONS = [
  "Explain Ohm's Law",
  "What is Bernoulli's principle?",
  "Difference between turbojet and turbofan",
  "What is CAR 66?",
  "Explain NDT methods",
  "What is EWIS?",
];

export default function Chat() {
  const navigate = useNavigate();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [sessionId, setSessionId] = useState(() => localStorage.getItem('chatSessionId') || '');
  const [modules, setModules] = useState([]);
  const [selectedModule, setSelectedModule] = useState('');
  const [showModuleSelect, setShowModuleSelect] = useState(false);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  // Load modules list
  useEffect(() => {
    fetch(`${API}/pdf-merge/modules`).then(r => r.json()).then(d => setModules(Array.isArray(d) ? d : [])).catch(() => {});
  }, []);

  // Load chat history if session exists
  useEffect(() => {
    if (sessionId) {
      fetch(`${API}/chat/history/${sessionId}`)
        .then(r => r.json())
        .then(msgs => {
          const safeMsgs = Array.isArray(msgs) ? msgs : [];
          if (safeMsgs.length > 0) {
            setMessages(safeMsgs.map(m => ({
              id: m.id,
              role: m.role,
              content: m.content,
              references: m.references_json || '',
              isError: false,
              time: new Date(m.created_at).toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit' }),
            })));
            if (safeMsgs[0].module_id) setSelectedModule(safeMsgs[0].module_id);
          }
        })
        .catch(() => {});
    }
  }, [sessionId]);

  // Auto-scroll
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async (text) => {
    const msg = (text || input).trim();
    if (!msg || loading) return;

    const userMsg = {
      id: Date.now(),
      role: 'user',
      content: msg,
      time: new Date().toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit' }),
    };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch(`${API}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: msg,
          sessionId: sessionId || undefined,
          moduleId: selectedModule || undefined,
        }),
      });
      const data = await res.json();

      if (data.error) {
        setMessages(prev => [...prev, {
          id: Date.now() + 1,
          role: 'assistant',
          content: String(data.error),
          isError: true,
          time: new Date().toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit' }),
        }]);
      } else {
        // Save sessionId
        if (data.sessionId && data.sessionId !== sessionId) {
          setSessionId(data.sessionId);
          localStorage.setItem('chatSessionId', data.sessionId);
        }

        setMessages(prev => [...prev, {
          id: Date.now() + 1,
          role: 'assistant',
          content: data.reply,
          references: data.references || '',
          isError: false,
          time: new Date().toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit' }),
        }]);
      }
    } catch {
      setMessages(prev => [...prev, {
        id: Date.now() + 1,
        role: 'assistant',
        content: 'Could not connect to server. Make sure the backend is running.',
        isError: true,
        time: new Date().toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit' }),
      }]);
    }

    setLoading(false);
    inputRef.current?.focus();
  };

  const startNewChat = () => {
    const newId = crypto.randomUUID();
    setSessionId(newId);
    localStorage.setItem('chatSessionId', newId);
    setMessages([]);
    setSelectedModule('');
  };

  const clearChat = async () => {
    if (!sessionId) return;
    await fetch(`${API}/chat/history/${sessionId}`, { method: 'DELETE' }).catch(() => {});
    setMessages([]);
  };

  const selectedModuleInfo = modules.find(m => m.id === selectedModule);

  return (
    <div className="flex flex-col h-screen max-h-screen lg:h-[calc(100vh-80px)] lg:max-h-[calc(100vh-80px)] overflow-hidden">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-cockpit-dark/95 backdrop-blur-lg border-b border-cockpit-border px-4 py-3 shrink-0 lg:hidden">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-aviation-500 to-cockpit-glow flex items-center justify-center">
              <Bot size={16} />
            </div>
            <div>
              <h1 className="text-sm font-bold">Study Assistant</h1>
              <p className="text-[10px] text-gray-500">Answers from reference books only</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button onClick={() => navigate('/rag-setup')} className="p-2 text-gray-400 hover:text-cockpit-glow" title="RAG Setup">
              <Database size={16} />
            </button>
            <button onClick={startNewChat} className="p-2 text-gray-400 hover:text-white" title="New chat">
              <Plus size={16} />
            </button>
            <button onClick={clearChat} className="p-2 text-gray-400 hover:text-red-400" title="Clear chat">
              <Trash2 size={14} />
            </button>
          </div>
        </div>

        {/* Module selector */}
        <button
          onClick={() => setShowModuleSelect(!showModuleSelect)}
          className="w-full flex items-center justify-between px-3 py-2 bg-cockpit-card border border-cockpit-border rounded-xl text-xs"
        >
          <span className="flex items-center gap-1.5">
            <BookOpen size={12} className="text-aviation-300" />
            {selectedModuleInfo
              ? <span className="text-aviation-200">{selectedModuleInfo.label}</span>
              : <span className="text-gray-500">Select module for book-specific answers...</span>
            }
          </span>
          <ChevronDown size={12} className={`text-gray-500 transition-transform ${showModuleSelect ? 'rotate-180' : ''}`} />
        </button>

        {showModuleSelect && (
          <div className="mt-1 bg-cockpit-card border border-cockpit-border rounded-xl max-h-48 overflow-y-auto">
            <button
              onClick={() => { setSelectedModule(''); setShowModuleSelect(false); }}
              className={`w-full text-left px-3 py-2 text-xs hover:bg-cockpit-panel ${!selectedModule ? 'text-aviation-300' : 'text-gray-400'}`}
            >
              All modules (general)
            </button>
            {modules.map(m => (
              <button
                key={m.id}
                onClick={() => { setSelectedModule(m.id); setShowModuleSelect(false); }}
                className={`w-full text-left px-3 py-2 text-xs hover:bg-cockpit-panel border-t border-cockpit-border/50 ${selectedModule === m.id ? 'text-aviation-300' : 'text-gray-300'}`}
              >
                {m.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 pb-4">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center py-8">
            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-aviation-500/20 to-cockpit-glow/20 flex items-center justify-center mb-4">
              <MessageCircle size={28} className="text-aviation-300" />
            </div>
            <div className="text-base font-bold mb-1 text-gray-200 leading-tight">Ask Your Doubts</div>
            <p className="text-xs text-gray-500 text-center px-8 mb-5">
              Get answers based on your reference books — Jeppesen, EASA textbooks, AC 43.13 & more
            </p>

            {/* Quick questions */}
            <div className="w-full max-w-3xl mx-auto space-y-1.5">
              <p className="text-[10px] text-gray-600 uppercase font-bold text-center">Try asking:</p>
              <div className="flex flex-wrap justify-center gap-1.5">
                {QUICK_QUESTIONS.map(q => (
                  <button
                    key={q}
                    onClick={() => sendMessage(q)}
                    className="px-3 py-1.5 bg-cockpit-card border border-cockpit-border rounded-full text-xs text-gray-300 hover:border-aviation-500 hover:text-aviation-300 transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {messages.map(msg => (
          <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[85%] ${msg.role === 'user' ? 'order-1' : 'order-1'}`}>
              {/* Avatar + bubble */}
              <div className={`flex items-end gap-2 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                <div className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 text-[10px] ${
                  msg.role === 'user'
                    ? 'bg-aviation-600'
                    : 'bg-gradient-to-br from-aviation-500 to-cockpit-glow'
                }`}>
                  {msg.role === 'user' ? <User size={12} /> : <Bot size={12} />}
                </div>

                <div className={`rounded-2xl px-3.5 py-2.5 ${
                  msg.role === 'user'
                    ? 'bg-aviation-600 rounded-br-sm'
                    : 'bg-cockpit-card border border-cockpit-border rounded-bl-sm'
                }`}>
                  {msg.role === 'user' ? (
                    <p className="text-xs leading-relaxed">{msg.content}</p>
                  ) : (
                    msg.isError ? (
                      <div className="flex items-start gap-2 text-xs text-red-300">
                        <AlertTriangle size={14} className="shrink-0 mt-0.5 text-red-400" />
                        <p className="leading-relaxed">{msg.content}</p>
                      </div>
                    ) : (
                      <div className="card-content text-xs leading-relaxed [&_p]:mb-1.5 [&_h1]:text-sm [&_h1]:font-bold [&_h1]:mb-1 [&_h2]:text-xs [&_h2]:font-bold [&_h2]:mb-1 [&_h3]:text-xs [&_h3]:font-semibold [&_h3]:mb-1 [&_ul]:ml-3 [&_ol]:ml-3 [&_li]:mb-0.5 [&_code]:bg-cockpit-panel [&_code]:px-1 [&_code]:rounded [&_pre]:bg-cockpit-panel [&_pre]:p-2 [&_pre]:rounded-lg [&_pre]:overflow-x-auto [&_strong]:text-aviation-200">
                        <ReactMarkdown>{msg.content}</ReactMarkdown>
                      </div>
                    )
                  )}
                </div>
              </div>

              {/* Reference citation for bot messages */}
              {msg.role === 'assistant' && msg.references && !msg.isError && (
                <div className="flex items-center gap-1 ml-8 mt-1">
                  <BookOpen size={10} className="text-aviation-400" />
                  <span className="text-[10px] text-aviation-300/70">{msg.references}</span>
                </div>
              )}

              {/* Timestamp */}
              <p className={`text-[9px] text-gray-600 mt-0.5 ${msg.role === 'user' ? 'text-right mr-8' : 'ml-8'}`}>
                {msg.time}
              </p>
            </div>
          </div>
        ))}

        {/* Typing indicator */}
        {loading && (
          <div className="flex justify-start">
            <div className="flex items-end gap-2">
              <div className="w-6 h-6 rounded-full bg-gradient-to-br from-aviation-500 to-cockpit-glow flex items-center justify-center shrink-0">
                <Bot size={12} />
              </div>
              <div className="bg-cockpit-card border border-cockpit-border rounded-2xl rounded-bl-sm px-4 py-3">
                <div className="flex items-center gap-1">
                  <div className="w-1.5 h-1.5 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                  <div className="w-1.5 h-1.5 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                  <div className="w-1.5 h-1.5 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input bar */}
      <div className="shrink-0 border-t border-cockpit-border bg-cockpit-dark/95 backdrop-blur-lg px-3 py-2 pb-20 lg:pb-2">
        <div className="flex items-start gap-2">
          <div className="flex-1 relative">
            <textarea
              ref={inputRef}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage();
                }
              }}
              placeholder="Ask your doubt..."
              rows={1}
              className="w-full px-4 py-2.5 bg-cockpit-card border border-cockpit-border rounded-2xl text-sm outline-none resize-none max-h-24 focus:border-aviation-500"
              style={{ minHeight: '44px' }}
            />
          </div>
          <button
            type="button"
            onClick={clearChat}
            disabled={loading || messages.length === 0}
            className="shrink-0 w-11 h-11 bg-cockpit-card border border-cockpit-border rounded-full flex items-center justify-center disabled:opacity-40 hover:border-red-500/40 hover:text-red-300 transition-colors"
            title="Clear chat"
          >
            <Trash2 size={16} />
          </button>
          <button
            onClick={() => sendMessage()}
            disabled={loading || !input.trim()}
            className="shrink-0 w-11 h-11 bg-aviation-600 rounded-full flex items-center justify-center disabled:opacity-40 hover:bg-aviation-500 transition-colors"
          >
            {loading ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
          </button>
        </div>
      </div>
    </div>
  );
}
