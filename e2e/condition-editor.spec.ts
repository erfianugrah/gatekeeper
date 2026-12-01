import { test, expect } from '@playwright/test';

// ─── Helpers ────────────────────────────────────────────────────────

const KEYS_URL = '/dashboard/keys';
const ADMIN_KEY = 'test-admin-secret-key-12345';

/** Set admin key in localStorage and reload. */
async function setupAuth(page: import('@playwright/test').Page) {
	await page.goto(KEYS_URL);
	await page.evaluate((key) => localStorage.setItem('adminKey', key), ADMIN_KEY);
	await page.goto(KEYS_URL);
	// Astro islands are server-rendered first: a click before `client:load` hydration lands on inert HTML.
	await page.waitForFunction(() => document.querySelector('astro-island') !== null && document.querySelector('astro-island[ssr]') === null);
}

/** Ensure at least one upstream token exists so the Create Key dialog works. */
async function ensureUpstreamToken(request: import('@playwright/test').APIRequestContext) {
	const headers = { 'Content-Type': 'application/json', 'X-Admin-Key': ADMIN_KEY };
	const listRes = await request.get('/admin/upstream-tokens', { headers });
	const listData = await listRes.json();
	if (listData.success && listData.result && listData.result.length > 0) return;
	await request.post('/admin/upstream-tokens', {
		headers,
		data: { name: 'e2e-test-token', token: 'cf_test_fake_token_1234567890abcdef', zone_ids: ['*'], validate: false },
	});
}

/** Open Create Key dialog and select the upstream token to reveal the policy builder. */
async function openPolicyBuilder(page: import('@playwright/test').Page) {
	const createBtn = page.locator('button:has-text("Create Key")');
	const createDialogTitle = page.getByRole('heading', { name: 'Create API Key' });

	await expect(createBtn).toBeVisible({ timeout: 10000 });
	for (let attempt = 0; attempt < 3; attempt += 1) {
		if (await createDialogTitle.isVisible()) break;
		await createBtn.click({ force: true });
		await page.waitForTimeout(120);
	}
	await expect(createDialogTitle).toBeVisible({ timeout: 10000 });

	// Select upstream token -- click the token dropdown and pick the first option
	await page.locator('button[role="combobox"]:has-text("Select upstream token")').click();
	await page.locator('[role="option"]').first().click();

	// Wait for the policy builder to appear (it renders after token selection)
	await expect(page.locator('text=Statement 1')).toBeVisible({ timeout: 5000 });
}

// ─── Tests ──────────────────────────────────────────────────────────

