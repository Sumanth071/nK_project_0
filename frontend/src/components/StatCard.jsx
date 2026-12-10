import React from 'react';

export default function StatCard({ title, value, subtitle, icon: Icon, accent = 'brand' }) {
  const accents = {
    brand: 'bg-teal-50 text-teal-700 border-teal-200',
    navy: 'bg-zinc-100 text-zinc-800 border-zinc-200',
    cyan: 'bg-sky-50 text-sky-700 border-sky-200',
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    amber: 'bg-amber-50 text-amber-700 border-amber-200',
    rose: 'bg-rose-50 text-rose-700 border-rose-200',
  };

  const iconStyle = accents[accent] || accents.brand;

  return (
    <div className="saas-card-hover p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">{title}</p>
          <p className="mt-2 text-2xl font-extrabold tracking-tight text-zinc-900">{value}</p>
          {subtitle && <p className="mt-1 text-xs font-medium text-zinc-500">{subtitle}</p>}
        </div>
        {Icon && (
          <div className={`rounded-xl border p-2.5 ${iconStyle}`}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
    </div>
  );
}
