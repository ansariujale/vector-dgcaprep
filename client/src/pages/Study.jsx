import { useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import { Loader2, BookOpen, FileText, Brain, Sparkles } from 'lucide-react';

const API = '/api';

export default function Study() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [topic, setTopic] = useState('');
  const [subject, setSubject] = useState('');
  const [content, setContent] = useState('');
  const [notes, setNotes] = useState('');
  const [explanation, setExplanation] = useState('');
  const [loading, setLoading] = useState({ content: false, notes: false, explain: false });
  const [activeTab, setActiveTab] = useState('content');

  const generateContent = async () => {
    if (!topic.trim()) return;
    setLoading(l => ({ ...l, content: true }));
    try {
      const res = await fetch(`${API}/generate/content`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, subject }),
      });
      const data = await res.json();
      if (data.content) setContent(data.content);
      else window.vectorToast?.({ variant: 'error', title: 'Generate failed', message: data.error || 'Failed to generate.' });
    } catch (e) {
      window.vectorToast?.({ variant: 'error', title: 'Request failed', message: 'Error connecting to server.' });
    }
    setLoading(l => ({ ...l, content: false }));
  };

  const generateNotes = async () => {
    if (!topic.trim()) return;
    setLoading(l => ({ ...l, notes: true }));
    try {
      const res = await fetch(`${API}/generate/notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, subject, content }),
      });
      const data = await res.json();
      if (data.notes) setNotes(data.notes);
    } catch (e) {
      window.vectorToast?.({ variant: 'error', title: 'Request failed', message: 'Error connecting to server.' });
    }
    setLoading(l => ({ ...l, notes: false }));
  };

  const generateExplanation = async () => {
    if (!topic.trim()) return;
    setLoading(l => ({ ...l, explain: true }));
    try {
      const res = await fetch(`${API}/generate/explain`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, subject }),
      });
      const data = await res.json();
      if (data.explanation) setExplanation(data.explanation);
    } catch (e) {
      window.vectorToast?.({ variant: 'error', title: 'Request failed', message: 'Error connecting to server.' });
    }
    setLoading(l => ({ ...l, explain: false }));
  };

  const saveContent = async () => {
    try {
      await fetch(`${API}/content`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: topic, subject, content, notes }),
      });
      window.vectorToast?.({ variant: 'success', title: 'Saved', message: 'Content saved successfully.' });
    } catch (e) {
      window.vectorToast?.({ variant: 'error', title: 'Save failed', message: 'Error saving content.' });
    }
  };

  const goToQuiz = () => {
    navigate(`/quiz?topic=${encodeURIComponent(topic)}&subject=${encodeURIComponent(subject)}&content=${encodeURIComponent(content.slice(0, 2000))}`);
  };

  const tabs = [
    { id: 'content', label: 'Full Content', icon: BookOpen },
    { id: 'notes', label: 'Short Notes', icon: FileText },
    { id: 'explain', label: 'Explanation', icon: Brain },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Study Mode</h1>

      {/* Input Section */}
      <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">Topic</label>
            <input
              type="text"
              value={topic}
              onChange={e => setTopic(e.target.value)}
              placeholder="e.g., Bernoulli's Principle, Aircraft Instruments..."
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Subject</label>
            <input
              type="text"
              value={subject}
              onChange={e => setSubject(e.target.value)}
              placeholder="e.g., Navigation, Meteorology..."
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-3 mt-4">
          <button
            onClick={generateContent}
            disabled={loading.content || !topic.trim()}
            className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 font-medium"
          >
            {loading.content ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
            Generate Content
          </button>
          <button
            onClick={generateNotes}
            disabled={loading.notes || !topic.trim()}
            className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50 font-medium"
          >
            {loading.notes ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />}
            Generate Notes
          </button>
          <button
            onClick={generateExplanation}
            disabled={loading.explain || !topic.trim()}
            className="flex items-center gap-2 px-5 py-2.5 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 font-medium"
          >
            {loading.explain ? <Loader2 size={16} className="animate-spin" /> : <Brain size={16} />}
            Explain Topic
          </button>
          {content && (
            <>
              <button onClick={saveContent} className="px-5 py-2.5 bg-gray-600 text-white rounded-lg hover:bg-gray-700 font-medium">
                Save
              </button>
              <button onClick={goToQuiz} className="px-5 py-2.5 bg-amber-600 text-white rounded-lg hover:bg-amber-700 font-medium">
                Take Quiz
              </button>
            </>
          )}
        </div>
      </div>

      {/* Content Tabs */}
      {(content || notes || explanation) && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100">
          <div className="flex border-b">
            {tabs.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`flex items-center gap-2 px-5 py-3 text-sm font-medium border-b-2 transition-colors ${
                  activeTab === id
                    ? 'border-indigo-600 text-indigo-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              >
                <Icon size={16} />
                {label}
              </button>
            ))}
          </div>
          <div className="p-6 markdown-content max-h-[70vh] overflow-y-auto">
            {activeTab === 'content' && content && <ReactMarkdown>{content}</ReactMarkdown>}
            {activeTab === 'notes' && notes && <ReactMarkdown>{notes}</ReactMarkdown>}
            {activeTab === 'explain' && explanation && <ReactMarkdown>{explanation}</ReactMarkdown>}
            {activeTab === 'content' && !content && <p className="text-gray-400">Click "Generate Content" to get started.</p>}
            {activeTab === 'notes' && !notes && <p className="text-gray-400">Click "Generate Notes" to create revision notes.</p>}
            {activeTab === 'explain' && !explanation && <p className="text-gray-400">Click "Explain Topic" for a detailed explanation.</p>}
          </div>
        </div>
      )}
    </div>
  );
}
