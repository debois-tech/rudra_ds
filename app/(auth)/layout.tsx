import { Barlow, Barlow_Semi_Condensed } from 'next/font/google'

// Same fonts and road look as the landing page (see components/landing-page.tsx)
const barlow = Barlow({ subsets: ['latin'], weight: ['400', '500', '600', '700'] })
const condensed = Barlow_Semi_Condensed({ subsets: ['latin'], weight: ['600', '700', '800'], variable: '--font-cond' })

export default function AuthLayout({
    children,
}: {
    children: React.ReactNode
}) {
    return (
        <div className={`${barlow.className} ${condensed.variable} roadside flex min-h-[100dvh] flex-col text-[#181b1f] selection:bg-[#f5b800]`}>
            <main className="flex flex-1 items-center justify-center px-4 py-10">
                <div className="w-full max-w-[440px]">
                    {children}
                    <p className="mt-6 text-center text-xs text-[#525a62]">
                        Powered by <span className="font-bold text-[#181b1f]">MotoAdmin</span>
                    </p>
                </div>
            </main>

            {/* Road along the bottom of the screen */}
            <div aria-hidden="true">
                <div className="rail-x h-3" />
                <div className="lane-x h-14" />
                <div className="rail-x h-3" />
            </div>
        </div>
    )
}