test.describe('Condition Editor', () => {
	test.beforeEach(async ({ page, request }) => {
		await ensureUpstreamToken(request);
		await setupAuth(page);
	});

	test('no conditions shows empty state text', async ({ page }) => {
		await openPolicyBuilder(page);

		// Default statement has no conditions
		await expect(page.locator('text=No conditions')).toBeVisible();
	});

	test('AND separator appears between multiple flat conditions', async ({ page }) => {
		await openPolicyBuilder(page);

		// Add first condition
		await page.locator('button:has-text("Add condition")').first().click();
		// No AND separator with just one condition
		await expect(page.locator('.tracking-widest:has-text("AND")')).not.toBeVisible();

		// Add second condition
		await page.locator('button:has-text("Add condition")').first().click();
		// AND separator should now appear
		await expect(page.locator('.tracking-widest:has-text("AND")')).toBeVisible();
	});

	test('add group dropdown shows OR and AND options (no NOT)', async ({ page }) => {
		await openPolicyBuilder(page);

		await page.locator('button:has-text("Add group")').first().click();

		const menu = page.locator('[data-testid="group-menu"]');
		await expect(menu).toBeVisible();
		await expect(page.locator('[data-testid="group-option-or"]')).toBeVisible();
		await expect(page.locator('[data-testid="group-option-and"]')).toBeVisible();
		// NOT group is no longer offered — negation is per-operator (ne, not_contains, etc.)
		await expect(page.locator('[data-testid="group-option-not"]')).not.toBeVisible();
	});

	// A top-level single OR group is intentionally flattened into the inline
	// OR-join view (see isSingleOrGroup in ConditionEditor) rather than a nested
	// group with a descriptive label, so the OR separator only appears once a
	// second condition exists. This mirrors the AND-separator test below.
	test('OR group can be added and shows the OR join separator', async ({ page }) => {
		await openPolicyBuilder(page);

		await page.locator('button:has-text("Add group")').first().click();
		await expect(page.locator('[data-testid="group-menu"]')).toBeVisible();
		await page.locator('[data-testid="group-option-or"]').click();

		// Add a second condition inside the flattened OR group so the separator renders.
		await page.locator('button:has-text("Add condition")').last().click();

		await expect(page.locator('.tracking-widest:has-text("OR")').first()).toBeVisible({ timeout: 5000 });
	});

	test('AND group can be added and shows label', async ({ page }) => {
		await openPolicyBuilder(page);

		await page.locator('button:has-text("Add group")').first().click();
		await expect(page.locator('[data-testid="group-menu"]')).toBeVisible();
		await page.locator('[data-testid="group-option-and"]').click();

		await expect(page.locator('text=every condition must match')).toBeVisible({ timeout: 5000 });
	});

	test('AND group shows AND separator between children', async ({ page }) => {
		await openPolicyBuilder(page);

		await page.locator('button:has-text("Add group")').first().click();
		await expect(page.locator('[data-testid="group-menu"]')).toBeVisible();
		await page.locator('[data-testid="group-option-and"]').click();

		await expect(page.locator('text=every condition must match')).toBeVisible({ timeout: 5000 });

		// Add a second condition inside the group — AND separator should appear
		const addBtn = page.locator('button:has-text("Add condition")').last();
		await addBtn.click();

		// The nested AND separator should be visible
		const andLabels = page.locator('.tracking-widest:has-text("AND")');
		await expect(andLabels.first()).toBeVisible();
	});

	test('clicking outside group dropdown closes it', async ({ page }) => {
		await openPolicyBuilder(page);

		await page.locator('button:has-text("Add group")').first().click();
		await expect(page.locator('[data-testid="group-menu"]')).toBeVisible();

		// Click somewhere outside the menu to close it
		await page.locator('text=Statement 1').click();
		await expect(page.locator('[data-testid="group-menu"]')).not.toBeVisible();
	});

	test('condition operator can be changed', async ({ page }) => {
		await openPolicyBuilder(page);

		// Add a condition first (default statement has none)
		await page.locator('button:has-text("Add condition")').first().click();

		// Default operator should be 'equals'
		const operatorSelect = page.locator('button[role="combobox"]:has-text("equals")').first();
		await expect(operatorSelect).toBeVisible();

		// Change to 'contains'
		await operatorSelect.click();
		await page.getByRole('option', { name: 'contains', exact: true }).click();

		// Verify the operator changed
		await expect(page.locator('button[role="combobox"]:has-text("contains")').first()).toBeVisible();
	});

	test('condition value can be entered', async ({ page }) => {
		await openPolicyBuilder(page);

		// Add a condition first
		await page.locator('button:has-text("Add condition")').first().click();

		// Find the condition value input and type a value
		const valueInput = page.locator('input[placeholder]').last();
		await expect(valueInput).toBeVisible();
		await valueInput.fill('cdn.example.com');

		// Verify the value is in the input
		await expect(valueInput).toHaveValue('cdn.example.com');
	});

	test('inapplicable condition shows warning for mismatched action', async ({ page }) => {
		await openPolicyBuilder(page);

		// Default statement has purge:* -- add a condition
		await page.locator('button:has-text("Add condition")').first().click();

		// Default field is Host (applicable to purge) -- change to DNS Name
		await page.locator('button[role="combobox"]:has-text("Host")').first().click();
		await page.locator('[role="option"]:has-text("DNS Name")').click();

		// Should show inapplicable warning
		await expect(page.locator('text=only applies to')).toBeVisible();
	});

	test('applicable condition does NOT show warning', async ({ page }) => {
		await openPolicyBuilder(page);

		// Default is purge:* -- add a Host condition (applicable)
		await page.locator('button:has-text("Add condition")').first().click();

		// Host is the default field and is applicable to purge
		await expect(page.locator('text=only applies to')).not.toBeVisible();
	});

	test('condition can be removed back to empty state', async ({ page }) => {
		await openPolicyBuilder(page);

		// Add then remove a condition
		await page.locator('button:has-text("Add condition")').first().click();
		await expect(page.locator('text=No conditions')).not.toBeVisible();

		// The condition row has a trash icon button -- find the one inside the condition area
		// It's the ghost button with a Trash2 icon next to the condition selectors
		const trashBtn = page.locator('.hover\\:text-accent-red').last();
		await trashBtn.click();

		await expect(page.locator('text=No conditions')).toBeVisible();
	});
});
