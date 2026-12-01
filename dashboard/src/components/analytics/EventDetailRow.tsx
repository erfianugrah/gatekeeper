import { JsonHighlight } from '@/components/JsonHighlight';
import { TableRow, TableCell } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { PurgeEvent, S3Event, DnsEvent, CfProxyEvent, SupabaseProxyEvent, SupabaseMembershipEvent } from '@/lib/api';
import { formatTimeISO } from './analytics-helpers';
import { isCfProxySource } from './analytics-types';
import type { UnifiedEvent } from './analytics-types';

// ─── Detail row (expanded) ──────────────────────────────────────────

type FieldType = 'id' | 'string' | 'number' | 'status' | 'duration' | 'bytes' | 'timestamp' | 'null' | 'operation';

interface DetailField {
	key: string;
	value: string | number | null | undefined;
	type: FieldType;
}

function parseJsonLike(value: string | number | null | undefined): { parsed: unknown; raw: string } | null {
	if (typeof value !== 'string') return null;
	const raw = value.trim();
	if (!raw) return null;
	if (!raw.startsWith('{') && !raw.startsWith('[')) return null;
	try {
		return { parsed: JSON.parse(raw), raw };
	} catch {
		return null;
	}
}

function renderStructuredJson(data: unknown): React.ReactNode {
	if (Array.isArray(data)) {
		if (data.length === 0) return <span className="text-[11px] font-data text-muted-foreground">Empty array</span>;
		const allObjects = data.every((item) => item && typeof item === 'object' && !Array.isArray(item));
		if (!allObjects) {
			return <JsonHighlight data={data} />;
		}
		return (
			<div className="space-y-2 max-h-56 overflow-auto pr-1">
				{data.map((item, idx) => {
					const entries = Object.entries(item as Record<string, unknown>);
					return (
						<div key={idx} className="rounded border border-border/60 bg-background/40 p-2">
							<div className="mb-1 text-[10px] font-data uppercase tracking-wide text-muted-foreground">Object {idx + 1}</div>
							<div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
								{entries.map(([k, v]) => (
									<div key={k} className="contents">
										<span className="text-[10px] font-data text-muted-foreground/70">{k}</span>
										<span className="text-[10px] font-data break-all">{String(v)}</span>
									</div>
								))}
							</div>
						</div>
					);
				})}
			</div>
		);
	}

	if (data && typeof data === 'object') {
		const entries = Object.entries(data as Record<string, unknown>);
		if (entries.length === 0) return <span className="text-[11px] font-data text-muted-foreground">Empty object</span>;
		return (
			<div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 max-h-56 overflow-auto pr-1">
				{entries.map(([k, v]) => (
					<div key={k} className="contents">
						<span className="text-[10px] font-data text-muted-foreground/70">{k}</span>
						<span className="text-[10px] font-data break-all">{String(v)}</span>
					</div>
				))}
			</div>
		);
	}

	return <span className="text-[11px] font-data break-all">{String(data)}</span>;
}

function renderResponseDetailField(value: string | number | null | undefined): React.ReactNode {
	const parsed = parseJsonLike(value);
	if (!parsed) {
		return <span className="text-[11px] font-data break-all">{String(value ?? 'null')}</span>;
	}

	return (
		<Tabs defaultValue="structured" className="w-full">
			<TabsList className="h-7">
				<TabsTrigger value="structured" className="px-2 text-[10px]">
					Structured
				</TabsTrigger>
				<TabsTrigger value="raw" className="px-2 text-[10px]">
					Raw JSON
				</TabsTrigger>
			</TabsList>
			<TabsContent value="structured">{renderStructuredJson(parsed.parsed)}</TabsContent>
			<TabsContent value="raw">
				<JsonHighlight data={parsed.parsed} />
			</TabsContent>
		</Tabs>
	);
}

