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
  { key: 'toxicity', label: 'Toxicity', baseColor: '#6366F1' },
  { key: 'severe_toxicity', label: 'Severe Toxicity', baseColor: '#E11D48' },
  { key: 'obscene', label: 'Obscene', baseColor: '#D946EF' },
  { key: 'threat', label: 'Threats', baseColor: '#F97316' },
  { key: 'insult', label: 'Insults', baseColor: '#F59E0B' },
  { key: 'identity_hate', label: 'Identity Hate', baseColor: '#06B6D4' },
];

export default function ToxicityScoreChart({ scores = {} }) {
  const data = LABELS.map((item) => {
    const pct = Math.round((Number(scores[item.key] || 0) * 100) * 10) / 10;
    const color = pct >= 70 ? '#F43F5E' : pct >= 40 ? '#F59E0B' : item.baseColor;
    return {
      name: item.label,
      score: pct,
      color,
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
              tick={{ fontSize: 12, fill: '#0E1330', fontWeight: 600 }}
            />
            <Tooltip
              formatter={(value) => [`${value}%`, 'Confidence']}
              contentStyle={{
                borderRadius: '12px',
                border: '1px solid #C7D2FE',
                backgroundColor: 'rgba(255,255,255,0.96)',
                fontSize: '12px',
              }}
            />
            <Bar dataKey="score" radius={[0, 8, 8, 0]} barSize={18}>
              {data.map((entry, idx) => (
                <Cell key={idx} fill={entry.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {data.map((item) => (
          <div
            key={item.name}
            className="rounded-xl border border-indigo-100 bg-gradient-to-br from-white to-indigo-50/40 p-3 shadow-sm"
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-600">{item.name}</span>
              <span className="font-extrabold text-navy-900">{item.score}%</span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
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
