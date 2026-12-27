import { useLanguage } from '../../lib/i18n';
import type { BookingStatus, EnquiryStatus } from '../../types/database';

const STATUS_STYLES: Record<BookingStatus | EnquiryStatus, string> = {
  Requested: 'bg-amber-100 text-amber-900 border-amber-300',
  Approved: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  Rejected: 'bg-red-100 text-red-900 border-red-300',
  Completed: 'bg-sky-100 text-sky-900 border-sky-300',
  Cancelled: 'bg-stone-200 text-stone-700 border-stone-300',
  New: 'bg-amber-100 text-amber-900 border-amber-300',
  'In Progress': 'bg-sky-100 text-sky-900 border-sky-300',
  Resolved: 'bg-emerald-100 text-emerald-900 border-emerald-300',
};

export function StatusBadge({ status }: { status: BookingStatus | EnquiryStatus }) {
  const { t } = useLanguage();
  const label = t.status[status] || status;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold tracking-wide ${
        STATUS_STYLES[status] || 'bg-stone-100 text-stone-800 border-stone-300'
      }`}
    >
      {label}
    </span>
  );
}