function coloredValue(field: DetailField): React.ReactNode {
	const { value, type } = field;

	if (value === null || value === undefined) {
		return <span className="italic text-muted-foreground/40">null</span>;
	}

	switch (type) {
		case 'id':
			return <span className="text-accent">{String(value)}</span>;
		case 'status': {
			const n = Number(value);
			if (n >= 200 && n < 300) return <span className="text-state-ok font-semibold">{n}</span>;
			if (n === 429) return <span className="text-state-warn font-semibold">{n}</span>;
			if (n >= 400) return <span className="text-accent-red font-semibold">{n}</span>;
			return <span className="font-semibold">{n}</span>;
		}
		case 'duration':
			return (
				<span className="text-state-warn">
					{value} <span className="text-muted-foreground">ms</span>
				</span>
			);
		case 'bytes': {
			const b = Number(value);
			const label = b < 1024 ? `${b} B` : b < 1024 * 1024 ? `${(b / 1024).toFixed(1)} KB` : `${(b / (1024 * 1024)).toFixed(2)} MB`;
			return <span className="text-accent">{label}</span>;
		}
		case 'number':
			return <span className="text-accent">{String(value)}</span>;
		case 'timestamp':
			return <span className="text-accent">{String(value)}</span>;
		case 'operation':
			return <span className="text-state-ok font-medium">{String(value)}</span>;
		default:
			return <span className="text-foreground">{String(value)}</span>;
	}
}

