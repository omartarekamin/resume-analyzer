import { NewAnalysisLoading } from './components/new-analysis-loading';

export default function Loading() {
  return (
    <main className="aurora-page min-h-screen">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 pt-4 pb-12 sm:px-6">
        <NewAnalysisLoading />
      </div>
    </main>
  );
}
