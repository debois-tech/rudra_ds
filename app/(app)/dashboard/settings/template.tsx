// A new copy of this wrapper mounts each time the settings item changes, so the content slides in.
export default function SettingsTemplate({ children }: { children: React.ReactNode }) {
  return <div className="animate-in fade-in slide-in-from-right-3 duration-300 ease-out motion-reduce:animate-none">{children}</div>
}
