// Green highway-sign header shared by the signed-in pages. Styles: .road-sign in globals.css.
export function PageHeader({ title, subtitle, back, children }: {
    title: React.ReactNode
    subtitle?: React.ReactNode
    /** Back button or icon shown before the title */
    back?: React.ReactNode
    /** Actions on the right */
    children?: React.ReactNode
}) {
    return (
        <header className="road-sign flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 py-4 md:px-7 md:py-5">
            <div className="flex items-center gap-3 min-w-0">
                {back}
                <div className="min-w-0">
                    <h1 className="text-3xl md:text-4xl font-extrabold leading-none break-words">{title}</h1>
                    {subtitle && <div className="mt-1.5 text-sm text-white/80">{subtitle}</div>}
                </div>
            </div>
            {children && <div className="flex flex-wrap items-center gap-2 shrink-0">{children}</div>}
        </header>
    )
}
