import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export default function StudyCard() {
  const navigate = useNavigate();
  return (
    <div className="pb-20 p-4">
      <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-gray-400 mb-4">
        <ArrowLeft size={18} /> Back
      </button>
      <p className="text-gray-500">Study card detail view</p>
    </div>
  );
}
