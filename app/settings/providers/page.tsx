import { connection } from 'next/server'
import { ArrowLeft, RefreshCw } from 'lucide-react'
import { Logo } from '../../common'
import { providerStatus } from '../../../lib/providers/status'

export const metadata = { title: 'Provider settings • delta' }
export default async function Providers() {
  await connection()
  const services = await providerStatus()
  return (
    <>
      <header>
        <Logo />
        <a className="back" href="/">
          <ArrowLeft />
          Back to browse
        </a>
      </header>
      <main className="providers">
        <div className="eyebrow">Settings</div>
        <h1>Provider settings</h1>
        <p>
          Connections are managed on the server. Checks can be cached for up to 15 minutes. A
          connected player may still lack a particular title or audio track.
        </p>
        {process.env.DEMO_MODE === 'true' && (
          <p className="note">Demo mode skips live checks. Player links can still open.</p>
        )}
        <ul>
          {services.map(({ name, purpose, state }) => (
            <li key={name}>
              <div>
                <b>{name}</b>
                <p>{purpose}</p>
              </div>
              <span data-state={state}>{state}</span>
            </li>
          ))}
        </ul>
        <a className="soft" href="/settings/providers">
          <RefreshCw size={16} />
          Refresh status
        </a>
      </main>
    </>
  )
}
