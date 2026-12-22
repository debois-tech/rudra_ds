'use client'

import { LoadFailed, SettingRow, SettingsSkeleton, SettingsTitle, useAccount } from '../_components/settings-ui'

// There is no branches table yet (multi-branch is planned), so each school is one branch: the school itself.
export default function BranchesSettings() {
  const account = useAccount()
  return (
    <>
      <SettingsTitle>Branches</SettingsTitle>
      {account === 'loading' ? <SettingsSkeleton rows={3} /> : account === 'error' ? <LoadFailed /> : (
        <>
          <SettingRow label="Total branches">1</SettingRow>
          <SettingRow label="Main branch">{account.org?.name || '—'}</SettingRow>
          <SettingRow label="Address">{account.org?.address || '—'}</SettingRow>
          <p className="mt-4 text-xs text-slate-500">Support for more than one branch is coming.</p>
        </>
      )}
    </>
  )
}
