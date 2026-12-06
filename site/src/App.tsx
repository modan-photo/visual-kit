import type { VisualKitProps } from './types/contract';

export function App({
  mode = 'standalone',
  assetBaseUrl,
  activeTopic,
}: VisualKitProps) {
  return (
    <main className="p-6 font-sans text-slate-900">
      <div className="max-w-md rounded-lg border border-slate-200 bg-white p-5 shadow-xs">
        <h1 className="text-lg font-semibold">Visual Kit</h1>
        <dl className="mt-4 space-y-2 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-slate-500">mode</dt>
            <dd className="font-mono font-medium">{mode}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-slate-500">assetBaseUrl</dt>
            <dd className="font-mono">{assetBaseUrl ?? '(unset)'}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-slate-500">activeTopic</dt>
            <dd className="font-mono">{activeTopic ?? '(unset)'}</dd>
          </div>
        </dl>
      </div>
    </main>
  );
}
