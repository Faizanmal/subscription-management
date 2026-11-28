/**
 * API Services for Subscription Waste Manager
 */
import { api } from './api-base';
import type {
  User,
  UserRole,
  PolicyVersions,
  PolicyAcceptancePayload,
  Organization,
  Invitation,
  Subscription,
  Vendor,
  LicenseAssignment,
  UsageMetrics,
  CostRecord,
  RedundancyGroup,
  Recommendation,
  Workflow,
  WorkflowExecution,
  RenewalAlert,
  BudgetAlert,
  Integration,
  BankAccount,
  BankTransaction,
  Webhook,
  SSOConnection,
  SlackNotification,
  EmailScanConfig,
  APIKey,
  MFADevice,
  Session,
  AuditLog,
  SecuritySettings,
  BackupSchedule,
  Backup,
  DataExport,
  ImportJob,
  Notification,
  DashboardStats,
  DashboardTrend,
  CategoryBreakdown,
  PaginatedResponse,
  AuthTokens,
  LoginCredentials,
  RegisterData,
  BillingStatus,
  SavingsConfirmation,
  ClosureRequest,
} from '@/types/swm';

// ==================== Auth API ====================

function normalizeAuthUser(user: User): User {
  const dto = user as User & { role_type?: UserRole; organization?: string; is_verified?: boolean };
  return { ...user, role: dto.role_type || user.role || 'viewer', role_id: dto.role_type ? user.role : user.role_id, organization_id: user.organization_id || dto.organization || '', email_verified: user.email_verified ?? dto.is_verified ?? false };
}

export const authApi = {
  requestVerification: () => api.post<{ message: string }>('/auth/verification/request/'),
  confirmVerification: (token: string) => api.post<{ message: string }>('/auth/verification/confirm/', { token }),
  exchangeSocialCode: (code: string, verifier: string) => api.post<{ tokens: AuthTokens; user: User }>('/auth/social/exchange/', { code, verifier }),
  startOrganization: (name: string) => api.post('/auth/organization/start/', { name }),
  getPolicies: () => api.get<PolicyVersions>('/auth/policies/'),
  acceptPolicies: (data: PolicyAcceptancePayload) => api.post('/auth/agreements/', data),
  login: (credentials: LoginCredentials) =>
    api.post<AuthTokens>('/auth/token/', credentials),

  register: (data: RegisterData) =>
    api.post<{ user: User; tokens: AuthTokens }>('/auth/register/organization/', {
      email: data.email,
      password: data.password,
      password_confirm: data.password_confirm,
      first_name: data.first_name,
      last_name: data.last_name,
      organization_name: data.organization_name,
      accept_terms: data.accept_terms,
      acknowledge_privacy: data.acknowledge_privacy,
      terms_version: data.terms_version,
      privacy_version: data.privacy_version,
    }).then(result => ({ ...result, user: normalizeAuthUser(result.user) })),

  logout: (refresh?: string | null) =>
    api.post('/auth/logout/', refresh ? { refresh } : {}),

  refreshToken: (refresh: string) =>
    api.post<{ access: string }>('/auth/token/refresh/', { refresh }),

  me: () =>
    api.get<User>('/auth/me/').then(normalizeAuthUser),

  updateProfile: (data: Partial<User>) =>
    (() => {
      if (!(data.avatar instanceof File)) return api.patch('/auth/me/', data).then(() => api.get<User>('/auth/me/')).then(normalizeAuthUser);
      const body = new FormData();
      for (const [key, value] of Object.entries(data)) {
        if (value !== undefined && value !== null) body.append(key, value instanceof File ? value : String(value));
      }
      return api.patch('/auth/me/', body, { headers: { 'Content-Type': undefined } }).then(() => api.get<User>('/auth/me/')).then(normalizeAuthUser);
    })(),

  changePassword: (data: {
    current_password: string;
    new_password: string;
    new_password_confirm: string;
  }) =>
    api.post('/auth/me/password/', data),

  updateNotificationSettings: (settings: Record<string, unknown>) =>
    api.patch<User>('/auth/me/', { notification_preferences: settings }),

  requestPasswordReset: (email: string) =>
    api.post('/security/password/reset/', { email }),

  confirmPasswordReset: (token: string, password: string, password2: string) =>
    api.post('/security/password/reset/confirm/', {
      token,
      new_password: password,
      confirm_password: password2,
    }),

  acceptInvitation: (data: PolicyAcceptancePayload & {
    token: string;
    password: string;
    password_confirm: string;
    first_name: string;
    last_name: string;
  }) =>
    api.post<{ user: User; tokens: AuthTokens }>('/auth/invite/accept/', data),

  googleLogin: () =>
    api.get<{ auth_url: string }>('/integrations/google/setup/'),

  microsoftLogin: () =>
    api.get<{ auth_url: string }>('/integrations/microsoft/setup/'),
};

