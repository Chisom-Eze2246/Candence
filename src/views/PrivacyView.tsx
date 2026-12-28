import { ArrowLeft, Shield } from 'lucide-react';

interface PrivacyViewProps {
  onBack(): void;
}

export const PrivacyView = ({ onBack }: PrivacyViewProps) => (
  <div className="bg-parchment min-h-screen py-12 px-4 sm:px-6 lg:px-8">
    <div className="max-w-3xl mx-auto space-y-8">
      <button
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-stone hover:text-ink transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Candence</span>
      </button>

      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-pill bg-wine/10 text-wine text-xs font-medium">
          <Shield className="w-3.5 h-3.5" />
          <span>Data &amp; Privacy</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-ink">Privacy Policy</h1>
        <p className="text-stone text-xs">Last Updated: November 9, 2026 · Effective Date: November 9, 2026</p>
      </div>

      <div className="bg-paper rounded-2xl border border-mist p-6 sm:p-10 space-y-8 text-ink">
        <section className="space-y-3">
          <h2 className="text-base font-semibold text-ink">1. Overview</h2>
          <p className="text-stone text-sm leading-relaxed">
            Candence (“we”, “our”, or “us”) is an AI-powered personal planner. We believe your
            goals, habits, and daily routine belong to you. Candence is designed local-first:
            your routines and records are stored directly in your browser's local storage by default, with optional
            cloud backup and authentication.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-base font-semibold text-ink">2. Information We Collect</h2>
          <p className="text-stone text-sm leading-relaxed">
            We collect only the information needed to run your planner:
          </p>
          <ul className="list-disc list-inside text-stone text-sm space-y-2 pl-2">
            <li>
              <strong className="text-ink">Local Productivity Data:</strong> Tasks, scheduled hours, energy levels
              (high, medium, low), goals, milestones, and habit check-ins. This data is saved in your browser's{' '}
              <code className="text-xs bg-parchment px-1.5 py-0.5 rounded border border-mist">localStorage</code> and
              synced to your private account when signed in.
            </li>
            <li>
              <strong className="text-ink">Account Credentials:</strong> If you register an account, we collect your
              email address and an encrypted password through our authentication provider (Supabase Auth).
            </li>
            <li>
              <strong className="text-ink">AI Interaction Logs:</strong> Prompts and context you submit to the
              Candence AI Coach and AI planner to get suggestions, processed via the Google Gemini API.
            </li>
            <li>
              <strong className="text-ink">Earlier Waitlist Information:</strong> If you joined our earlier beta
              waitlist, the email address and role you submitted.
            </li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-base font-semibold text-ink">3. How Your Information Is Used</h2>
          <ul className="list-disc list-inside text-stone text-sm space-y-2 pl-2">
            <li>To arrange and show your daily tasks according to your energy levels.</li>
            <li>To calculate and visualize habit streaks and goal progress.</li>
            <li>To generate contextual coaching responses from the AI Copilot.</li>
            <li>To maintain your cloud session across devices when signed in.</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-base font-semibold text-ink">4. Third-Party Service Providers</h2>
          <p className="text-stone text-sm leading-relaxed">
            Candence integrates with the following service providers to deliver hosting, database, and intelligence
            features:
          </p>
          <ul className="list-disc list-inside text-stone text-sm space-y-2 pl-2">
            <li>
              <strong className="text-ink">Vercel:</strong> Application hosting, edge delivery, and visitor analytics.
              The analytics use no cookies and record only anonymous page visits (such as which page was opened,
              the referring site, country and device type), never your tasks, goals or account details.
            </li>
            <li>
              <strong className="text-ink">Supabase:</strong> Managed Postgres cloud database and authentication
              services.
            </li>
            <li>
              <strong className="text-ink">Google Gemini API:</strong> Large language model inference for the AI
              Coach.
            </li>
          </ul>
          <p className="text-stone text-sm leading-relaxed mt-2">
            We do not sell, rent, or trade your personal data to data brokers, advertisers, or third parties.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-base font-semibold text-ink">5. Data Retention &amp; Control</h2>
          <p className="text-stone text-sm leading-relaxed">
            You retain full control over your data. You can delete your account at any time in Settings, under
            Account, then Delete Account. This permanently removes your account and all of its cloud records,
            including tasks, goals, habits, check-ins and reflections, and clears the copy stored on that device.
            On other devices where you signed in, the app removes its copy when it finds the account is gone,
            and you can also clear it yourself through that browser&apos;s storage settings.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-base font-semibold text-ink">6. Contact &amp; Legal Entity</h2>
          <p className="text-stone text-sm leading-relaxed">
            For any questions regarding this Privacy Policy or your personal information, please contact:
          </p>
          <div className="p-4 rounded-xl bg-parchment border border-mist text-xs text-stone space-y-1">
            <div>
              <strong className="text-ink">Entity:</strong> Candence Life Operating Systems Inc.
            </div>
            <div>
              <strong className="text-ink">Contact Email:</strong> support@candence-app.vercel.app
            </div>
            <div>
              <strong className="text-ink">Jurisdiction:</strong> State of Delaware, United States / Remote Worldwide
            </div>
          </div>
        </section>
      </div>

      <div className="text-center pt-4">
        <button onClick={onBack} className="text-xs text-violet hover:underline font-medium">
          Return to Candence
        </button>
      </div>
    </div>
  </div>
);
