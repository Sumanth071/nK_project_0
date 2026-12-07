import React from 'react';

export default function StatCard({ title, value, subtitle, icon: Icon, accent = 'brand' }) {
  const accents = {
    brand: {
      topBar: 'from-violet-600 via-indigo-500 to-cyan-500',
      iconBox: 'bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-md shadow-indigo-500/25',
      glow: 'hover:border-indigo-300',
    },
    navy: {
      topBar: 'from-indigo-600 via-blue-500 to-cyan-500',
      iconBox: 'bg-gradient-to-br from-navy-800 to-indigo-700 text-white shadow-md shadow-indigo-900/20',
      glow: 'hover:border-blue-300',
    },
    cyan: {
      topBar: 'from-cyan-500 via-sky-500 to-blue-500',
      iconBox: 'bg-gradient-to-br from-cyan-500 to-blue-600 text-white shadow-md shadow-cyan-500/25',
      glow: 'hover:border-cyan-300',
    },
    emerald: {
      topBar: 'from-emerald-500 via-teal-500 to-cyan-500',
      iconBox: 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-md shadow-emerald-500/25',
      glow: 'hover:border-emerald-300',
    },
    amber: {
      topBar: 'from-amber-400 via-orange-500 to-rose-500',
      iconBox: 'bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-md shadow-amber-500/25',
      glow: 'hover:border-amber-300',
    },
    rose: {
      topBar: 'from-rose-500 via-pink-500 to-fuchsia-600',
      iconBox: 'bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-md shadow-rose-500/25',
      glow: 'hover:border-rose-300',
    },
  };

  const style = accents[accent] || accents.brand;

  return (
    <div className={`saas-card-hover relative overflow-hidden p-5 ${style.glow}`}>
      <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${style.topBar}`} />
      <div className="flex items-start justify-between gap-4 pt-1">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">{title}</p>
          <p className="mt-2 text-2xl font-extrabold tracking-tight text-navy-900">{value}</p>
          {subtitle && <p className="mt-1 text-xs font-medium text-slate-500">{subtitle}</p>}
        </div>
        {Icon && (
          <div className={`rounded-xl p-2.5 ${style.iconBox}`}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
    </div>
  );
}
