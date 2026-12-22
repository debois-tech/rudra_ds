import Link from 'next/link'
import { Wrench } from 'lucide-react'
import { Button } from '@/components/ui/button'

// The one "New Service" button for the green page header, so every page words and styles it the same.
export function NewServiceButton() {
    return (
        <Button asChild className="h-10 rounded-[10px] px-5 has-[>svg]:px-5">
            <Link href="/dashboard/services/new">
                <Wrench /> New Service
            </Link>
        </Button>
    )
}
