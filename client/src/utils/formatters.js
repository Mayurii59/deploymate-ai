const STACK_LABELS = {
  'react-vite': 'React + Vite',
  'node-express': 'Node.js / Express',
  mern: 'MERN (Client + Server)',
  'python-fastapi': 'Python / FastAPI',
  unsupported: 'Unsupported',
};

const STATUS_META = {
  queued: { label: 'Queued', tone: 'neutral' },
  running: { label: 'Running', tone: 'accent' },
  analyzed: { label: 'Analyzed', tone: 'success' },
  waiting_for_approval: { label: 'Waiting for Approval', tone: 'warning' },
  approved: { label: 'Approved', tone: 'success' },
  failed: { label: 'Failed', tone: 'danger' },
};

export function getStackLabel(stack) {
  return STACK_LABELS[stack] || 'Pending detection';
}

export function getStatusMeta(status) {
  return STATUS_META[status] || { label: status || 'Unknown', tone: 'neutral' };
}

export function formatDate(dateString) {
  if (!dateString) return '—';
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatDateTime(dateString) {
  if (!dateString) return '—';
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
