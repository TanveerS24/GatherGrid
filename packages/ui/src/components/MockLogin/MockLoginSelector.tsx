import React from 'react';
import { Badge, type BadgeVariant } from '../Badge/index.js';
import styles from './MockLoginSelector.module.css';

export interface MockAccount {
  role: 'participant' | 'organizer' | 'admin';
  name: string;
  email: string;
  password: string;
  totp?: string;
  label: string;
  description: string;
  emoji: string;
  badgeVariant: BadgeVariant;
}

export const DEFAULT_MOCK_ACCOUNTS: MockAccount[] = [
  {
    role: 'participant',
    name: 'Jordan Taylor',
    email: 'participant@gathergrid.com',
    password: 'UserPass123!',
    label: 'Participant',
    description: 'Casual city explorer & sports fan',
    emoji: '🏃',
    badgeVariant: 'info',
  },
  {
    role: 'organizer',
    name: 'Sarah Jenkins',
    email: 'host.sarah@bayareaoutdoors.com',
    password: 'HostPass123!',
    label: 'Organizer',
    description: 'Bay Area Outdoor Club host',
    emoji: '🎪',
    badgeVariant: 'primary',
  },
  {
    role: 'admin',
    name: 'Platform Admin',
    email: 'admin@gathergrid.com',
    password: 'AdminPass123!',
    totp: '123456',
    label: 'Admin',
    description: 'Staff trust & safety moderator',
    emoji: '🛡️',
    badgeVariant: 'danger',
  },
];

export interface MockLoginSelectorProps {
  /**
   * Callback invoked when a mock account is selected.
   * autoSubmit indicates whether to submit the form immediately or just fill inputs.
   */
  onSelect: (account: MockAccount, autoSubmit: boolean) => void;
  /** Role to highlight as recommended for the current portal */
  activeRole?: 'participant' | 'organizer' | 'admin';
  /** Role currently undergoing login, to show a spinner / loading state */
  loadingRole?: string | null;
  className?: string;
}

export const MockLoginSelector: React.FC<MockLoginSelectorProps> = ({
  onSelect,
  activeRole,
  loadingRole = null,
  className = '',
}) => {
  return (
    <div className={[styles.container, className].filter(Boolean).join(' ')}>
      <div className={styles.header}>
        <div className={styles.title}>
          <span>⚡</span>
          <span>Quick Demo Logins</span>
        </div>
        <span className={styles.subtitle}>Click to log in instantly</span>
      </div>

      <div className={styles.accountList}>
        {DEFAULT_MOCK_ACCOUNTS.map((account) => {
          const isRecommended = activeRole === account.role;
          const isLoading = loadingRole === account.role;

          return (
            <div
              key={account.role}
              className={[
                styles.accountCard,
                isRecommended ? styles.recommended : '',
              ].filter(Boolean).join(' ')}
            >
              <div className={styles.accountInfo}>
                <span className={styles.emojiBadge} aria-hidden="true">
                  {account.emoji}
                </span>
                <div className={styles.userDetails}>
                  <div className={styles.nameRow}>
                    <span>{account.name}</span>
                    <Badge variant={account.badgeVariant} size="sm">
                      {account.label}
                    </Badge>
                    {isRecommended && (
                      <Badge variant="success" size="sm">
                        Recommended
                      </Badge>
                    )}
                  </div>
                  <span className={styles.email} title={account.email}>
                    {account.email}
                  </span>
                </div>
              </div>

              <div className={styles.actions}>
                <button
                  type="button"
                  className={styles.quickBtn}
                  aria-label={`Fill ${account.name} credentials`}
                  title="Fill credentials into form without logging in"
                  disabled={Boolean(loadingRole)}
                  onClick={() => onSelect(account, false)}
                >
                  Fill
                </button>
                <button
                  type="button"
                  className={[styles.quickBtn, styles.loginBtn].join(' ')}
                  aria-label={`Log in immediately as ${account.name}`}
                  title={`Log in immediately as ${account.name}`}
                  disabled={Boolean(loadingRole)}
                  onClick={() => onSelect(account, true)}
                >
                  {isLoading ? '...' : 'Log In'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
