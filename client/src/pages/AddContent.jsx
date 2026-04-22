import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2, Save } from 'lucide-react';

const API = '/api';

export default function AddContent() {
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [content, setContent] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!title.trim()) return;
    setSaving(true);
    try {
      await fetch(`${API}/content`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, subject, content, notes: content }),
      });
      navigate('/app');
    } catch (e) {
      window.vectorToast?.({ variant: 'error', title: 'Save failed', message: 'Failed to save.' });
    }
    setSaving(false);
  };

  return (
    <div className="pb-20 p-4">
      <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-gray-400 mb-4">
        <ArrowLeft size={18} /> Back
      </button>
      <h1 className="text-lg font-bold mb-4">Add Content</h1>
      <div className="space-y-3">
        <input type="text" value={title} onChange={e => setTitle(e.target.value)}
          placeholder="Topic title" className="w-full px-4 py-3 bg-cockpit-card border border-cockpit-border rounded-xl text-sm outline-none" />
        <input type="text" value={subject} onChange={e => setSubject(e.target.value)}
          placeholder="Subject" className="w-full px-4 py-3 bg-cockpit-card border border-cockpit-border rounded-xl text-sm outline-none" />
        <textarea value={content} onChange={e => setContent(e.target.value)} rows={10}
          placeholder="Study content (markdown supported)..." className="w-full px-4 py-3 bg-cockpit-card border border-cockpit-border rounded-xl text-sm outline-none font-mono" />
        <button onClick={handleSave} disabled={saving || !title.trim()}
          className="w-full py-3 bg-aviation-600 rounded-xl font-semibold flex items-center justify-center gap-2 disabled:opacity-50">
          <Save size={16} /> {saving ? 'Saving...' : 'Save'}
        </button>
      </div>
    </div>
  );
}
