'use client'

import { LoadFailed, SettingGroup, SettingRow, SettingsSkeleton, SettingsTitle, useAccount } from '../_components/settings-ui'

// There is no branches table yet (multi-branch is planned), so each school is one branch: the school itself.
export default function BranchesSettings() {
  const account = useAccount()
  return (
    <>
      <SettingsTitle>Branches</SettingsTitle>
      {account === 'loading' ? <SettingsSkeleton rows={3} /> : account === 'error' ? <LoadFailed /> : (
        <SettingGroup>
          <SettingRow label="Total branches">1</SettingRow>
          <SettingRow label="Main branch">{account.org?.name || '—'}</SettingRow>
          <SettingRow label="Address" wide>{account.org?.address || '—'}</SettingRow>
        </SettingGroup>
      )}
    </>
  )
}