function unwrapList<T>(data: T[] | PaginatedResponse<T> | undefined): T[] {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  return data.results || [];
}

// ==================== Organization API ====================

export const organizationApi = {
  get: () =>
    api.get<Organization>('/auth/organizations/current/'),

  update: (data: Partial<Organization>) =>
    api.patch<Organization>('/auth/organizations/current/', data),

  updateSettings: (settings: Partial<Organization['settings']>) =>
    api.patch<Organization>('/auth/organizations/current/', { settings }),

  getMembers: () =>
    api.get<User[] | PaginatedResponse<User>>('/auth/users/').then(data => unwrapList(data).map(normalizeAuthUser)),

  getRoles: () => api.get<{ id: string; name: string; type: UserRole }[] | PaginatedResponse<{ id: string; name: string; type: UserRole }>>('/auth/roles/').then(unwrapList),

  getMember: (id: string) =>
    api.get<User>(`/auth/users/${id}/`),

  updateMember: (id: string, data: Partial<User>) =>
    api.patch<User>(`/auth/users/${id}/`, data),

  removeMember: (id: string) =>
    api.delete(`/auth/users/${id}/`),

  getInvitations: () =>
    api.get<Invitation[] | PaginatedResponse<Invitation>>('/auth/invitations/').then(unwrapList),

  sendInvitation: (data: { email: string; role: string }) =>
    api.post<Invitation>('/auth/invitations/', data),

  getBilling: () =>
    api.get<BillingStatus>('/auth/billing/'),

  createCheckoutSession: (plan: string) =>
    api.post<{ checkout_url: string }>('/auth/billing/checkout/', { plan }),

  createBillingPortal: () =>
    api.post<{ portal_url: string }>('/auth/billing/portal/'),

  resendInvitation: (id: string) =>
    api.post<Invitation>(`/auth/invitations/${id}/resend/`),

  revokeInvitation: (id: string) =>
    api.post(`/auth/invitations/${id}/cancel/`),
};

function toDateOnly(value?: string | null): string | undefined {
  if (!value) return undefined;
  return value.includes('T') ? value.split('T')[0] : value;
}

function mapBillingCycle(cycle?: string): string | undefined {
  if (!cycle) return undefined;
  if (cycle === 'one_time' || cycle === 'usage_based') return 'custom';
  return cycle;
}

function toSubscriptionWritePayload(data: Partial<Subscription> & Record<string, unknown>) {
  const licenses = Math.max(1, Number(data.total_licenses || 1));
  const cycleTotal =
    data.monthly_cost != null
      ? Number(data.monthly_cost)
      : Number(data.cost_per_unit || 0) * licenses;
  const vendorId =
    data.vendor_id ||
    (typeof data.vendor === 'string' ? data.vendor : data.vendor?.id);
  const ownerId =
    data.owner_id || (typeof data.owner === 'string' ? data.owner : data.owner?.id);

  return {
    name: data.name,
    description: data.description,
    vendor: vendorId || null,
    custom_category: data.custom_category,
    status: data.status,
    owner: ownerId || null,
    cost_per_unit: Number((cycleTotal / licenses).toFixed(2)),
    currency: data.currency,
    billing_cycle: mapBillingCycle(data.billing_cycle),
    total_licenses: Number(data.total_licenses || 1),
    used_licenses: Number(data.assigned_licenses ?? data.used_licenses ?? 0),
    start_date: toDateOnly(data.start_date),
    end_date: toDateOnly(data.end_date || data.contract_end_date),
    renewal_date: toDateOnly(data.renewal_date),
    cancellation_notice_days: data.cancellation_notice_days,
    auto_renew: data.auto_renew,
    notes: data.notes,
    tags: data.tags,
    login_url: data.login_url,
  };
}

function normalizeSubscription(raw: Record<string, unknown>): Subscription {
  const used = Number(raw.used_licenses ?? raw.assigned_licenses ?? 0);
  const vendor = raw.vendor;
  const vendorId =
    (raw.vendor_id as string | undefined) ||
    (typeof vendor === 'string' ? vendor : (vendor as Vendor | undefined)?.id);
  const owner = raw.owner;
  const ownerId =
    (raw.owner_id as string | undefined) ||
    (typeof owner === 'string' ? owner : (owner as User | undefined)?.id);
  return {
    ...(raw as unknown as Subscription),
    vendor_id: vendorId,
    owner_id: ownerId,
    assigned_licenses: used,
    used_licenses: used,
    monthly_cost: Number(raw.monthly_cost ?? 0),
    annual_cost: Number(raw.annual_cost ?? 0),
    cost_per_unit: Number(raw.cost_per_unit ?? 0),
  };
}

// ==================== Subscriptions API ====================

