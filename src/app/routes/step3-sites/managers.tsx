import type { ReactNode } from 'react'

export type Manager = {
  id: string
  label: string
  steps: readonly ReactNode[]
}

export const MANAGERS = [
  {
    id: 'lastpass',
    label: 'LastPass',
    steps: [
      <>Open the LastPass web vault.</>,
      <>
        Go to <strong>Advanced Options → Export</strong>.
      </>,
      <>
        Choose <strong>LastPass CSV File</strong> and confirm with your master password.
      </>,
    ],
  },
  {
    id: '1password',
    label: '1Password',
    steps: [
      <>Open the 1Password app on your computer.</>,
      <>
        Go to <strong>File → Export → All Items</strong> and pick the vault.
      </>,
      <>
        Choose <strong>CSV</strong> and confirm with your account password.
      </>,
    ],
  },
  {
    id: 'dashlane',
    label: 'Dashlane',
    steps: [
      <>Open the Dashlane web app.</>,
      <>
        Go to <strong>My account → Settings → Export data</strong>.
      </>,
      <>
        Choose <strong>Export to CSV</strong> and confirm with your master password.
      </>,
    ],
  },
  {
    id: 'google',
    label: 'Google',
    steps: [
      <>
        Open <strong>passwords.google.com</strong>.
      </>,
      <>
        Go to <strong>Settings → Export passwords</strong>.
      </>,
      <>
        Choose <strong>Download file</strong> and confirm it is you.
      </>,
    ],
  },
  {
    id: 'apple',
    label: 'Apple',
    steps: [
      <>
        Open the <strong>Passwords</strong> app on your Mac.
      </>,
      <>
        Go to <strong>File → Export All Passwords</strong>.
      </>,
      <>
        Save the <strong>CSV</strong> and confirm with your Mac login password.
      </>,
    ],
  },
] as const satisfies readonly Manager[]

export const DEFAULT_MANAGER_ID = MANAGERS[0].id
