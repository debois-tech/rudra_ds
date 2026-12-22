'use client'

import { format } from 'date-fns'
import { LoadFailed, SettingRow, SettingsSkeleton, SettingsTitle, useAccount } from '../_components/settings-ui'

// Read-only: shows the account and school details, nothing here can be edited.
export default function ProfileSettings() {
  const account = useAccount()
  return (
    <>
      <SettingsTitle>Profile</SettingsTitle>
      {account === 'loading' ? <SettingsSkeleton rows={7} /> : account === 'error' ? <LoadFailed /> : (
        <>
          <SettingRow label="Full name">{account.profile.full_name || '—'}</SettingRow>
          <SettingRow label="Email">{account.profile.email || '—'}</SettingRow>
          <SettingRow label="Role">{account.profile.role === 'super_admin' ? 'Platform admin' : 'School staff'}</SettingRow>
          <SettingRow label="Account status">{account.profile.is_active ? 'Active' : 'Inactive'}</SettingRow>
          <SettingRow label="Member since">{format(new Date(account.profile.created_at), 'dd MMM yyyy')}</SettingRow>
          <SettingRow label="School">{account.org?.name || '—'}</SettingRow>
          <SettingRow label="School phone">{account.org?.phone || '—'}</SettingRow>
          <SettingRow label="School email">{account.org?.email || '—'}</SettingRow>
          <SettingRow label="School address">{account.org?.address || '—'}</SettingRow>
        </>
      )}
    </>
  )
}