export const subscriptionsApi = {
  list: (params?: {
    status?: string;
    category?: string;
    department?: string;
    owner?: string;
    search?: string;
    ordering?: string;
    page?: number;
  }) =>
    api.get<PaginatedResponse<Subscription>>('/subscriptions/', { params }).then((data) => ({
      ...data,
      results: unwrapList(data).map((item) =>
        normalizeSubscription(item as unknown as Record<string, unknown>)
      ),
    })),

  get: (id: string) =>
    api.get<Subscription>(`/subscriptions/${id}/`).then((data) =>
      normalizeSubscription(data as unknown as Record<string, unknown>)
    ),

  create: (data: Partial<Subscription>) =>
    api
      .post<Subscription>('/subscriptions/', toSubscriptionWritePayload(data))
      .then((created) => normalizeSubscription(created as unknown as Record<string, unknown>)),

  update: (id: string, data: Partial<Subscription>) =>
    api
      .patch<Subscription>(`/subscriptions/${id}/`, toSubscriptionWritePayload(data))
      .then((updated) => normalizeSubscription(updated as unknown as Record<string, unknown>)),

  delete: (id: string) =>
    api.delete(`/subscriptions/${id}/`),

  cancel: (id: string, reason?: string) =>
    api.post(`/subscriptions/${id}/cancel/`, { reason }),

  renew: (id: string) =>
    api.post<Subscription>(`/subscriptions/${id}/renew/`),

  // Licenses
  getLicenses: (id: string) =>
    api.get<LicenseAssignment[]>(`/subscriptions/${id}/licenses/`),

  assignLicense: (id: string, data: { user_id: string; license_type?: string }) =>
    api.post<LicenseAssignment>(`/subscriptions/${id}/licenses/`, data),

  revokeLicense: (id: string, licenseId: string) =>
    api.delete(`/subscriptions/${id}/licenses/${licenseId}/`),

  // Usage
  getUsage: (id: string, params?: { period_type?: string; limit?: number }) =>
    api.get<UsageMetrics[]>(`/subscriptions/${id}/usage/`, { params }),

  // Costs
  getCosts: (id: string, params?: { limit?: number }) =>
    api.get<CostRecord[]>(`/subscriptions/${id}/costs/`, { params }),

  addCost: (id: string, data: Partial<CostRecord>) =>
    api.post<CostRecord>(`/subscriptions/${id}/costs/`, data),

  // Recommendations
  getRecommendations: (id: string) =>
    api.get<Recommendation[]>(`/subscriptions/${id}/recommendations/`),
};

// ==================== Vendors API ====================

export const vendorsApi = {
  list: (params?: { category?: string; search?: string }) =>
    api.get<PaginatedResponse<Vendor>>('/vendors/', { params }),

  get: (id: string) =>
    api.get<Vendor>(`/vendors/${id}/`),

  search: (query: string) =>
    api.get<Vendor[]>('/vendors/search/', { params: { q: query } }),
};

// ==================== Usage Metrics API ====================

export const usageApi = {
  list: (params?: {
    subscription?: string;
    period_type?: string;
    start_date?: string;
    end_date?: string;
  }) =>
    api.get<PaginatedResponse<UsageMetrics>>('/usage-metrics/', { params }),

  getAggregated: (params?: {
    period?: 'day' | 'week' | 'month';
    start_date?: string;
    end_date?: string;
  }) =>
    api.get<{
      total_active_users: number;
      total_logins: number;
      avg_session_duration: number;
      by_subscription: { subscription_id: string; name: string; active_users: number }[];
    }>('/usage-metrics/', { params }),

  track: (subscriptionId: string) =>
    api.post(`/usage-events/`, { subscription_id: subscriptionId, event_type: 'manual_track' }),
};

// ==================== Costs API ====================

export const costsApi = {
  list: (params?: {
    subscription?: string;
    start_date?: string;
    end_date?: string;
    status?: string;
  }) =>
    api.get<PaginatedResponse<CostRecord>>('/cost-records/', { params }),

  getSummary: (params?: {
    period?: 'month' | 'quarter' | 'year';
    group_by?: 'category' | 'department' | 'subscription';
  }) =>
    api.get<{
      total: number;
      by_category: CategoryBreakdown[];
      by_department: { department: string; spend: number; subscription_count?: number }[];
      trend: DashboardTrend[];
    }>('/analytics/spend/', { params }),
};

// ==================== Redundancy API ====================

export const redundancyApi = {
  list: () =>
    api.get<PaginatedResponse<RedundancyGroup>>('/redundancies/'),

  get: (id: string) =>
    api.get<RedundancyGroup>(`/redundancies/${id}/`),

  dismiss: (id: string, reason?: string) =>
    api.post(`/redundancies/${id}/dismiss/`, { reason }),

  resolve: (id: string) =>
    api.post(`/redundancies/${id}/start_consolidation/`),

  scan: () =>
    api.post<{ task_id: string }>('/redundancies/scan/'),
};

// ==================== Recommendations API ====================

