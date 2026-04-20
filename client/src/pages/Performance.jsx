import { useState, useEffect } from 'react';
import { BarChart3, TrendingDown, TrendingUp, Award, Target, Loader2 } from 'lucide-react';

const API = '/api';

export default function Performance() {
  const [data, setData] = useState(null);
  const [weakAreas, setWeakAreas] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch(`${API}/performance`).then(r => r.json()),
      fetch(`${API}/performance/weak-areas`).then(r => r.json()),
    ]).then(([perfData, weak]) => {
      setData(perfData);
      setWeakAreas(weak);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="text-center py-12"><Loader2 size={32} className="animate-spin mx-auto text-indigo-500" /></div>;
  }

  if (!data || data.totalQuizzes === 0) {
    return (
      <div className="text-center py-16">
        <BarChart3 size={48} className="mx-auto mb-4 text-gray-300" />
        <h2 className="text-xl font-bold text-gray-400">No Data Yet</h2>
        <p className="text-gray-400 mt-1">Take some quizzes to see your performance analytics.</p>
      </div>
    );
  }

  const topicEntries = Object.entries(data.topicBreakdown).sort((a, b) => b[1].average - a[1].average);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Performance Dashboard</h1>

      {/* Overview Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card icon={Target} label="Total Quizzes" value={data.totalQuizzes} color="text-indigo-500" />
        <Card icon={Award} label="Average Score" value={`${data.averageScore}%`}
          color={data.averageScore >= 70 ? 'text-green-500' : 'text-red-500'} />
        <Card icon={TrendingUp} label="Strong Topics" value={data.strongAreas.length} color="text-emerald-500" />
        <Card icon={TrendingDown} label="Weak Topics" value={data.weakAreas.length} color="text-rose-500" />
      </div>

      {/* Topic Performance */}
      <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
        <h2 className="font-bold text-lg mb-4">Topic-wise Performance</h2>
        <div className="space-y-3">
          {topicEntries.map(([topic, info]) => (
            <div key={topic} className="flex items-center gap-4">
              <div className="w-40 truncate text-sm font-medium">{topic}</div>
              <div className="flex-1">
                <div className="w-full bg-gray-100 rounded-full h-4 relative">
                  <div
                    className={`h-4 rounded-full transition-all ${
                      info.average >= 80 ? 'bg-green-500' :
                      info.average >= 60 ? 'bg-yellow-500' : 'bg-red-500'
                    }`}
                    style={{ width: `${info.average}%` }}
                  />
                </div>
              </div>
              <div className="w-16 text-right text-sm font-bold">{info.average}%</div>
              <div className="w-20 text-right text-xs text-gray-500">
                {info.attempts} {info.attempts === 1 ? 'attempt' : 'attempts'}
              </div>
              {info.trend !== 0 && (
                <div className={`text-xs font-medium ${info.trend > 0 ? 'text-green-500' : 'text-red-500'}`}>
                  {info.trend > 0 ? '+' : ''}{info.trend}%
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Weak Areas */}
      {weakAreas.length > 0 && (
        <div className="bg-white rounded-xl p-6 shadow-sm border border-red-100">
          <h2 className="font-bold text-lg mb-4 text-red-700">Weak Areas - Focus Here</h2>
          <div className="space-y-3">
            {weakAreas.map(area => (
              <div key={area.topic} className="border border-red-100 rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-semibold">{area.topic}</h3>
                  <span className="text-sm font-bold text-red-600">{area.averageScore}% avg</span>
                </div>
                <p className="text-sm text-gray-500">
                  {area.attempts} attempts &middot; {area.totalMistakes} total mistakes
                </p>
                {area.recentMistakes.length > 0 && (
                  <div className="mt-2 space-y-1">
                    <p className="text-xs font-medium text-gray-500">Recent mistakes:</p>
                    {area.recentMistakes.map((m, i) => (
                      <p key={i} className="text-xs text-gray-600 bg-red-50 px-2 py-1 rounded">
                        {m.question.slice(0, 100)}...
                      </p>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent Results */}
      {data.recentResults.length > 0 && (
        <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
          <h2 className="font-bold text-lg mb-4">Recent Quizzes</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-gray-500 border-b">
                <tr>
                  <th className="text-left py-2 px-2">Topic</th>
                  <th className="text-left py-2 px-2">Difficulty</th>
                  <th className="text-right py-2 px-2">Score</th>
                  <th className="text-right py-2 px-2">Date</th>
                </tr>
              </thead>
              <tbody>
                {data.recentResults.map(r => (
                  <tr key={r.id} className="border-b border-gray-50">
                    <td className="py-2 px-2 font-medium">{r.topic}</td>
                    <td className="py-2 px-2">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                        r.difficulty === 'easy' ? 'bg-green-100 text-green-700' :
                        r.difficulty === 'medium' ? 'bg-yellow-100 text-yellow-700' :
                        'bg-red-100 text-red-700'
                      }`}>
                        {r.difficulty}
                      </span>
                    </td>
                    <td className={`py-2 px-2 text-right font-bold ${
                      r.percentage >= 70 ? 'text-green-600' : 'text-red-600'
                    }`}>
                      {r.percentage}%
                    </td>
                    <td className="py-2 px-2 text-right text-gray-500">
                      {new Date(r.date).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function Card({ icon: Icon, label, value, color }) {
  return (
    <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-100">
      <Icon size={20} className={`${color} mb-2`} />
      <p className="text-2xl font-bold">{value}</p>
      <p className="text-sm text-gray-500">{label}</p>
    </div>
  );
}
