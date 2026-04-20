import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Brain, FileText, BarChart3, TrendingUp, Award } from 'lucide-react';

const API = '/api';

export default function Home() {
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [topics, setTopics] = useState([]);

  useEffect(() => {
    fetch(`${API}/performance/stats`).then(r => r.json()).then(setStats).catch(() => {});
    fetch(`${API}/content`).then(r => r.json()).then(setTopics).catch(() => {});
  }, []);

  const quickActions = [
    { label: 'Generate Notes', desc: 'AI-powered study material', icon: Brain, path: '/study', color: 'bg-indigo-500' },
    { label: 'Take Quiz', desc: 'Test your knowledge', icon: FileText, path: '/quiz', color: 'bg-emerald-500' },
    { label: 'View Library', desc: 'Your uploaded PDFs', icon: BookOpen, path: '/library', color: 'bg-amber-500' },
    { label: 'Performance', desc: 'Track your progress', icon: BarChart3, path: '/performance', color: 'bg-rose-500' },
  ];

  return (
    <div className="space-y-8">
      {/* Hero */}
      <div className="bg-gradient-to-r from-indigo-600 to-purple-600 rounded-2xl p-8 text-white">
        <h1 className="text-3xl font-bold mb-2">Welcome to StudyHub</h1>
        <p className="text-indigo-100 text-lg">Your AI-powered study companion for exam preparation</p>
      </div>

      {/* Stats */}
      {stats && stats.totalQuizzes > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard icon={FileText} label="Quizzes Taken" value={stats.totalQuizzes} />
          <StatCard icon={Award} label="Correct Answers" value={stats.correctAnswers} />
          <StatCard icon={TrendingUp} label="Study Streak" value={`${stats.currentStreak} days`} />
          <StatCard icon={Brain} label="Topics Studied" value={stats.topicsStudied} />
        </div>
      )}

      {/* Quick Actions */}
      <div>
        <h2 className="text-xl font-bold mb-4">Quick Actions</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {quickActions.map(({ label, desc, icon: Icon, path, color }) => (
            <button
              key={path}
              onClick={() => navigate(path)}
              className="bg-white rounded-xl p-5 shadow-sm hover:shadow-md transition-all text-left border border-gray-100"
            >
              <div className={`${color} w-10 h-10 rounded-lg flex items-center justify-center text-white mb-3`}>
                <Icon size={20} />
              </div>
              <h3 className="font-semibold text-gray-900">{label}</h3>
              <p className="text-sm text-gray-500 mt-1">{desc}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Saved Topics */}
      {topics.length > 0 && (
        <div>
          <h2 className="text-xl font-bold mb-4">Your Topics</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {topics.slice(0, 6).map(topic => (
              <div
                key={topic.id}
                onClick={() => navigate(`/study?topicId=${topic.id}`)}
                className="bg-white rounded-lg p-4 shadow-sm hover:shadow-md transition-all cursor-pointer border border-gray-100"
              >
                <h3 className="font-semibold">{topic.title}</h3>
                <p className="text-sm text-gray-500">{topic.subject}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ icon: Icon, label, value }) {
  return (
    <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-100">
      <Icon size={20} className="text-indigo-500 mb-2" />
      <p className="text-2xl font-bold">{value}</p>
      <p className="text-sm text-gray-500">{label}</p>
    </div>
  );
}
