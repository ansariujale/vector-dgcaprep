import { Link, useLocation } from 'react-router-dom';
import { Home, Target, MessageCircle, Layers, User } from 'lucide-react';

const tabs = [
  { to: '/app', icon: Home, label: 'Feed' },
  { to: '/exam', icon: Target, label: 'Exam' },
  { to: '/chat', icon: MessageCircle, label: 'Ask' },
  { to: '/flashcards', icon: Layers, label: 'Cards' },
  { to: '/profile', icon: User, label: 'Profile' },
];

export default function BottomNav() {
  const { pathname } = useLocation();

  return (
    <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-lg bg-cockpit-panel/95 backdrop-blur-lg border-t border-cockpit-border z-50 lg:hidden">
      <div className="flex items-center justify-around h-16">
        {tabs.map(({ to, icon: Icon, label }) => {
          const active = pathname === to;
          return (
            <Link
              key={to}
              to={to}
              className={`flex flex-col items-center gap-0.5 px-3 py-1 transition-colors ${
                active ? 'text-cockpit-glow' : 'text-gray-500'
              }`}
            >
              <Icon size={22} strokeWidth={active ? 2.5 : 1.5} />
              <span className="text-[10px] font-medium">{label}</span>
              {active && <div className="w-1 h-1 rounded-full bg-cockpit-glow mt-0.5" />}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
