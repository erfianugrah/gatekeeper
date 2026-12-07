/**
 * Hyperdrive request classification and IAM context building.
 *
 * Hyperdrive API surface (from CF API / SDK):
 *   POST   /accounts/:acct/hyperdrive/configs                     -> hyperdrive:create
 *   GET    /accounts/:acct/hyperdrive/configs                     -> hyperdrive:list
 *   GET    /accounts/:acct/hyperdrive/configs/:hyperdriveId       -> hyperdrive:get
 *   PUT    /accounts/:acct/hyperdrive/configs/:hyperdriveId       -> hyperdrive:update
 *   PATCH  /accounts/:acct/hyperdrive/configs/:hyperdriveId       -> hyperdrive:edit
 *   DELETE /accounts/:acct/hyperdrive/configs/:hyperdriveId       -> hyperdrive:delete
 *   POST   /accounts/:acct/hyperdrive/configs/:hyperdriveId/restart -> hyperdrive:restart
 *   POST   /accounts/:acct/hyperdrive/mtls/bind                   -> hyperdrive:bind_mtls
 *          (enables or disables an uploaded mTLS client/CA certificate for Hyperdrive; CF also
 *          requires Account SSL and Certificates Read on the upstream token)
 */

import type { RequestContext } from '../../policy-types';

// ─── Hyperdrive IAM actions ─────────────────────────────────────────────────

export type HyperdriveAction =
	| 'hyperdrive:create'
	| 'hyperdrive:list'
	| 'hyperdrive:get'
	| 'hyperdrive:update'
	| 'hyperdrive:edit'
	| 'hyperdrive:delete'
	| 'hyperdrive:restart'
	| 'hyperdrive:bind_mtls';

// ─── Context builders ───────────────────────────────────────────────────────

/** Build a RequestContext for account-level hyperdrive operations (list, create). */
export function hyperdriveAccountContext(
	accountId: string,
	action: 'hyperdrive:list' | 'hyperdrive:create',
	requestFields?: Record<string, string>,
): RequestContext {
	return {
		action,
		resource: `account:${accountId}`,
		fields: { ...(requestFields ?? {}) },
	};
}

/**
 * Build a RequestContext for binding an mTLS certificate (POST /hyperdrive/mtls/bind).
 * Exposes the certificate id and the enable/disable direction as condition fields, so a policy can
 * pin a key to one certificate or allow only disabling.
 */
export function hyperdriveBindMtlsContext(
	accountId: string,
	body: Record<string, unknown>,
	requestFields?: Record<string, string>,
): RequestContext {
	const fields: Record<string, string> = { ...(requestFields ?? {}) };
	if (typeof body.mtls_certificate_id === 'string') fields['hyperdrive.mtls_certificate_id'] = body.mtls_certificate_id;
	if (typeof body.enabled === 'boolean') fields['hyperdrive.mtls_enabled'] = String(body.enabled);
	return {
		action: 'hyperdrive:bind_mtls',
		resource: `account:${accountId}`,
		fields,
	};
}

/** Build a RequestContext for a config-scoped operation. */
export function hyperdriveConfigContext(
	accountId: string,
	hyperdriveId: string,
	action: HyperdriveAction,
	requestFields?: Record<string, string>,
): RequestContext {
	return {
		action,
		resource: `account:${accountId}/hyperdrive/${hyperdriveId}`,
		fields: {
			...(requestFields ?? {}),
			'hyperdrive.config_id': hyperdriveId,
		},
	};
}