function normalizeRecommendation(raw: Recommendation): Recommendation {
  const dto = raw as Omit<Recommendation, 'subscription'> & {
    subscription_name?: string;
    subscription?: Subscription | string;
    reviewed_at?: string;
  };
  const status = String(raw.status);
  const period = raw.savings_period || 'annual';
  return {
    ...raw,
    subscription: typeof dto.subscription === 'string' ? { id: dto.subscription, name: dto.subscription_name || '' } : dto.subscription,
    status: (status === 'completed' ? 'implemented' : status === 'rejected' ? 'dismissed' : status) as Recommendation['status'],
    estimated_savings: Number(raw.estimated_savings || 0),
    potential_savings: Number(raw.estimated_savings || 0) * (period === 'monthly' ? 12 : period === 'quarterly' ? 4 : 1),
    confirmed_savings: raw.confirmed_savings == null ? null : Number(raw.confirmed_savings),
    confidence_score: Number(raw.confidence_score || 0) / 100,
    implemented_at: raw.savings_confirmed_at,
  };
}

export const closureApi = {
  list: () => api.get<ClosureRequest[]>('/auth/closure-requests/'),
  create: (data: { scope: 'account' | 'workspace'; confirmation: string }) => api.post<ClosureRequest & { confirmation_email_sent: boolean }>('/auth/closure-requests/', data),
  confirm: (id: string, token: string) => api.post<ClosureRequest>(`/auth/closure-requests/${id}/confirm/`, { token }),
  resend: (id: string) => api.post<{ confirmation_email_sent: boolean }>(`/auth/closure-requests/${id}/resend/`),
  cancel: (id: string) => api.post<ClosureRequest>(`/auth/closure-requests/${id}/cancel/`),
};

export const recommendationsApi = {
  list: (params?: {
    status?: string;
    type?: string;
    priority?: string;
    subscription?: string;
  }) =>
    api.get<PaginatedResponse<Recommendation>>('/recommendations/', { params: { ...params, status: params?.status === 'implemented' ? 'completed' : params?.status === 'dismissed' ? 'rejected' : params?.status } }).then(data => ({ ...data, results: data.results.map(normalizeRecommendation) })),

  get: (id: string) =>
    api.get<Recommendation>(`/recommendations/${id}/`).then(normalizeRecommendation),

  approve: (id: string) =>
    api.post<Recommendation>(`/recommendations/${id}/approve/`).then(normalizeRecommendation),

  dismiss: (id: string, reason: string) =>
    api.post(`/recommendations/${id}/dismiss/`, { reason }),

  implement: (id: string, data: SavingsConfirmation) =>
    api.post<Recommendation>(`/recommendations/${id}/implement/`, data).then(normalizeRecommendation),

  generate: () =>
    api.post<{ task_id: string }>('/recommendations/generate/'),

  getQuickWins: (limit?: number) =>
    api.get<Recommendation[]>('/recommendations/quick-wins/', { params: { limit } }).then(data => data.map(normalizeRecommendation)),

  getSavingsSummary: () =>
    api.get<{
      total_potential: number;
      implemented: number;
      currency: string;
      by_type: { type: string; count: number; savings: number }[];
    }>('/recommendations/savings-summary/'),
};

// ==================== Workflows API ====================

export const workflowsApi = {
  list: () =>
    api.get<PaginatedResponse<Workflow>>('/workflows/'),

  get: (id: string) =>
    api.get<Workflow>(`/workflows/${id}/`),

  create: (data: Partial<Workflow>) =>
    api.post<Workflow>('/workflows/', data),

  update: (id: string, data: Partial<Workflow>) =>
    api.patch<Workflow>(`/workflows/${id}/`, data),

  delete: (id: string) =>
    api.delete(`/workflows/${id}/`),

  toggle: (id: string) =>
    api.post<Workflow>(`/workflows/${id}/toggle/`),

  run: (id: string) =>
    api.post<WorkflowExecution>(`/workflows/${id}/run/`),

  getExecutions: (id: string) =>
    api.get<WorkflowExecution[]>(`/workflows/${id}/executions/`),

  listExecutions: () =>
    api.get<PaginatedResponse<WorkflowExecution>>('/workflow-executions/'),
};

// ==================== Alerts API ====================