export function EventDetailRow({ event }: { event: UnifiedEvent }) {
	const raw = event.raw;
	let fields: DetailField[];
	if (event.source === 'purge') {
		fields = [
			{ key: 'id', value: (raw as PurgeEvent).id, type: 'number' },
			{ key: 'key_id', value: event.key_id, type: 'id' },
			{ key: 'zone_id', value: event.zone_id, type: 'id' },
			{ key: 'purge_type', value: event.purge_type, type: 'operation' },
			{ key: 'purge_target', value: event.purge_target, type: 'string' },
			{ key: 'tokens', value: event.tokens, type: 'number' },
			{ key: 'status', value: event.status, type: 'status' },
			{ key: 'upstream_status', value: event.upstream_status, type: 'status' },
			{ key: 'collapsed', value: event.collapsed, type: 'string' },
			{ key: 'flight_id', value: event.flight_id, type: 'id' },
			{ key: 'duration_ms', value: event.duration_ms, type: 'duration' },
			{ key: 'created_by', value: (raw as PurgeEvent).created_by, type: 'id' },
			{ key: 'response_detail', value: (raw as PurgeEvent).response_detail, type: 'string' },
			{ key: 'created_at', value: formatTimeISO(event.created_at), type: 'timestamp' },
		];
	} else if (event.source === 'dns') {
		fields = [
			{ key: 'id', value: (raw as DnsEvent).id, type: 'number' },
			{ key: 'key_id', value: event.key_id, type: 'id' },
			{ key: 'zone_id', value: event.zone_id, type: 'id' },
			{ key: 'action', value: event.dns_action, type: 'operation' },
			{ key: 'record_name', value: event.dns_name, type: 'string' },
			{ key: 'record_type', value: event.dns_type, type: 'string' },
			{ key: 'status', value: event.status, type: 'status' },
			{ key: 'upstream_status', value: event.upstream_status, type: 'status' },
			{ key: 'duration_ms', value: event.duration_ms, type: 'duration' },
			{ key: 'created_by', value: (raw as DnsEvent).created_by, type: 'id' },
			{ key: 'response_detail', value: (raw as DnsEvent).response_detail, type: 'string' },
			{ key: 'created_at', value: formatTimeISO(event.created_at), type: 'timestamp' },
		];
	} else if (event.source === 'supabase') {
		const sbRaw = raw as SupabaseProxyEvent;
		fields = [
			{ key: 'id', value: sbRaw.id, type: 'number' },
			{ key: 'key_id', value: event.key_id, type: 'id' },
			{ key: 'project_ref', value: event.sb_project_ref, type: 'id' },
			{ key: 'category', value: event.sb_category, type: 'operation' },
			{ key: 'action', value: event.sb_action, type: 'operation' },
			{ key: 'status', value: event.status, type: 'status' },
			{ key: 'upstream_status', value: event.upstream_status, type: 'status' },
			{ key: 'duration_ms', value: event.duration_ms, type: 'duration' },
			{ key: 'upstream_latency_ms', value: sbRaw.upstream_latency_ms, type: 'duration' },
			{ key: 'response_size', value: sbRaw.response_size, type: 'bytes' },
			{ key: 'created_by', value: sbRaw.created_by, type: 'id' },
			{ key: 'response_detail', value: sbRaw.response_detail, type: 'string' },
			{ key: 'created_at', value: formatTimeISO(event.created_at), type: 'timestamp' },
		];
	} else if (event.source === 'supabase_membership') {
		const mRaw = raw as SupabaseMembershipEvent;
		fields = [
			{ key: 'id', value: mRaw.id, type: 'number' },
			{ key: 'key_id', value: event.key_id, type: 'id' },
			{ key: 'org_slug', value: event.mbr_org_slug, type: 'string' },
			{ key: 'action', value: mRaw.action, type: 'operation' },
			{ key: 'outcome', value: event.mbr_outcome, type: 'string' },
			{ key: 'target_email', value: event.mbr_target_email, type: 'string' },
			{ key: 'from_role', value: event.mbr_from_role, type: 'string' },
			{ key: 'requested_role', value: event.mbr_requested_role, type: 'string' },
			{ key: 'resulting_role', value: mRaw.resulting_role, type: 'string' },
			{ key: 'idempotency_key', value: mRaw.idempotency_key, type: 'id' },
			{ key: 'reconcile_status', value: mRaw.reconcile_status, type: 'string' },
			{ key: 'created_by', value: mRaw.created_by, type: 'id' },
			{ key: 'detail', value: mRaw.detail, type: 'string' },
			{ key: 'created_at', value: formatTimeISO(event.created_at), type: 'timestamp' },
		];
	} else if (isCfProxySource(event.source)) {
		const cfRaw = raw as CfProxyEvent;
		fields = [
			{ key: 'id', value: cfRaw.id, type: 'number' },
			{ key: 'key_id', value: event.key_id, type: 'id' },
			{ key: 'account_id', value: event.cf_account_id, type: 'id' },
			{ key: 'service', value: event.cf_service, type: 'operation' },
			{ key: 'action', value: event.cf_action, type: 'operation' },
			{ key: 'resource_id', value: event.cf_resource_id, type: 'id' },
			{ key: 'status', value: event.status, type: 'status' },
			{ key: 'upstream_status', value: event.upstream_status, type: 'status' },
			{ key: 'duration_ms', value: event.duration_ms, type: 'duration' },
			{ key: 'upstream_latency_ms', value: cfRaw.upstream_latency_ms, type: 'duration' },
			{ key: 'response_size', value: cfRaw.response_size, type: 'bytes' },
			{ key: 'created_by', value: cfRaw.created_by, type: 'id' },
			{ key: 'response_detail', value: cfRaw.response_detail, type: 'string' },
			{ key: 'created_at', value: formatTimeISO(event.created_at), type: 'timestamp' },
		];
	} else {
		fields = [
			{ key: 'id', value: (raw as S3Event).id, type: 'number' },
			{ key: 'credential_id', value: event.credential_id, type: 'id' },
			{ key: 'operation', value: event.operation, type: 'operation' },
			{ key: 'bucket', value: event.bucket, type: 'string' },
			{ key: 'key', value: event.s3_key, type: 'string' },
			{ key: 'status', value: event.status, type: 'status' },
			{ key: 'duration_ms', value: event.duration_ms, type: 'duration' },
			{ key: 'created_by', value: (raw as S3Event).created_by, type: 'id' },
			{ key: 'response_detail', value: (raw as S3Event).response_detail, type: 'string' },
			{ key: 'created_at', value: formatTimeISO(event.created_at), type: 'timestamp' },
		];
	}

	const scalarFields = fields.filter((field) => field.key !== 'response_detail');
	const responseDetail = fields.find((field) => field.key === 'response_detail');

	return (
		<TableRow className="bg-muted/30 hover:bg-muted/40 border-b border-border/50">
			<TableCell colSpan={7} className="px-6 py-3">
				<div className="grid gap-x-8 gap-y-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
					<div className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 self-start">
						{scalarFields.map((field) => (
							<div key={field.key} className="contents">
								<span className="text-[11px] font-data text-muted-foreground/70 select-none">{field.key}</span>
								<span className="text-[11px] font-data break-all select-all">{coloredValue(field)}</span>
							</div>
						))}
					</div>
					{responseDetail ? (
						<div className="min-w-0 self-start">
							<span className="mb-1.5 block text-[11px] font-data text-muted-foreground/70 select-none">{responseDetail.key}</span>
							<div className="text-[11px] font-data break-all select-all">{renderResponseDetailField(responseDetail.value)}</div>
						</div>
					) : null}
				</div>
			</TableCell>
		</TableRow>
	);
}
