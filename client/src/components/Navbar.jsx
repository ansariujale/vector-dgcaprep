import { Link, useLocation } from 'react-router-dom';
import { BookOpen, Brain, FileText, BarChart3, Plus, RotateCcw } from 'lucide-react';

const links = [
  { to: '/', label: 'Home', icon: BookOpen },
  { to: '/study', label: 'Study', icon: Brain },
  { to: '/quiz', label: 'Quiz', icon: FileText },
  { to: '/library', label: 'Library', icon: FileText },
  { to: '/performance', label: 'Performance', icon: BarChart3 },
  { to: '/revision', label: 'Revision', icon: RotateCcw },
  { to: '/add', label: 'Add Content', icon: Plus },
];

export default function Navbar() {
  const location = useLocation();

  return (
    <nav className="bg-indigo-700 text-white shadow-lg sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          <Link to="/" className="flex items-center gap-2 font-bold text-xl">
            <BookOpen size={28} />
            StudyHub
          </Link>
          <div className="flex items-center gap-1">
            {links.map(({ to, label, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  location.pathname === to
                    ? 'bg-indigo-800 text-white'
                    : 'text-indigo-100 hover:bg-indigo-600'
                }`}
              >
                <Icon size={16} />
                {label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </nav>
  );
}