export const alertsApi = {
  getRenewals: (params?: { days?: number }) =>
    api.get<PaginatedResponse<RenewalAlert>>('/alerts/', { params: { ...params, alert_type: 'renewal' } }).then((data) => data.results || []),

  listRenewalAlerts: (params?: { days?: number }) =>
    api.get<PaginatedResponse<RenewalAlert>>('/alerts/', { params: { ...params, alert_type: 'renewal' } }),

  dismissRenewal: (id: string) =>
    api.post(`/alerts/${id}/take_action/`, { action: 'resolve' }),

  dismissRenewalAlert: (id: string) =>
    api.post<RenewalAlert>(`/alerts/${id}/take_action/`, { action: 'resolve' }),

  acknowledgeRenewalAlert: (id: string) =>
    api.post<RenewalAlert>(`/alerts/${id}/take_action/`, { action: 'acknowledge' }),

  getBudgets: () =>
    api.get<BudgetAlert[]>('/budgets/'),

  listBudgetAlerts: () =>
    api.get<PaginatedResponse<BudgetAlert>>('/budgets/'),

  createBudgetAlert: (data: Partial<BudgetAlert>) =>
    api.post<BudgetAlert>('/budgets/', data),

  dismissBudget: (id: string) =>
    api.delete(`/budgets/${id}/`),

  deleteBudgetAlert: (id: string) =>
    api.delete(`/budgets/${id}/`),
};

// ==================== Integrations API ====================

export const integrationsApi = {
  list: () =>
    api.get<Integration[] | PaginatedResponse<Integration>>('/integrations/').then(unwrapList),

  get: (id: string) =>
    api.get<Integration>(`/integrations/${id}/`),

  create: (data: Partial<Integration>) =>
    api.post<Integration>('/integrations/', data),

  update: (id: string, data: Partial<Integration>) =>
    api.patch<Integration>(`/integrations/${id}/`, data),

  delete: (id: string) =>
    api.delete(`/integrations/${id}/`),

  sync: (id: string) =>
    api.post<{ sync_id: string }>(`/integrations/${id}/sync/`),

  test: (id: string) =>
    api.post<{ message: string; task_id: string }>(`/integrations/${id}/test/`).then((data) => ({
      success: true,
      message: data.message,
    })),

  getGoogleAuthUrl: () =>
    api.get<{ auth_url: string }>('/integrations/google/setup/'),

  completeGoogleOAuth: (code: string, state: string) =>
    api.post<{ message: string; integration_id: string }>('/integrations/google/callback/', { code, state }),

  getMicrosoftAuthUrl: () =>
    api.get<{ auth_url: string }>('/integrations/microsoft/setup/'),

  completeMicrosoftOAuth: (code: string, state: string) =>
    api.post<{ message: string; integration_id: string }>('/integrations/microsoft/callback/', { code, state }),

  getProviderAuthUrl: (provider: string) =>
    api.get<{ auth_url: string }>(`/integrations/${provider}/setup/`),

  completeProviderOAuth: (provider: string, code: string, state: string) =>
    api.post<{ message: string; integration_id: string }>(`/integrations/${provider}/callback/`, { code, state }),

  // Bank Accounts (Plaid)
  getBankAccounts: () =>
    api.get<BankAccount[] | PaginatedResponse<BankAccount>>('/integrations/bank-accounts/').then(unwrapList),

  listBankAccounts: () =>
    api.get<PaginatedResponse<BankAccount>>('/integrations/bank-accounts/'),

  createPlaidLink: () =>
    api.post<{ link_token: string }>('/integrations/bank-accounts/plaid_link_token/'),

  exchangePlaidToken: (publicToken: string) =>
    api.post<{ message: string; integration_id: string }>(
      '/integrations/bank-accounts/plaid_exchange_token/',
      { public_token: publicToken },
    ),

  syncBankAccount: (id: string) =>
    api.post(`/integrations/bank-accounts/${id}/sync/`),

  deleteBankAccount: (id: string) =>
    api.delete(`/integrations/bank-accounts/${id}/`),

  // Email scan
  listEmailScans: () =>
    api.get<EmailScanConfig[] | PaginatedResponse<EmailScanConfig>>('/integrations/email-scan/').then(unwrapList),

  createEmailScan: (data: Partial<EmailScanConfig>) =>
    api.post<EmailScanConfig>('/integrations/email-scan/', data),

  updateEmailScan: (id: string, data: Partial<EmailScanConfig>) =>
    api.patch<EmailScanConfig>(`/integrations/email-scan/${id}/`, data),

  scanEmailsNow: (id: string) =>
    api.post<{ message: string; task_id: string }>(`/integrations/email-scan/${id}/scan_now/`),

  // Transactions
  getTransactions: (params?: {
    bank_account?: string;
    is_recurring?: boolean;
    unmatched?: boolean;
    start_date?: string;
    end_date?: string;
  }) =>
    api.get<PaginatedResponse<BankTransaction>>('/integrations/transactions/', { params }),

  matchTransaction: (id: string, subscriptionId: string) =>
    api.post(`/integrations/transactions/${id}/match/`, { subscription_id: subscriptionId }),

  // Webhooks
  getWebhooks: () =>
    api.get<Webhook[]>('/integrations/webhooks/'),

  listWebhooks: () =>
    api.get<PaginatedResponse<Webhook>>('/integrations/webhooks/'),

  createWebhook: (data: Partial<Webhook>) =>
    api.post<Webhook>('/integrations/webhooks/', data),

  updateWebhook: (id: string, data: Partial<Webhook>) =>
    api.patch<Webhook>(`/integrations/webhooks/${id}/`, data),

  deleteWebhook: (id: string) =>
    api.delete(`/integrations/webhooks/${id}/`),

  testWebhook: (id: string) =>
    api.post<{ success: boolean }>(`/integrations/webhooks/${id}/test/`),

  // SSO
  getSSOConnections: () =>
    api.get<SSOConnection[]>('/integrations/sso/'),

  listSSOConnections: () =>
    api.get<PaginatedResponse<SSOConnection>>('/integrations/sso/'),

  createSSOConnection: (data: Partial<SSOConnection>) =>
    api.post<SSOConnection>('/integrations/sso/', data),

  deleteSSOConnection: (id: string) =>
    api.delete(`/integrations/sso/${id}/`),

  // Slack
  getSlackNotifications: () =>
    api.get<SlackNotification[]>('/integrations/slack/'),

  createSlackNotification: (data: Partial<SlackNotification>) =>
    api.post<SlackNotification>('/integrations/slack/', data),

  updateSlackNotification: (id: string, data: Partial<SlackNotification>) =>
    api.patch<SlackNotification>(`/integrations/slack/${id}/`, data),

  deleteSlackNotification: (id: string) =>
    api.delete(`/integrations/slack/${id}/`),

  testSlackNotification: (id: string) =>
    api.post<{ success: boolean }>(`/integrations/slack/${id}/test/`),

  connectSlack: (data: { webhook_url: string; channel_name: string }) =>
    api.post<{ message: string; integration_id: string }>('/integrations/slack/connect/', data),

  connectTeams: (data: { webhook_url: string; channel_name: string }) =>
    api.post<{ message: string; integration_id: string }>('/integrations/teams/connect/', data),

  connectOkta: (data: { domain: string; api_token: string }) =>
    api.post<{ message: string; integration_id: string }>('/integrations/okta/connect/', data),

  connectAzureAd: (data: { tenant_id: string; client_id: string; client_secret: string }) =>
    api.post<{ message: string; integration_id: string }>('/integrations/azure-ad/connect/', data),
};

