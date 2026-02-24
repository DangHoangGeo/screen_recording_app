import { useState } from 'react'
import { StudioPage } from './pages/Studio'
import { SettingsPage } from './pages/Settings'
import { ExportPage } from './pages/Export'
import { useRecordingStore } from './stores/recordingStore'

export type AppPage = 'studio' | 'settings' | 'export'

export default function App() {
  const [page, setPage] = useState<AppPage>('studio')
  const { reset } = useRecordingStore()

  if (page === 'settings') {
    return <SettingsPage onClose={() => setPage('studio')} />
  }

  if (page === 'export') {
    return (
      <ExportPage
        onDone={() => {
          reset()
          setPage('studio')
        }}
      />
    )
  }

  return (
    <StudioPage
      onOpenSettings={() => setPage('settings')}
      onOpenExport={() => setPage('export')}
    />
  )
}
