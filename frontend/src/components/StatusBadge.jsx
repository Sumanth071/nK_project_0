import React from 'react';
import { CheckCircle2, AlertTriangle, ShieldBan, Clock } from 'lucide-react';

const DECISION_STYLES = {
  APPROVED: {
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: CheckCircle2,
    label: 'Approved',
  },
  FLAGGED: {
    classes: 'bg-amber-50 text-amber-800 border-amber-200',
    icon: AlertTriangle,
    label: 'Flagged',
  },
  BLOCKED: {
    classes: 'bg-rose-50 text-rose-700 border-rose-200',
    icon: ShieldBan,
    label: 'Blocked',
  },
};

const ROLE_STYLES = {
  admin: 'bg-brand-50 text-brand-700 border-brand-200',
  moderator: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  user: 'bg-slate-100 text-slate-700 border-slate-200',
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
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cfg.classes}`}
    >
      <Icon className="h-3.5 w-3.5" />
      {cfg.label}
    </span>
  );
}

export function RoleBadge({ role }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${
        ROLE_STYLES[role] || ROLE_STYLES.user
      }`}
    >
      {role}
    </span>
  );
}

export function ReviewStatusBadge({ status }) {
  const map = {
    AUTO_APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    PENDING_REVIEW: 'bg-amber-50 text-amber-800 border-amber-200',
    REVIEWED_APPROVED: 'bg-teal-50 text-teal-700 border-teal-200',
    REVIEWED_REJECTED: 'bg-rose-50 text-rose-700 border-rose-200',
    BLOCKED: 'bg-rose-50 text-rose-700 border-rose-200',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
        map[status] || 'bg-slate-100 text-slate-700 border-slate-200'
      }`}
    >
      {(status || '').replace(/_/g, ' ')}
    </span>
  );
}