// ==================== Security API ====================

export const securityApi = {
  // API Keys
  getAPIKeys: () =>
    api.get<APIKey[]>('/security/api-keys/'),

  listApiKeys: () =>
    api.get<PaginatedResponse<APIKey>>('/security/api-keys/'),

  createAPIKey: (data: { name: string; scopes: string[]; expires_at?: string }) =>
    api.post<APIKey & { key: string }>('/security/api-keys/', data),

  createApiKey: (data: { name: string; scopes?: string[]; scope?: string; expires_at?: string }) =>
    api.post<APIKey & { key: string; secret?: string }>('/security/api-keys/', {
      name: data.name,
      scope: data.scope || data.scopes?.[0] || 'read',
      expires_at: data.expires_at,
    }),

  revokeAPIKey: (id: string) =>
    api.post(`/security/api-keys/${id}/revoke/`),

  revokeApiKey: (id: string) =>
    api.post(`/security/api-keys/${id}/revoke/`),

  regenerateAPIKey: (id: string) =>
    api.post<{ key: string }>(`/security/api-keys/${id}/regenerate/`),

  // MFA
  getMFADevices: () =>
    api.get<MFADevice[]>('/security/mfa/'),

  listMfaDevices: () =>
    api.get<PaginatedResponse<MFADevice>>('/security/mfa/'),

  setupTOTP: () =>
    api.post<{ device_id: string; secret?: string; qr_code?: string }>('/security/mfa/setup/', {
      type: 'totp',
    }),

  setupMFA: (type: string) =>
    api.post<{ device_id: string; secret?: string; qr_code?: string; message?: string }>(
      '/security/mfa/setup/',
      { type },
    ),

  verifyMFA: (deviceId: string, code: string) =>
    api.post<{ message: string; is_primary: boolean }>(`/security/mfa/${deviceId}/verify/`, { code }),

  verifyTOTP: (code: string) =>
    api.post<{ success: boolean }>('/security/mfa/verify/', { type: 'totp', code }),

  setupSMS: (phone: string) =>
    api.post<{ device_id: string; message?: string }>('/security/mfa/setup/', {
      type: 'sms',
      phone_number: phone,
    }),

  verifySMS: (code: string) =>
    api.post<{ success: boolean }>('/security/mfa/verify/', { type: 'sms', code }),

  setupEmail: () =>
    api.post<{ device_id: string; message?: string }>('/security/mfa/setup/', { type: 'email' }),

  verifyEmail: (code: string) =>
    api.post<{ success: boolean }>('/security/mfa/verify/', { type: 'email', code }),

  removeMFADevice: (id: string) =>
    api.delete(`/security/mfa/${id}/`),

  removeMfaDevice: (id: string) =>
    api.delete(`/security/mfa/${id}/`),

  // Sessions
  getSessions: () =>
    api.get<Session[]>('/security/sessions/'),

  listSessions: () =>
    api.get<PaginatedResponse<Session>>('/security/sessions/'),

  terminateSession: (id: string) =>
    api.post(`/security/sessions/${id}/terminate/`),

  revokeSession: (id: string) =>
    api.post(`/security/sessions/${id}/terminate/`),

  terminateAllSessions: () =>
    api.post('/security/sessions/terminate_all/'),

  revokeAllSessions: () =>
    api.post('/security/sessions/terminate_all/'),

  // Security Settings
  getSettings: () =>
    api.get<SecuritySettings>('/security/settings/'),

  updateSettings: (data: Partial<SecuritySettings>) =>
    api.patch<SecuritySettings>('/security/settings/', data),

  // Audit Logs
  getAuditLogs: (params?: {
    user?: string;
    action?: string;
    resource_type?: string;
    start_date?: string;
    end_date?: string;
    page?: number;
  }) =>
    api.get<PaginatedResponse<AuditLog>>('/security/access-logs/', { params }),

  // Dashboard
  getSecurityDashboard: () =>
    api.get<{
      mfa_adoption: number;
      active_sessions: number;
      recent_login_attempts: number;
      api_key_count: number;
      suspicious_activities: number;
    }>('/security/dashboard/'),
};

