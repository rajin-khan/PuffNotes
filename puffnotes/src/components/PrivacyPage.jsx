export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-[#f7efe5] px-6 py-16 text-[#34251c]">
      <article className="mx-auto max-w-2xl space-y-6 leading-relaxed">
        <a href="/" className="underline">Back to Puffnotes</a>
        <h1 className="font-serif text-5xl">Privacy</h1>
        <p>Updated September 2026.</p>
        <p>Offline notes stay in the folder you choose on your device. Online notes use your Google Drive. We do not send note text, titles, drawings, file names, Google account details, or API keys to analytics.</p>
        <p>We may use PostHog, hosted in its US Cloud region, to count browser-level page visits and basic actions such as choosing offline or online mode, successful saves, and technical failures. We do not record editor sessions or capture typing, pointer movements, or note contents.</p>
        <p>Analytics is not needed to use Puffnotes. Browser privacy controls may block it without affecting your notes.</p>
      </article>
    </main>
  );
}
