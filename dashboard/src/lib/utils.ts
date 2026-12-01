import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
	return twMerge(clsx(inputs));
}

/** Safely copy text to the clipboard, logging on failure. */
export async function copyToClipboard(text: string): Promise<boolean> {
	try {
		await navigator.clipboard.writeText(text);
		return true;
	} catch (e: any) {
		console.error('Clipboard write failed:', e);
		return false;
	}
}

// ─── Centralized Color Map ───────────────────────────────────────────
// House status palette - used across charts, badges, and stat cards.

export const STATUS_COLORS = {
	success: 'var(--color-state-ok)', // state-ok - 200 OK
	error: 'var(--color-accent-red)', // accent-red - 4xx/5xx errors
	rate_limited: 'var(--color-state-warn)', // state-warn - 429
	collapsed: 'var(--color-cat-blue)', // cat-blue - collapsed requests
	denied: 'var(--color-accent-red)', // accent-red - 403 forbidden
} as const;

export const PURGE_TYPE_COLORS = {
	url: 'var(--color-cat-plum)', // cat-plum - single-file purge by URL
	host: 'var(--color-cat-teal)', // cat-teal - purge by host
	tag: 'var(--color-state-ok)', // state-ok - purge by cache tag
	prefix: 'var(--color-state-warn)', // state-warn - purge by prefix
	everything: 'var(--color-accent-red)', // accent-red - purge everything
} as const;

// S3 operation category colors
export const S3_OP_COLORS = {
	read: 'var(--color-state-ok)', // state-ok - GetObject, HeadObject, etc.
	write: 'var(--color-cat-plum)', // cat-plum - PutObject, DeleteObject, etc.
	list: 'var(--color-cat-teal)', // cat-teal - ListBuckets, ListObjectsV2, etc.
	other: 'var(--color-cat-blue)', // cat-blue - everything else
} as const;

// Palette for pie/bar chart series (cycles for arbitrary-length data)
export const CHART_PALETTE = ['var(--color-state-ok)', 'var(--color-state-warn)', 'var(--color-accent-red)', 'var(--color-ink-muted)', 'var(--color-cat-blue)', 'var(--color-cat-teal)', 'var(--color-cat-plum)'] as const;

// Shared chart tooltip styling (house ink/paper tokens)
export const CHART_TOOLTIP_STYLE = {
	contentStyle: {
		backgroundColor: 'var(--color-surface-raised)',
		border: '1px solid var(--color-hairline)',
		borderRadius: '0',
		fontSize: '12px',
		color: 'var(--color-ink)',
	},
	itemStyle: { color: 'var(--color-ink)' },
	labelStyle: { color: 'var(--color-ink-muted)' },
};
