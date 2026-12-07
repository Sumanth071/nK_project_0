import React from 'react';
import { CheckCircle2, AlertTriangle, ShieldBan, Clock, Image as ImageIcon, FileText } from 'lucide-react';

const DECISION_STYLES = {
  APPROVED: {
    classes: 'bg-gradient-to-r from-emerald-50 to-teal-50 text-emerald-700 border-emerald-200 shadow-sm',
    icon: CheckCircle2,
    label: 'Approved',
  },
  FLAGGED: {
    classes: 'bg-gradient-to-r from-amber-50 to-orange-50 text-amber-800 border-amber-300 shadow-sm',
    icon: AlertTriangle,
    label: 'Flagged',
  },
  BLOCKED: {
    classes: 'bg-gradient-to-r from-rose-50 to-pink-50 text-rose-700 border-rose-300 shadow-sm',
    icon: ShieldBan,
    label: 'Blocked',
  },
};

const ROLE_STYLES = {
  admin: 'bg-gradient-to-r from-violet-100 to-fuchsia-100 text-violet-800 border-violet-300',
  moderator: 'bg-gradient-to-r from-cyan-100 to-indigo-100 text-indigo-800 border-indigo-300',
  user: 'bg-gradient-to-r from-slate-100 to-indigo-50 text-slate-700 border-slate-300',
};

export function DecisionBadge({ decision }) {
  const cfg = DECISION_STYLES[decision] || {
    classes: 'bg-slate-100 text-slate-700 border-slate-200',
    icon: Clock,
    label: decision,
  };
  const Icon = cfg.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold ${cfg.classes}`}
    >
      <Icon className="h-3.5 w-3.5" />
      {cfg.label}
    </span>
  );
}

export function RoleBadge({ role }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold capitalize ${
        ROLE_STYLES[role] || ROLE_STYLES.user
      }`}
    >
      {role}
    </span>
  );
}

export function ContentTypeBadge({ type }) {
  const isImage = type === 'image';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
        isImage
          ? 'border-cyan-300 bg-gradient-to-r from-cyan-50 to-sky-50 text-cyan-800'
          : 'border-indigo-200 bg-gradient-to-r from-indigo-50 to-violet-50 text-indigo-700'
      }`}
    >
      {isImage ? <ImageIcon className="h-3 w-3" /> : <FileText className="h-3 w-3" />}
      {isImage ? 'Image' : 'Text'}
    </span>
  );
}

export function ReviewStatusBadge({ status }) {
  const map = {
    AUTO_APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    PENDING_REVIEW: 'bg-amber-50 text-amber-800 border-amber-300',
    REVIEWED_APPROVED: 'bg-teal-50 text-teal-700 border-teal-200',
    REVIEWED_REJECTED: 'bg-rose-50 text-rose-700 border-rose-200',
    BLOCKED: 'bg-rose-50 text-rose-700 border-rose-200',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
        map[status] || 'bg-slate-100 text-slate-700 border-slate-200'
      }`}
    >
      {(status || '').replace(/_/g, ' ')}
    </span>
  );
}
