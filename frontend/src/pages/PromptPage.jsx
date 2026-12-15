import React, { useState, useRef, useEffect } from 'react';
import { executePrompt, getPromptDashboard } from '../services/api';
import { Send, Bot, User, BarChart3, Download, Upload, Database, Loader2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';

const EXAMPLE_PROMPTS = [
  'Show me all products in the Running category',
  'What are the top 5 products by revenue in the last 30 days?',
  'List all inventory with quantity below 20',
  'Show me total revenue by channel',
  'Update inventory for SKU NK-AF1-WHT-10 size 10 to 50 units',
  'Generate a sales dashboard for the last 30 days',
  'Download the inventory as Excel',
  'What products are out of stock?',
  'Show me sales from the online channel this month',
  'Add a new product: SKU TEST-001, name Test Shoe, price $99.99'
];

function Message({ msg }) {
  const isUser = msg.role === 'user';
  return (
    <div className={`flex gap-3 ${isUser ? 'flex-row-reverse' : ''}`}>
      <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${isUser ? 'bg-black' : 'bg-orange-500'}`}>
        {isUser ? <User size={14} className="text-white" /> : <Bot size={14} className="text-white" />}
      </div>
      <div className={`max-w-2xl rounded-xl px-4 py-3 ${isUser ? 'bg-black text-white' : 'bg-white border border-gray-100 shadow-sm'}`}>
        {msg.role === 'assistant' ? (
          <AssistantContent content={msg.content} />
        ) : (
          <p className="text-sm">{msg.content}</p>
        )}
      </div>
    </div>
  );
}

function AssistantContent({ content }) {
  if (!content) return <p className="text-sm text-gray-500">...</p>;

  if (content.type === 'data' && Array.isArray(content.data)) {
    const rows = content.data;
    if (!rows.length) return <div><p className="text-sm text-gray-500 mb-2">{content.explanation}</p><p className="text-sm">No results found.</p></div>;
    const keys = Object.keys(rows[0]);
    return (
      <div>
        <p className="text-sm text-gray-600 mb-3">{content.explanation}</p>
        <div className="overflow-x-auto rounded-lg border border-gray-100">
          <table className="text-xs w-full">
            <thead className="bg-gray-50"><tr>{keys.map(k => <th key={k} className="px-3 py-2 text-left font-medium text-gray-500">{k}</th>)}</tr></thead>
            <tbody className="divide-y divide-gray-50">
              {rows.slice(0, 20).map((row, i) => (
                <tr key={i}>{keys.map(k => <td key={k} className="px-3 py-2 text-gray-700">{String(row[k] ?? '—')}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
        {rows.length > 20 && <p className="text-xs text-gray-400 mt-2">Showing 20 of {rows.length} rows</p>}
      </div>
    );
  }

  if (content.type === 'dashboard') {
    return (
      <div>
        <p className="text-sm font-medium mb-2 flex items-center gap-2"><BarChart3 size={16} />Dashboard Request</p>
        <p className="text-sm text-gray-600">{content.explanation}</p>
        <p className="text-xs text-gray-400 mt-1">Navigate to Dashboard to view charts, or the results will show inline.</p>
      </div>
    );
  }

  if (content.type === 'excel_download') {
    return (
      <div className="flex items-center gap-2">
        <Download size={16} className="text-green-600" />
        <p className="text-sm">{content.explanation} — Use the Excel Tools page to download.</p>
      </div>
    );
  }

  if (content.type === 'mutation') {
    return (
      <div>
        <p className="text-sm text-green-700 font-medium">✓ {content.explanation}</p>
        {content.sql && <code className="text-xs text-gray-400 block mt-1 font-mono">{content.sql}</code>}
      </div>
    );
  }

  if (content.type === 'error') {
    return <p className="text-sm text-red-600">{content.message}</p>;
  }

  if (typeof content === 'string') return <p className="text-sm">{content}</p>;

  return <pre className="text-xs overflow-x-auto">{JSON.stringify(content, null, 2)}</pre>;
}

export default function PromptPage() {
  const [messages, setMessages] = useState([
    { role: 'assistant', content: { type: 'text', message: 'Hi! I\'m your Nike IMS AI assistant. Ask me to query inventory, run CRUD operations, generate dashboards, or handle Excel exports — all in plain English.' }, id: 0 }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  const send = async (text) => {
    const prompt = text || input.trim();
    if (!prompt || loading) return;
    setInput('');
    setMessages(m => [...m, { role: 'user', content: prompt, id: Date.now() }]);
    setLoading(true);

    try {
      const { data } = await executePrompt(prompt);
      setMessages(m => [...m, { role: 'assistant', content: data, id: Date.now() + 1 }]);
    } catch (err) {
      const errMsg = err.response?.data?.error || 'Something went wrong';
      setMessages(m => [...m, { role: 'assistant', content: { type: 'error', message: errMsg }, id: Date.now() + 1 }]);
      toast.error(errMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-7rem)]">
      <div className="mb-4">
        <h1 className="text-2xl font-bold">AI Prompt Interface</h1>
        <p className="text-gray-500 text-sm">Run CRUD, analytics, and Excel operations using plain English</p>
      </div>

      {/* Example prompts */}
      <div className="flex gap-2 flex-wrap mb-4">
        {EXAMPLE_PROMPTS.slice(0, 5).map((p, i) => (
          <button key={i} onClick={() => send(p)} className="text-xs bg-gray-100 hover:bg-gray-200 rounded-full px-3 py-1.5 text-gray-600 transition-colors">
            {p}
          </button>
        ))}
      </div>

      {/* Chat */}
      <div className="flex-1 bg-gray-50 rounded-xl border border-gray-100 overflow-y-auto p-4 space-y-4">
        {messages.map(msg => <Message key={msg.id} msg={msg} />)}
        {loading && (
          <div className="flex gap-3">
            <div className="w-8 h-8 rounded-full bg-orange-500 flex items-center justify-center flex-shrink-0">
              <Bot size={14} className="text-white" />
            </div>
            <div className="bg-white border border-gray-100 rounded-xl px-4 py-3">
              <Loader2 size={16} className="animate-spin text-gray-400" />
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="flex gap-2 mt-4">
        <input
          className="input flex-1"
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && !e.shiftKey && send()}
          placeholder="Ask anything: 'Show low stock items', 'What's our revenue this month?', 'Update inventory for Air Force 1'..."
          disabled={loading}
        />
        <button onClick={() => send()} disabled={loading || !input.trim()} className="btn-primary flex items-center gap-2 px-5">
          {loading ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
          Send
        </button>
      </div>
    </div>
  );
}
