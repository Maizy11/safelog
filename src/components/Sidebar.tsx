import React from 'react';
import { tr } from '../i18n';
import { Language, PageKey, User, UserRole } from '../types';
import { daysUntil, getAllowedPagesForRole } from '../utils/helpers';
import { SafeLogLogo } from './SafeLogLogo';

interface SidebarProps {
  lang: Language;
  onChangeLang: (lang: Language) => void;
  user: User;
  activePage: PageKey;
  onNavigate: (page: PageKey) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  alertCount: number;
  onLogout: () => void;
}

interface NavItemDef {
  key: PageKey;
  labelKey: string;
  icon: string;
  isNew?: boolean;
  badgeCount?: number;
}

export function getWorkspaceLabelKey(role: UserRole): string {
  switch (role) {
    case 'Admin':
      return 'wsAdmin';
    case 'Production Staff':
      return 'wsProduction';
    case 'QA/QC Manager':
      return 'wsQa';
    case 'Auditor':
    case 'Lead Auditor':
      return 'wsAuditor';
    case 'Top Management':
      return 'wsMgmt';
  }
}

export const Sidebar: React.FC<SidebarProps> = ({
  lang,
  onChangeLang,
  user,
  activePage,
  onNavigate,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  alertCount,
  onLogout,
}) => {
  const allowedPages = getAllowedPagesForRole(user.role);

  const initials = user.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0].toUpperCase())
    .join('');

  const allGroups: { groupLabelKey?: string; items: NavItemDef[] }[] = [
    {
      items: [
        {
          key: 'dashboard',
          labelKey: 'navDashboard',
          icon: 'bi-grid-1x2',
          badgeCount: alertCount > 0 ? alertCount : undefined,
        },
      ],
    },
    {
      groupLabelKey: 'groupDailyWork',
      items: [
        { key: 'log-ccp', labelKey: 'navLogCcp', icon: 'bi-thermometer-half' },
        {
          key: 'receive-materials',
          labelKey: 'navReceiveMaterials',
          icon: 'bi-box-arrow-in-down',
        },
        { key: 'batches', labelKey: 'navBatches', icon: 'bi-diagram-3' },
        { key: 'suppliers', labelKey: 'navSuppliers', icon: 'bi-truck' },
      ],
    },
    {
      groupLabelKey: 'groupQualityAudit',
      items: [
        {
          key: 'compliance-templates',
          labelKey: 'navComplianceTemplates',
          icon: 'bi-card-checklist',
        },
        { key: 'traceability', labelKey: 'navTraceability', icon: 'bi-search' },
        { key: 'audits', labelKey: 'navAudits', icon: 'bi-clipboard-check' },
        { key: 'ncr', labelKey: 'navNcr', icon: 'bi-exclamation-diamond' },
        { key: 'reports', labelKey: 'navReports', icon: 'bi-file-earmark-text' },
        {
          key: 'audit-trail',
          labelKey: 'navAuditTrail',
          icon: 'bi-shield-lock',
        },
      ],
    },
    {
      groupLabelKey: 'groupQualityInsights',
      items: [
        {
          key: 'quality-trends',
          labelKey: 'navQualityTrends',
          icon: 'bi-graph-up',
          isNew: true,
        },
        {
          key: 'quality-gates',
          labelKey: 'navQualityGates',
          icon: 'bi-signpost-split',
          isNew: true,
        },
        {
          key: 'process-capability',
          labelKey: 'navProcessCapability',
          icon: 'bi-activity',
          isNew: true,
        },
        {
          key: 'production-performance',
          labelKey: 'navProductionPerformance',
          icon: 'bi-speedometer2',
          isNew: true,
        },
        {
          key: 'inventory',
          labelKey: 'navInventory',
          icon: 'bi-boxes',
          isNew: true,
        },
      ],
    },
    {
      groupLabelKey: 'groupSetup',
      items: [
        { key: 'products', labelKey: 'navProducts', icon: 'bi-box-seam' },
        { key: 'factory-config', labelKey: 'navFactoryConfig', icon: 'bi-sliders' },
        { key: 'users', labelKey: 'navUsers', icon: 'bi-people' },
      ],
    },
  ];

  // Filter items and drop empty groups based on user role
  const visibleGroups = allGroups
    .map((grp) => ({
      ...grp,
      items: grp.items.filter((item) => allowedPages.has(item.key)),
    }))
    .filter((grp) => grp.items.length > 0);

  const handleSelect = (key: PageKey) => {
    onNavigate(key);
    onCloseMobile();
  };

  return (
    <>
      <div
        className={`sl-overlay ${mobileOpen ? 'active' : ''}`}
        onClick={onCloseMobile}
      />
      <aside
        className={`sl-sidebar sl-no-print ${collapsed ? 'collapsed' : ''} ${
          mobileOpen ? 'mobile-open' : ''
        }`}
        aria-label="Sidebar Navigation"
      >
        {/* Header */}
        <div className="sl-sidebar-header">
          <div className="d-flex align-items-center gap-2 min-w-0">
            <SafeLogLogo size={38} />
            {!collapsed && (
              <div className="min-w-0">
                <div
                  className="fw-semibold text-white"
                  style={{ fontSize: '15px', letterSpacing: '0.02em' }}
                >
                  {tr(lang, 'appName')}
                </div>
                <div
                  className="text-truncate"
                  style={{
                    fontSize: '11.5px',
                    color: '#94A3B8',
                    lineHeight: 1.3,
                  }}
                >
                  {tr(lang, getWorkspaceLabelKey(user.role))}
                </div>
              </div>
            )}
          </div>
          <button
            type="button"
            className="btn btn-sm d-none d-lg-inline-flex align-items-center justify-content-center"
            style={{
              color: '#94A3B8',
              border: '1px solid #1E293B',
              padding: '4px 7px',
              borderRadius: '6px',
            }}
            onClick={onToggleCollapse}
            aria-label="Toggle sidebar"
          >
            <i
              className={`bi ${
                collapsed ? 'bi-chevron-right' : 'bi-chevron-left'
              }`}
            />
          </button>
          <button
            type="button"
            className="btn btn-sm d-lg-none"
            style={{ color: '#CBD5E1', padding: '4px 6px' }}
            onClick={onCloseMobile}
            aria-label="Close menu"
          >
            <i className="bi bi-x-lg" />
          </button>
        </div>

        {/* Role-Separated Navigation */}
        <nav className="sl-sidebar-nav">
          {visibleGroups.map((grp, gIdx) => (
            <div key={gIdx}>
              {grp.groupLabelKey && !collapsed && (
                <div className="sl-nav-group-label">
                  {tr(lang, grp.groupLabelKey)}
                </div>
              )}
              {grp.items.map((item) => {
                const isActive = activePage === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    className={`sl-nav-item ${isActive ? 'active' : ''}`}
                    onClick={() => handleSelect(item.key)}
                    title={collapsed ? tr(lang, item.labelKey) : undefined}
                  >
                    <i className={`bi ${item.icon}`} />
                    {!collapsed && (
                      <span className="d-flex align-items-center justify-content-between w-100 min-w-0 gap-2">
                        <span className="text-truncate">
                          {tr(lang, item.labelKey)}
                        </span>
                        {item.badgeCount !== undefined && (
                          <span
                            className="mono"
                            style={{
                              fontSize: '11px',
                              fontWeight: 600,
                              color: '#FCA5A5',
                              backgroundColor: 'rgba(220, 38, 38, 0.18)',
                              padding: '1px 6px',
                              borderRadius: '6px',
                            }}
                          >
                            {item.badgeCount}
                          </span>
                        )}
                        {item.isNew && (
                          <span className="sl-badge-new">
                            {tr(lang, 'newBadge')}
                          </span>
                        )}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Footer */}
        <div className="sl-sidebar-footer">
          <div className="d-flex align-items-center gap-2 mb-2">
            <div
              className="d-flex align-items-center justify-content-center fw-semibold flex-shrink-0"
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '8px',
                backgroundColor: '#1E293B',
                color: '#F8FAFC',
                fontSize: '12.5px',
                border: '1px solid #334155',
              }}
            >
              {initials}
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div
                  className="text-white fw-medium text-truncate"
                  style={{ fontSize: '13.5px' }}
                >
                  {user.name}
                </div>
                <div
                  className="text-truncate"
                  style={{ fontSize: '12px', color: '#94A3B8' }}
                >
                  {user.role}
                  {user.factoryName ? ` · ${user.factoryName}` : ''}
                </div>
                {user.trialEndsAt && (
                  <div
                    className="mono"
                    style={{ fontSize: '11px', color: '#4ADE80' }}
                  >
                    {Math.max(0, daysUntil(user.trialEndsAt))}{' '}
                    {tr(lang, 'pilotDaysLeft')}
                  </div>
                )}
              </div>
            )}
          </div>

          {!collapsed && (
            <div className="d-flex align-items-center gap-2 mt-2">
              <select
                aria-label={tr(lang, 'language')}
                className="form-select form-select-sm"
                style={{
                  backgroundColor: '#1E293B',
                  borderColor: '#334155',
                  color: '#E2E8F0',
                  fontSize: '12.5px',
                  minHeight: '32px',
                  padding: '4px 8px',
                }}
                value={lang}
                onChange={(e) => onChangeLang(e.target.value as Language)}
              >
                <option value="en">English</option>
                <option value="ms">Bahasa Melayu</option>
                <option value="zh">中文</option>
              </select>
              <button
                type="button"
                className="btn btn-sm text-nowrap"
                style={{
                  color: '#FCA5A5',
                  borderColor: '#334155',
                  backgroundColor: 'transparent',
                  padding: '4px 10px',
                  fontSize: '12.5px',
                }}
                onClick={onLogout}
              >
                <i className="bi bi-box-arrow-right me-1" />
                {tr(lang, 'logout')}
              </button>
            </div>
          )}
          {collapsed && (
            <button
              type="button"
              className="btn btn-sm w-100 mt-1"
              style={{ color: '#FCA5A5', padding: '4px' }}
              onClick={onLogout}
              title={tr(lang, 'logout')}
              aria-label={tr(lang, 'logout')}
            >
              <i className="bi bi-box-arrow-right" />
            </button>
          )}
        </div>
      </aside>
    </>
  );
};
