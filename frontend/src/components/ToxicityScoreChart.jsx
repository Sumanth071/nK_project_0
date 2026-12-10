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
  { key: 'toxicity', label: 'General Toxicity', baseColor: '#0F766E' },
  { key: 'severe_toxicity', label: 'Severe Toxicity', baseColor: '#BE123C' },
  { key: 'obscene', label: 'Profanity / Obscene', baseColor: '#B45309' },
  { key: 'threat', label: 'Threats', baseColor: '#DC2626' },
  { key: 'insult', label: 'Personal Insults', baseColor: '#D97706' },
  { key: 'identity_hate', label: 'Identity Hate', baseColor: '#0369A1' },
];

export default function ToxicityScoreChart({ scores = {} }) {
  const data = LABELS.map((item) => {
    const pct = Math.round(Number(scores[item.key] || 0) * 100 * 10) / 10;
    const color = pct >= 70 ? '#E11D48' : pct >= 35 ? '#D97706' : '#0D9488';
    const level = pct >= 70 ? 'High Risk' : pct >= 35 ? 'Watch' : 'Low';
    return {
      name: item.label,
      score: pct,
      color,
      level,
    };
  });

  return (
    <div className="space-y-5">
      <div className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 4, right: 24, left: 20, bottom: 4 }}>
            <XAxis type="number" domain={[0, 100]} unit="%" tick={{ fontSize: 12, fill: '#71717A' }} />
            <YAxis
              type="category"
              dataKey="name"
              width={132}
              tick={{ fontSize: 12, fill: '#18181B', fontWeight: 600 }}
            />
            <Tooltip
              formatter={(value) => [`${value}%`, 'Confidence']}
              contentStyle={{
                borderRadius: '12px',
                border: '1px solid #E6E2DA',
                backgroundColor: '#FFFFFF',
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
            className="rounded-xl border border-[#E6E2DA] bg-[#FAF9F6] p-3"
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-zinc-700">{item.name}</span>
              <span className="font-extrabold text-zinc-900">{item.score}%</span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-stone-200">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${Math.min(100, item.score)}%`, backgroundColor: item.color }}
              />
            </div>
            <p className="mt-1 text-[11px] font-medium text-zinc-500">{item.level}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
