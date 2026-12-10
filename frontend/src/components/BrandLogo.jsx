import React from 'react';

export default function BrandLogo({
  dark = false,
  size = 'md',
  showSubtitle = true,
  className = '',
}) {
  const sizes = {
    sm: { box: 'h-8 w-8', title: 'text-sm', sub: 'text-[10px]' },
    md: { box: 'h-10 w-10', title: 'text-base', sub: 'text-[11px]' },
    lg: { box: 'h-11 w-11', title: 'text-xl', sub: 'text-xs' },
  };
  const s = sizes[size] || sizes.md;

  return (
    <div className={`inline-flex items-center gap-3 ${className}`}>
      <img
        src="/logo.svg"
        alt="SafeText AI Logo"
        className={`${s.box} shrink-0 rounded-xl shadow-sm select-none`}
      />
      <div className="leading-tight">
        <span
          className={`block font-extrabold tracking-tight ${s.title} ${
            dark ? 'text-white' : 'text-zinc-900'
          }`}
        >
          SafeText <span className={dark ? 'text-teal-300' : 'text-teal-700'}>AI</span>
        </span>
        {showSubtitle && (
          <span
            className={`block font-medium ${s.sub} ${
              dark ? 'text-teal-300/90' : 'text-teal-700'
            }`}
          >
            Human Trust Studio
          </span>
        )}
      </div>
    </div>
  );
}
