import { redirect } from 'next/navigation'

// Module selector disabled: only Doc Services is offered for now.
export default function DashboardIndex() {
    redirect('/dashboard/overview')
}
