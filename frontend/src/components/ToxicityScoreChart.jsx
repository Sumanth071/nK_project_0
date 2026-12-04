import React from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';

const LABELS = [
  { key: 'toxicity', label: 'Toxicity' },
  { key: 'severe_toxicity', label: 'Severe Toxicity' },
  { key: 'obscene', label: 'Obscene' },
  { key: 'threat', label: 'Threats' },
  { key: 'insult', label: 'Insults' },
  { key: 'identity_hate', label: 'Identity Hate' },
];

export default function ToxicityScoreChart({ scores = {} }) {
  const data = LABELS.map((item) => {
    const pct = Math.round((Number(scores[item.key] || 0) * 100) * 10) / 10;
    return {
      name: item.label,
      score: pct,
      color: pct >= 70 ? '#E11D48' : pct >= 40 ? '#D97706' : '#6D28D9',
    };
  });

  return (
    <div className="space-y-4">
      <div className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 4, right: 20, left: 18, bottom: 4 }}>
            <XAxis type="number" domain={[0, 100]} unit="%" tick={{ fontSize: 12, fill: '#64748B' }} />
            <YAxis
              type="category"
              dataKey="name"
              width={110}
              tick={{ fontSize: 12, fill: '#1E293B', fontWeight: 500 }}
            />
            <Tooltip
              formatter={(value) => [`${value}%`, 'Confidence']}
              contentStyle={{
                borderRadius: '12px',
                border: '1px solid #E2E8F0',
                fontSize: '12px',
              }}
            />
            <Bar dataKey="score" radius={[0, 6, 6, 0]} barSize={18}>
              {data.map((entry, idx) => (
                <Cell key={idx} fill={entry.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {data.map((item) => (
          <div key={item.name} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-600">{item.name}</span>
              <span className="font-bold text-navy-900">{item.score}%</span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${Math.min(100, item.score)}%`, backgroundColor: item.color }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
