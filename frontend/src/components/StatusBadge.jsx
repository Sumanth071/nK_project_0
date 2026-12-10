import React from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  ShieldBan,
  Clock,
  Image as ImageIcon,
  FileText,
} from 'lucide-react';

const DECISION_STYLES = {
  APPROVED: {
    classes: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    icon: CheckCircle2,
    label: 'Approved',
  },
  FLAGGED: {
    classes: 'bg-amber-50 text-amber-800 border-amber-300',
    icon: AlertTriangle,
    label: 'Flagged',
  },
  BLOCKED: {
    classes: 'bg-rose-50 text-rose-800 border-rose-300',
    icon: ShieldBan,
    label: 'Blocked',
  },
};

const ROLE_STYLES = {
  admin: 'bg-zinc-900 text-white border-zinc-900',
  moderator: 'bg-teal-50 text-teal-800 border-teal-200',
  user: 'bg-[#EFECE6] text-zinc-700 border-[#D8D3C8]',
};

export function DecisionBadge({ decision }) {
  const cfg = DECISION_STYLES[decision] || {
    classes: 'bg-stone-100 text-zinc-700 border-stone-200',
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
          ? 'border-sky-200 bg-sky-50 text-sky-800'
          : 'border-[#D8D3C8] bg-[#FAF9F6] text-zinc-700'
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
    REVIEWED_APPROVED: 'bg-teal-50 text-teal-800 border-teal-200',
    REVIEWED_REJECTED: 'bg-rose-50 text-rose-700 border-rose-200',
    BLOCKED: 'bg-rose-50 text-rose-700 border-rose-200',
  };
  const labels = {
    AUTO_APPROVED: 'Auto Approved',
    PENDING_REVIEW: 'Needs Review',
    REVIEWED_APPROVED: 'Human Approved',
    REVIEWED_REJECTED: 'Human Blocked',
    BLOCKED: 'Blocked',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
        map[status] || 'bg-stone-100 text-zinc-700 border-stone-200'
      }`}
    >
      {labels[status] || (status || '').replace(/_/g, ' ')}
    </span>
  );
}
