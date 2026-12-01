import { Cloud, Database, Globe, HardDrive, Server, Layers, Cpu, Zap, Boxes, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

// ─── Tooltip descriptions ───────────────────────────────────────────

export const PURGE_TYPE_TOOLTIPS: Record<string, string> = {
	url: 'Purge by exact URL (single-file rate class)',
	host: 'Purge all cached content for a hostname',
	tag: 'Purge by Cache-Tag header value',
	prefix: 'Purge by URL prefix (path-based)',
	everything: 'Purge all cached content for the zone',
};

export const COLLAPSED_TOOLTIPS: Record<string, string> = {
	isolate: 'Deduplicated — an identical request was already in-flight within the same V8 isolate',
	do: 'Deduplicated — an identical request was already in-flight within the Durable Object',
};

const SOURCE_TOOLTIPS: Record<string, string> = {
	purge: 'Cloudflare cache purge request',
	s3: 'S3/R2 object storage request',
	dns: 'Cloudflare DNS record operation',
	supabase: 'Supabase Management API / Metrics proxy request',
	supabase_membership: 'Supabase membership-provisioning audit event (dry-run preview / denial / blocked write)',
	d1: 'Cloudflare D1 database operation',
	kv: 'Cloudflare Workers KV operation',
	workers: 'Cloudflare Workers script operation',
	queues: 'Cloudflare Queues operation',
	vectorize: 'Cloudflare Vectorize index operation',
	hyperdrive: 'Cloudflare Hyperdrive config operation',
};

/** Display labels for source badges. Unknown sources show as-is in uppercase. */
const SOURCE_LABELS: Record<string, string> = {
	purge: 'Purge',
	s3: 'S3',
	dns: 'DNS',
	supabase: 'Supabase',
	supabase_membership: 'Members',
	d1: 'D1',
	kv: 'KV',
	workers: 'Workers',
	queues: 'Queues',
	vectorize: 'Vectorize',
	hyperdrive: 'Hyperdrive',
};

/** Badge color classes keyed by source. Falls back to neutral muted style. */
const SOURCE_BADGE_CLASSES: Record<string, string> = {
	purge: 'bg-muted text-accent border-accent',
	s3: 'bg-muted text-accent border-accent',
	dns: 'bg-transparent text-state-ok border-state-ok',
	supabase: 'bg-transparent text-state-ok border-state-ok',
	supabase_membership: 'bg-muted text-accent border-accent',
	d1: 'bg-muted text-accent border-accent',
	kv: 'bg-muted text-accent border-accent',
	workers: 'bg-transparent text-state-ok border-state-ok',
	queues: 'bg-transparent text-state-warn border-state-warn',
	vectorize: 'bg-muted text-accent border-accent',
	hyperdrive: 'bg-transparent text-accent-red border-accent-red',
};

/** Icon component keyed by source. */
const SOURCE_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
	purge: Cloud,
	s3: HardDrive,
	dns: Globe,
	supabase: Boxes,
	supabase_membership: Users,
	d1: Database,
	kv: Layers,
	workers: Cpu,
	queues: Zap,
	vectorize: Server,
	hyperdrive: Server,
};

// ─── Tooltip wrapper ────────────────────────────────────────────────

/** Wrap a node in a tooltip. */
export function WithTooltip({ tip, children }: { tip: string; children: React.ReactNode }) {
	return (
		<Tooltip>
			<TooltipTrigger asChild>{children}</TooltipTrigger>
			<TooltipContent>
				<p className="text-xs font-data max-w-[300px]">{tip}</p>
			</TooltipContent>
		</Tooltip>
	);
}

// ─── Badge helpers ──────────────────────────────────────────────────

export function purgeTypeBadgeClass(type?: string): string {
	switch (type) {
		case 'url':
			return 'bg-muted text-accent border-accent';
		case 'host':
			return 'bg-muted text-accent border-accent';
		case 'tag':
			return 'bg-transparent text-state-ok border-state-ok';
		case 'prefix':
			return 'bg-transparent text-state-warn border-state-warn';
		case 'everything':
			return 'bg-transparent text-accent-red border-accent-red';
		default:
			return 'bg-muted/20 text-muted-foreground border-muted/30';
	}
}

export function statusTooltip(status: number): string {
	if (status >= 200 && status < 300) return `${status} — Success`;
	if (status === 401) return '401 — Unauthorized (invalid or missing API key)';
	if (status === 403) return '403 — Forbidden (policy denied the request)';
	if (status === 429) return '429 — Rate limited (token bucket exhausted)';
	if (status >= 400 && status < 500) return `${status} — Client error`;
	if (status >= 500) return `${status} — Server error`;
	return String(status);
}

export function statusBadge(status: number): React.ReactNode {
	const tip = statusTooltip(status);
	let badge: React.ReactNode;
	if (status >= 200 && status < 300) {
		badge = <Badge className="bg-transparent text-state-ok border-state-ok">{status}</Badge>;
	} else if (status === 429) {
		badge = <Badge className="bg-transparent text-state-warn border-state-warn">{status}</Badge>;
	} else if (status === 403) {
		badge = <Badge className="bg-transparent text-accent-red border-accent-red">{status}</Badge>;
	} else if (status >= 400) {
		badge = <Badge className="bg-transparent text-accent-red border-accent-red">{status}</Badge>;
	} else {
		badge = <Badge variant="secondary">{status}</Badge>;
	}
	return <WithTooltip tip={tip}>{badge}</WithTooltip>;
}

export function sourceBadge(source: string): React.ReactNode {
	const tip = SOURCE_TOOLTIPS[source] ?? `${source} operation`;
	const label = SOURCE_LABELS[source] ?? source.toUpperCase();
	const cls = SOURCE_BADGE_CLASSES[source] ?? 'bg-muted/20 text-muted-foreground border-muted/30';
	const Icon = SOURCE_ICONS[source] ?? Server;
	return (
		<WithTooltip tip={tip}>
			<Badge className={`${cls} gap-1`}>
				<Icon className="h-3 w-3" />
				{label}
			</Badge>
		</WithTooltip>
	);
}

/** Display label for a source in tab buttons. */
export function sourceLabel(source: string): string {
	return SOURCE_LABELS[source] ?? source.toUpperCase();
}