// ==================== Backups API ====================

export const backupsApi = {
  // Schedules
  getSchedules: () =>
    api.get<BackupSchedule[] | PaginatedResponse<BackupSchedule>>('/backups/schedules/').then(unwrapList),

  createSchedule: (data: Partial<BackupSchedule>) =>
    api.post<BackupSchedule>('/backups/schedules/', data),

  updateSchedule: (id: string, data: Partial<BackupSchedule>) =>
    api.patch<BackupSchedule>(`/backups/schedules/${id}/`, data),

  deleteSchedule: (id: string) =>
    api.delete(`/backups/schedules/${id}/`),

  // Backups
  getBackups: () =>
    api.get<Backup[] | PaginatedResponse<Backup>>('/backups/backups/').then(unwrapList),

  createBackup: (scheduleId?: string) =>
    api.post<{ backup_id: string }>(scheduleId ? `/backups/schedules/${scheduleId}/run_now/` : '/backups/backups/create_manual/', {}).then(result => api.get<Backup>(`/backups/backups/${result.backup_id}/`)),

  downloadBackup: (id: string) =>
    api.get<{ download_url: string }>(`/backups/backups/${id}/download/`),

  restoreBackup: (id: string) =>
    api.post<{ task_id: string }>(`/backups/backups/${id}/restore/`, { confirm: true }),

  deleteBackup: (id: string) =>
    api.delete(`/backups/backups/${id}/`),

  // Exports
  getExports: () =>
    api.get<DataExport[] | PaginatedResponse<DataExport>>('/backups/exports/').then(unwrapList),

  createExport: (data: {
    format: string;
    export_type?: string;
    data_types?: string[];
    filters?: Record<string, unknown>;
    date_from?: string;
    date_to?: string;
  }) =>
    api.post<DataExport>('/backups/exports/', data),

  downloadExport: async (id: string) => {
    const response = await api.client.get(`/backups/exports/${id}/download/`, {
      responseType: 'blob',
    });
    return response.data as Blob;
  },

  // Imports
  getImports: () =>
    api.get<ImportJob[] | PaginatedResponse<ImportJob>>('/backups/imports/').then(unwrapList),

  createImport: (file: File, importType: string) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('import_type', importType);
    return api.post<ImportJob>('/backups/imports/', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  previewImport: (id: string) =>
    api.get<{
      headers: string[];
      sample_rows: string[][];
      total_rows: number;
    }>(`/backups/imports/${id}/preview/`),

  setImportMapping: (id: string, mapping: Record<string, string>) =>
    api.post(`/backups/imports/${id}/set_mapping/`, { field_mapping: mapping }),

  startImport: (id: string) =>
    api.post<ImportJob>(`/backups/imports/${id}/start/`),

  cancelImport: (id: string) =>
    api.post(`/backups/imports/${id}/cancel/`),

  // Data Retention
  getRetentionPolicy: () =>
    api.get<{
      audit_logs_days: number;
      usage_data_days: number;
      backup_retention_days: number;
    }>('/backups/retention/'),

  updateRetentionPolicy: (data: {
    audit_logs_days?: number;
    usage_data_days?: number;
    backup_retention_days?: number;
  }) =>
    api.patch('/backups/retention/', data),
};

// ==================== Notifications API ====================

export const notificationsApi = {
  list: async (params?: { unread_only?: boolean; is_read?: boolean }) => {
    const data = await api.get<Notification[] | PaginatedResponse<Notification>>(
      '/auth/notifications/',
      { params },
    );
    if (Array.isArray(data)) {
      return data;
    }
    return data.results || [];
  },

  markAsRead: (id: string) =>
    api.post(`/auth/notifications/${id}/mark_read/`),

  markAllAsRead: () =>
    api.post('/auth/notifications/mark_all_read/'),

  delete: (id: string) =>
    api.delete(`/auth/notifications/${id}/`),

  getUnreadCount: () =>
    api.get<{ count: number }>('/auth/notifications/unread_count/'),
};

// ==================== Dashboard API ====================

export const dashboardApi = {
  getStats: () =>
    api.get<DashboardStats>('/dashboard/'),

  getTrends: (params?: { period?: 'week' | 'month' | 'quarter' | 'year' }) =>
    api.get<{ trend?: Array<Partial<DashboardTrend> & Record<string, unknown>> } | DashboardTrend[]>(
      '/analytics/trend/',
      { params: { months: params?.period === 'year' ? 12 : params?.period === 'quarter' ? 3 : 6 } }
    ).then((data) => {
      const rows = Array.isArray(data) ? data : data?.trend || [];
      return rows.map((item) => {
        const trend = item as Partial<DashboardTrend> & Record<string, unknown>;
        return {
          period: String(trend.period ?? ''),
          date: String(trend.date ?? trend.period ?? ''),
          cost: Number((trend.spend as number | undefined) ?? trend.cost ?? 0),
          amount: Number((trend.spend as number | undefined) ?? trend.amount ?? 0),
          subscription_count: Number(trend.subscription_count ?? 0),
        };
      });
    }),

  getCategoryBreakdown: () =>
    api.get<{ by_category: CategoryBreakdown[] }>('/analytics/spend/').then((data) =>
      (data?.by_category || []).map((item: unknown): CategoryBreakdown => {
        const category = item as Partial<CategoryBreakdown> & Record<string, unknown>;
        return {
          category: (category.category ?? 'other') as CategoryBreakdown['category'],
          count: Number((category.subscription_count as number | undefined) ?? category.count ?? 0),
          cost: Number((category.spend as number | undefined) ?? category.cost ?? 0),
          avg_utilization: Number(category.avg_utilization ?? 0),
        };
      })
    ),

  getTopSpend: (limit?: number) =>
    api.get<{ top_subscriptions: Subscription[] }>('/analytics/spend/', { params: { limit } }).then((data) =>
      data?.top_subscriptions || []
    ),

  getLowUtilization: (threshold?: number, limit?: number) =>
    api.get<Subscription[] | PaginatedResponse<Subscription>>('/subscriptions/low_utilization/', {
      params: { threshold: threshold || 30, limit },
    }).then((data) =>
      unwrapList(data).map((item) => normalizeSubscription(item as unknown as Record<string, unknown>))
    ),

  getUpcomingRenewals: (days?: number) =>
    api.get<Subscription[] | PaginatedResponse<Subscription>>('/subscriptions/upcoming_renewals/', {
      params: { days: days || 30 },
    }).then((data) =>
      unwrapList(data).map((item) => normalizeSubscription(item as unknown as Record<string, unknown>))
    ),

  getOptimizationReport: () =>
    api.get<{
      generated_at: string;
      summary: {
        total_subscriptions: number;
        total_monthly_spend: number;
        avg_utilization: number;
        pending_recommendations: number;
        potential_monthly_savings: number;
      };
      by_category: Record<string, {
        count: number;
        total_cost: number;
        subscriptions: { name: string; cost: number; utilization: number }[];
      }>;
      top_recommendations: {
        subscription: string;
        type: string;
        title: string;
        savings: number;
        priority: string;
      }[];
      low_utilization: { name: string; utilization: number; cost: number }[];
      upcoming_renewals: { name: string; renewal_date: string; cost: number }[];
    }>('/dashboard/'),
};

// ==================== Discovery API ====================

export const discoveryApi = {
  scan: (source: 'email' | 'bank' | 'sso' | 'all') =>
    api.post<{ task_id: string }>('/discovery/scan/', { source }),

  getScanStatus: (taskId: string) =>
    api.get<{
      status: 'pending' | 'running' | 'completed' | 'failed';
      progress: number;
      found_count: number;
      message?: string;
    }>(`/discovery/status/${taskId}/`),

  getPendingDiscoveries: () =>
    api.get<{
      id: string;
      name: string;
      vendor_match?: Vendor;
      source: string;
      confidence: number;
      raw_data: Record<string, unknown>;
      created_at: string;
    }[]>('/discovery/pending/'),

  confirmDiscovery: (id: string, data?: Partial<Subscription>) =>
    api.post<Subscription>(`/discovery/${id}/confirm/`, data),

  dismissDiscovery: (id: string) =>
    api.post(`/discovery/${id}/dismiss/`),
};
