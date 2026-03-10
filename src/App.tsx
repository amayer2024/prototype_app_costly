import React, { useMemo, useState } from "react";

type ScreenId =
  | "onboarding"
  | "setup"
  | "home"
  | "rent"
  | "essentialsDetail"
  | "guiltDetail"
  | "insights"
  | "savings"
  | "smart"
  | "notifications"
  | "addExpense";

type CategoryKey = "rent" | "essentials" | "guiltFree" | "savings";

type EssentialsSubKey = "groceries" | "subscriptions" | "transport" | "physical";
type GuiltSubKey = "restaurants" | "clubs" | "shopping" | "travel";
type MainExpenseCategory = "essentials" | "guiltFree";

interface AllocationInput {
  income: number;
  rent: number;
  essentialsPct: number; // 0–1 of remaining after rent
  savingsPct: number; // 0–1 of remaining after rent
  guiltFreePct: number; // 0–1 of remaining after rent
}

interface AllocationResult {
  rent: number;
  essentials: number;
  guiltFree: number;
  savings: number;
  remainingAfterRent: number;
}

interface SubcategoryAllocations<K extends string> {
  [key: string]: number;
}

interface SubcategorySpending<K extends string> {
  [key: string]: number;
}

interface Transaction {
  id: string;
  name: string;
  amount: number;
  category: MainExpenseCategory;
  subcategory: EssentialsSubKey | GuiltSubKey;
  date: string;
  notes?: string;
}

// ---- Mock data ----

const INITIAL_INCOME = 1200;
const INITIAL_RENT = 500;

// Default high-level category percentages (of remaining after rent)
const INITIAL_ESSENTIALS_PCT = 0.5;
const INITIAL_SAVINGS_PCT = 0.2;
const INITIAL_GUILT_PCT = 0.3;

// Default weights (percent-like numbers; we normalize them)
const DEFAULT_ESSENTIALS_WEIGHTS: Record<EssentialsSubKey, number> = {
  groceries: 40,
  subscriptions: 20,
  transport: 25,
  physical: 15
};

const DEFAULT_GUILT_WEIGHTS: Record<GuiltSubKey, number> = {
  restaurants: 35,
  clubs: 25,
  shopping: 25,
  travel: 15
};

// Mock subcategory spending (euros)
const MOCK_ESSENTIALS_SUB_SPENDING: SubcategorySpending<EssentialsSubKey> = {
  groceries: 120,
  subscriptions: 55,
  transport: 40,
  physical: 35
};

const MOCK_GUILT_SUB_SPENDING: SubcategorySpending<GuiltSubKey> = {
  restaurants: 95,
  clubs: 60,
  shopping: 70,
  travel: 40
};

const LOW_INCOME_EXAMPLE: AllocationInput = {
  income: 900,
  rent: 500,
  essentialsPct: 0.5,
  savingsPct: 0.2,
  guiltFreePct: 0.3
};

// ---- Helpers ----

function calculateAllocation({
  income,
  rent,
  essentialsPct,
  savingsPct,
  guiltFreePct
}: AllocationInput): AllocationResult {
  const remainingAfterRent = Math.max(0, income - rent);

  // Normalise percentages in case they don’t sum exactly to 1
  const totalPct = essentialsPct + savingsPct + guiltFreePct || 1;
  const e = (remainingAfterRent * essentialsPct) / totalPct;
  const s = (remainingAfterRent * savingsPct) / totalPct;
  const g = (remainingAfterRent * guiltFreePct) / totalPct;

  const essentials = Math.round(e);
  const savings = Math.round(s);
  const guiltFree = Math.round(g);

  return { rent, essentials, guiltFree, savings, remainingAfterRent };
}

function distributeIntoSubcategories<K extends string>(
  total: number,
  weights: Record<K, number>
): SubcategoryAllocations<K> {
  const result: any = {};
  const entries = Object.entries(weights) as [K, number][];
  const sum = entries.reduce((acc, [, w]) => acc + (w || 0), 0);
  const effectiveSum = sum > 0 ? sum : entries.length;

  entries.forEach(([key, w]) => {
    const weight = sum > 0 ? w : 1;
    const share = (total * weight) / effectiveSum;
    result[key] = Math.round(share);
  });

  return result;
}

function formatEuro(amount: number) {
  return `€${amount.toLocaleString("de-DE", { maximumFractionDigits: 0 })}`;
}

function getDaysInCurrentMonth() {
  const today = new Date();
  return new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
}

function getTodayDayOfMonth() {
  return new Date().getDate();
}

// ---- Reusable UI components ----

const ScreenLayout: React.FC<{
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  topRight?: React.ReactNode;
  onBack?: () => void;
}> = ({ title, subtitle, children, topRight, onBack }) => (
  <div className="flex min-h-screen w-full flex-col bg-slate-950 text-slate-50">
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 pb-20 pt-6">
      <header className="mb-5 flex items-center justify-between">
        {onBack ? (
          <button
            className="inline-flex items-center gap-1.5 rounded-2xl bg-slate-900/80 px-2.5 py-1 text-[11px] font-medium text-slate-200 ring-1 ring-slate-800 hover:bg-slate-900"
            onClick={onBack}
          >
            <span className="text-xs">←</span>
            <span>Home</span>
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-2xl bg-emerald-500/15 ring-1 ring-emerald-500/40">
              <span className="text-sm font-semibold text-emerald-300">C</span>
            </div>
            <span className="text-sm font-semibold tracking-tight text-emerald-100">
              Costly
            </span>
          </div>
        )}
        {topRight}
      </header>

      {(title || subtitle) && (
        <div className="mb-5">
          {title && (
            <h1 className="text-xl font-semibold tracking-tight text-slate-50">
              {title}
            </h1>
          )}
          {subtitle && (
            <p className="mt-1 text-sm text-slate-400">{subtitle}</p>
          )}
        </div>
      )}

      <main className="flex-1 space-y-3">{children}</main>
    </div>
  </div>
);

const PrimaryButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { fullWidth?: boolean }
> = ({ children, fullWidth = true, className = "", ...rest }) => (
  <button
    className={`inline-flex items-center justify-center rounded-2xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-emerald-500/30 transition hover:bg-emerald-400 active:scale-[0.98] ${
      fullWidth ? "w-full" : ""
    } ${className}`}
    {...rest}
  >
    {children}
  </button>
);

const SecondaryButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { fullWidth?: boolean }
> = ({ children, fullWidth = true, className = "", ...rest }) => (
  <button
    className={`inline-flex items-center justify-center rounded-2xl border border-slate-700 bg-slate-900/60 px-4 py-3 text-sm font-medium text-slate-100 transition hover:bg-slate-900 ${
      fullWidth ? "w-full" : ""
    } ${className}`}
    {...rest}
  >
    {children}
  </button>
);

const BudgetCard: React.FC<{
  label: string;
  amount: number;
  spent?: number;
  accent: string;
  icon?: React.ReactNode;
  locked?: boolean;
  onClick?: () => void;
}> = ({ label, amount, spent = 0, accent, icon, locked, onClick }) => {
  const pct = amount === 0 ? 0 : Math.min(100, Math.round((spent / amount) * 100));
  const clickable = !!onClick;
  return (
    <div
      className={`rounded-3xl bg-slate-900/70 p-4 ring-1 ring-slate-800/80 ${
        clickable ? "cursor-pointer transition hover:bg-slate-900" : ""
      }`}
      onClick={onClick}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div
            className={`flex h-9 w-9 items-center justify-center rounded-2xl ${accent}`}
          >
            {icon ?? (
              <span className="text-xs font-semibold text-slate-50">
                {label[0]}
              </span>
            )}
          </div>
          <div>
            <p className="text-xs font-medium text-slate-400">{label}</p>
            <p className="text-sm font-semibold text-slate-50">
              {formatEuro(amount)}
            </p>
          </div>
        </div>
        {locked && (
          <div className="flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-1 text-[10px] font-medium text-emerald-300 ring-1 ring-emerald-500/40">
            <span>🔒</span>
            <span>Locked</span>
          </div>
        )}
      </div>
      <ProgressBar value={pct} />
      <p className="mt-2 text-[11px] text-slate-400">
        Spent {formatEuro(spent)} • {pct}% of this pot
      </p>
    </div>
  );
};

const ProgressBar: React.FC<{ value: number; colorClass?: string }> = ({
  value,
  colorClass = "from-emerald-400 to-emerald-300"
}) => (
  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
    <div
      className={`h-full bg-gradient-to-r ${colorClass} transition-all`}
      style={{ width: `${value}%` }}
    />
  </div>
);

const StatPill: React.FC<{ label: string; value: string }> = ({
  label,
  value
}) => (
  <div className="flex flex-col rounded-2xl bg-slate-900/70 px-3 py-2">
    <span className="text-[11px] text-slate-400">{label}</span>
    <span className="mt-0.5 text-xs font-semibold text-slate-50">
      {value}
    </span>
  </div>
);

const AlertBanner: React.FC<{
  tone: "positive" | "warning" | "info";
  title: string;
  body: string;
}> = ({ tone, title, body }) => {
  const toneStyles =
    tone === "positive"
      ? "bg-emerald-500/10 text-emerald-100 ring-emerald-500/40"
      : tone === "warning"
      ? "bg-amber-500/10 text-amber-100 ring-amber-500/40"
      : "bg-sky-500/10 text-sky-100 ring-sky-500/40";
  const emoji = tone === "positive" ? "✨" : tone === "warning" ? "⚠️" : "ℹ️";
  return (
    <div className={`rounded-3xl p-3 text-xs ring-1 ${toneStyles}`}>
      <div className="mb-0.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide">
        <span>{emoji}</span>
        <span>{title}</span>
      </div>
      <p className="text-[11px] leading-relaxed opacity-90">{body}</p>
    </div>
  );
};

const BottomNav: React.FC<{
  active: ScreenId;
  onChange: (screen: ScreenId) => void;
}> = ({ active, onChange }) => {
  const items: { id: ScreenId; label: string; icon: string }[] = [
    { id: "home", label: "Home", icon: "🏠" },
    { id: "rent", label: "Rent", icon: "🔒" },
    { id: "essentialsDetail", label: "Essentials", icon: "🛒" },
    { id: "guiltDetail", label: "Guilt-free", icon: "🎉" },
    { id: "addExpense", label: "Add", icon: "➕" }
  ];

  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 flex justify-center bg-gradient-to-t from-slate-950/95 via-slate-950/90 to-transparent pb-4 pt-2">
      <div className="flex w-full max-w-md items-center justify-between rounded-3xl bg-slate-900/90 px-3 py-1.5 ring-1 ring-slate-800">
        {items.map((item) => {
          const isActive = active === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onChange(item.id)}
              className={`flex flex-1 flex-col items-center justify-center rounded-2xl px-1 py-1.5 text-[10px] transition ${
                isActive
                  ? "bg-slate-800 text-emerald-200"
                  : "text-slate-500 hover:text-slate-300"
              }`}
            >
              <span className="text-base leading-none">{item.icon}</span>
              <span className="mt-0.5 font-medium">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

// Subcategory card

const SubcategoryCard: React.FC<{
  label: string;
  icon: string;
  allocated: number;
  spent: number;
  colorClass: string;
  transactions?: Transaction[];
  lighter?: boolean;
  sharePercent?: number;
}> = ({
  label,
  icon,
  allocated,
  spent,
  colorClass,
  transactions,
  lighter,
  sharePercent
}) => {
  const remaining = Math.max(0, allocated - spent);
  const rawPct = allocated === 0 ? 0 : (spent / allocated) * 100;
  const pct = Math.min(100, Math.round(rawPct));
  const overspent = spent > allocated;

  return (
    <div
      className={`rounded-3xl p-4 ring-1 ${
        lighter ? "bg-slate-900/60 ring-slate-800/70" : "bg-slate-900/80 ring-slate-800"
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div
            className={`flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br ${colorClass}`}
          >
            <span className="text-base">{icon}</span>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-200">{label}</p>
            <p className="text-[11px] text-slate-400">
              {sharePercent !== undefined && (
                <span className="mr-1 font-medium text-slate-300">
                  {sharePercent}% •
                </span>
              )}
              {formatEuro(remaining)} remaining of {formatEuro(allocated)}
            </p>
          </div>
        </div>
        <span
          className={`text-[11px] ${
            overspent ? "text-rose-300 font-semibold" : "text-slate-400"
          }`}
        >
          {overspent ? `${pct}% used · overspent` : `${pct}% used`}
        </span>
      </div>
      <div className="mt-2">
        <ProgressBar
          value={Math.min(100, pct)}
          colorClass={overspent ? "from-rose-400 to-rose-300" : colorClass}
        />
      </div>
      {transactions && transactions.length > 0 && (
        <div className="mt-3 space-y-1.5 text-[11px] text-slate-400">
          {transactions.slice(0, 3).map((t, idx) => (
            <div key={idx} className="flex items-center justify-between">
              <span>{t.label}</span>
              <span className="text-slate-200">{formatEuro(t.amount)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ---- Screens ----

const OnboardingScreen: React.FC<{ onGetStarted: () => void }> = ({
  onGetStarted
}) => (
  <ScreenLayout>
    <div className="mt-10 flex flex-1 flex-col items-center text-center">
      <div className="mb-8 h-40 w-40 rounded-[2.25rem] bg-gradient-to-br from-emerald-500/25 via-emerald-400/10 to-sky-500/20 p-[2px] shadow-[0_0_50px_rgba(16,185,129,0.45)] ring-1 ring-emerald-400/40">
        <div className="flex h-full w-full flex-col justify-between rounded-[1.9rem] bg-slate-950/95 p-4">
          <div className="flex justify-between">
            <div className="h-3 w-10 rounded-full bg-emerald-500/80" />
            <div className="h-3 w-6 rounded-full bg-slate-800" />
          </div>
          <div className="space-y-2">
            <div className="h-2 w-full rounded-full bg-slate-800" />
            <div className="flex gap-1.5">
              <div className="h-2 w-1/4 rounded-full bg-emerald-400/80" />
              <div className="h-2 w-1/4 rounded-full bg-sky-400/60" />
              <div className="h-2 w-1/4 rounded-full bg-violet-400/60" />
              <div className="h-2 w-1/4 rounded-full bg-amber-400/60" />
            </div>
          </div>
        </div>
      </div>

      <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
        Your money, on autopilot.
      </h1>
      <p className="mt-2 max-w-xs text-sm text-slate-400">
        Costly automatically splits your income into rent, essentials, savings,
        and guilt-free spending—so you always know what&apos;s safe to spend.
      </p>

      <div className="mt-6 w-full space-y-3">
        <AlertBanner
          tone="info"
          title="Built for students"
          body="No spreadsheets. No complicated rules. Just clear pots for what matters, and one number you can spend without guilt."
        />
      </div>

      <div className="mt-auto w-full pb-4 pt-8">
        <PrimaryButton onClick={onGetStarted}>Get started</PrimaryButton>
        <p className="mt-3 text-[11px] text-slate-500">
          Takes under 60 seconds. No bank connection required for this demo.
        </p>
      </div>
    </div>
  </ScreenLayout>
);

const SetupScreen: React.FC<{
  income: number;
  rent: number;
  essentialsPct: number; // 0–1
  savingsPct: number; // 0–1
  guiltFreePct: number; // 0–1
  essentialsWeights: Record<EssentialsSubKey, number>;
  guiltWeights: Record<GuiltSubKey, number>;
  onChange: (values: {
    income: number;
    rent: number;
    essentialsPct: number;
    savingsPct: number;
    guiltFreePct: number;
    essentialsWeights: Record<EssentialsSubKey, number>;
    guiltWeights: Record<GuiltSubKey, number>;
  }) => void;
  onComplete: () => void;
}> = ({
  income,
  rent,
  essentialsPct,
  savingsPct,
  guiltFreePct,
  essentialsWeights,
  guiltWeights,
  onChange,
  onComplete
}) => {
  const [step, setStep] = useState<1 | 2>(1);

  const essentialsPercentDisplay = Math.round(essentialsPct * 100);
  const savingsPercentDisplay = Math.round(savingsPct * 100);
  const guiltPercentDisplay = Math.max(
    0,
    Math.min(100, Math.round(guiltFreePct * 100))
  );

  const allocation = useMemo(
    () =>
      calculateAllocation({
        income,
        rent,
        essentialsPct,
        savingsPct,
        guiltFreePct
      }),
    [income, rent, essentialsPct, savingsPct, guiltFreePct]
  );

  const remainingAfterRent = allocation.remainingAfterRent;

  const handleNumberInput = (
    raw: string,
    field: "income" | "rent"
  ) => {
    const value = Number(raw.replace(/[^\d]/g, ""));
    onChange({
      income: field === "income" ? (isNaN(value) ? 0 : value) : income,
      rent: field === "rent" ? (isNaN(value) ? 0 : value) : rent,
      essentialsPct,
      savingsPct,
      guiltFreePct,
      essentialsWeights,
      guiltWeights
    });
  };

  const handleCategorySlider = (
    field: "essentials" | "savings" | "guiltFree",
    newPercent: number
  ) => {
    const newValue = Math.max(0, Math.min(100, newPercent));

    // Work in whole percentages
    let e = essentialsPercentDisplay;
    let s = savingsPercentDisplay;
    let g = guiltPercentDisplay;

    if (field === "essentials") {
      e = newValue;
    } else if (field === "savings") {
      s = newValue;
    } else {
      g = newValue;
    }

    const total = e + s + g;

    if (total === 100) {
      onChange({
        income,
        rent,
        essentialsPct: e / 100,
        savingsPct: s / 100,
        guiltFreePct: g / 100,
        essentialsWeights,
        guiltWeights
      });
      return;
    }

    // Scale the two non-edited sliders to make total = 100
    const targetTotalForOthers = 100 - newValue;
    let other1 = 0;
    let other2 = 0;

    if (field === "essentials") {
      other1 = s;
      other2 = g;
    } else if (field === "savings") {
      other1 = e;
      other2 = g;
    } else {
      other1 = e;
      other2 = s;
    }

    const othersSum = other1 + other2;

    if (othersSum === 0) {
      other1 = targetTotalForOthers;
      other2 = 0;
    } else {
      const factor = targetTotalForOthers / othersSum;
      other1 = Math.round(other1 * factor);
      other2 = targetTotalForOthers - other1;
    }

    if (field === "essentials") {
      s = other1;
      g = other2;
    } else if (field === "savings") {
      e = other1;
      g = other2;
    } else {
      e = other1;
      s = other2;
    }

    onChange({
      income,
      rent,
      essentialsPct: e / 100,
      savingsPct: s / 100,
      guiltFreePct: g / 100,
      essentialsWeights,
      guiltWeights
    });
  };

  const handleWeightChange = <
    K extends EssentialsSubKey | GuiltSubKey
  >(
    key: K,
    value: number,
    type: "essentials" | "guilt"
  ) => {
    const safeValue = Math.max(5, Math.min(70, value));
    if (type === "essentials") {
      onChange({
        income,
        rent,
        essentialsPct,
        savingsPct,
        guiltFreePct,
        essentialsWeights: { ...essentialsWeights, [key]: safeValue },
        guiltWeights
      });
    } else {
      onChange({
        income,
        rent,
        essentialsPct,
        savingsPct,
        guiltFreePct,
        essentialsWeights,
        guiltWeights: { ...guiltWeights, [key]: safeValue }
      });
    }
  };

  return (
    <ScreenLayout>
      {step === 1 && (
        <div className="space-y-4">
          <div className="mb-2">
            <h1 className="text-xl font-semibold tracking-tight text-slate-50">
              Start with income & rent
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Costly removes rent first, then helps you decide what to do with the
              rest.
            </p>
          </div>

          <div className="rounded-3xl bg-slate-900/70 p-4 ring-1 ring-slate-800">
            <p className="text-xs font-medium text-slate-400">
              Monthly income (after tax)
            </p>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-base text-slate-500">€</span>
              <input
                type="number"
                value={income || ""}
                onChange={(e) => handleNumberInput(e.target.value, "income")}
                className="w-full bg-transparent text-xl font-semibold text-slate-50 outline-none"
                placeholder="1,200"
              />
            </div>
          </div>

          <div className="rounded-3xl bg-slate-900/70 p-4 ring-1 ring-slate-800">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-slate-400">
                  Monthly rent
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  This goes into your locked Rent Vault.
                </p>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-base text-slate-500">€</span>
                <input
                  type="number"
                  value={rent || ""}
                  onChange={(e) => handleNumberInput(e.target.value, "rent")}
                  className="w-24 bg-transparent text-lg font-semibold text-slate-50 outline-none text-right"
                  placeholder="500"
                />
              </div>
            </div>
          </div>

          <div className="rounded-3xl bg-slate-900/70 p-4 ring-1 ring-slate-800 space-y-2 text-xs text-slate-300">
            <div className="flex items-center justify-between">
              <span>Income</span>
              <span className="font-semibold text-slate-100">
                {formatEuro(income || 0)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>Rent (locked)</span>
              <span className="font-semibold text-emerald-300">
                {formatEuro(rent || 0)}
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-slate-800 pt-2 mt-2">
              <span>Remaining to allocate</span>
              <span className="font-semibold text-slate-50">
                {formatEuro(remainingAfterRent)}
              </span>
            </div>
          </div>

          <div className="pt-2 pb-5">
            <PrimaryButton
              onClick={() => setStep(2)}
              disabled={income <= 0 || rent < 0 || rent >= income}
            >
              Next: Allocate your budget
            </PrimaryButton>
            <p className="mt-2 text-[11px] text-slate-500">
              Rent is removed first. On the next screen you decide how to split
              the remaining {formatEuro(remainingAfterRent)}.
            </p>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-slate-50">
                Allocate your budget
              </h1>
              <p className="mt-1 text-sm text-slate-400">
                You&apos;re splitting your remaining{" "}
                <span className="font-semibold text-slate-100">
                  {formatEuro(remainingAfterRent)}
                </span>{" "}
                into Essentials, Savings, and Guilt-free spending.
              </p>
            </div>
            <span className="rounded-full bg-slate-900 px-3 py-1 text-[11px] text-slate-300 ring-1 ring-slate-800">
              Remaining: {formatEuro(remainingAfterRent)}
            </span>
          </div>

          {/* Essentials slider */}
          <div className="rounded-3xl bg-slate-900/70 p-4 ring-1 ring-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-400">
                  Essentials
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Groceries, subscriptions, transport, physical activities.
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs font-semibold text-slate-100">
                  {essentialsPercentDisplay}%
                </p>
                <p className="text-[11px] text-slate-400">
                  {formatEuro(
                    Math.round(
                      (remainingAfterRent * essentialsPercentDisplay) / 100
                    ) || 0
                  )}
                </p>
              </div>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={essentialsPercentDisplay}
              onChange={(e) =>
                handleCategorySlider("essentials", Number(e.target.value))
              }
              className="w-full accent-emerald-400"
            />
          </div>

          {/* Savings slider */}
          <div className="rounded-3xl bg-slate-900/70 p-4 ring-1 ring-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-400">
                  Savings
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Safety buffer and future goals.
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs font-semibold text-slate-100">
                  {savingsPercentDisplay}%
                </p>
                <p className="text-[11px] text-slate-400">
                  {formatEuro(
                    Math.round(
                      (remainingAfterRent * savingsPercentDisplay) / 100
                    ) || 0
                  )}
                </p>
              </div>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={savingsPercentDisplay}
              onChange={(e) =>
                handleCategorySlider("savings", Number(e.target.value))
              }
              className="w-full accent-emerald-400"
            />
          </div>

          {/* Guilt-free slider */}
          <div className="rounded-3xl bg-slate-900/70 p-4 ring-1 ring-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-400">
                  Guilt-free spending
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Restaurants, nights out, shopping, travel.
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs font-semibold text-slate-100">
                  {guiltPercentDisplay}%
                </p>
                <p className="text-[11px] text-slate-400">
                  {formatEuro(
                    Math.round(
                      (remainingAfterRent * guiltPercentDisplay) / 100
                    ) || 0
                  )}
                </p>
              </div>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={guiltPercentDisplay}
              onChange={(e) =>
                handleCategorySlider("guiltFree", Number(e.target.value))
              }
              className="w-full accent-violet-400"
            />
            <p className="text-[11px] text-slate-500">
              Sliders always add up to 100%. Adjust any of them—the others
              rebalance automatically.
            </p>
          </div>

          {/* Essentials subcategory breakdown */}
          <div className="rounded-3xl bg-slate-900/70 p-4 ring-1 ring-slate-800 space-y-3">
            <p className="text-xs font-medium text-slate-400">
              Essentials subcategories
            </p>
            {(
              [
                ["groceries", "Groceries"],
                ["subscriptions", "Subscriptions"],
                ["transport", "Transport"],
                ["physical", "Physical activities"]
              ] as [EssentialsSubKey, string][]
            ).map(([key, label]) => {
              const totalWeight = Object.values(essentialsWeights).reduce(
                (acc, v) => acc + v,
                0
              );
              const share =
                totalWeight === 0
                  ? 0
                  : Math.round((essentialsWeights[key] / totalWeight) * 100);
              const totalEssentialsEuro = allocation.essentials;
              const amount = Math.round((totalEssentialsEuro * share) / 100);
              return (
                <div key={key} className="flex items-center justify-between gap-3">
                  <div className="flex flex-col">
                    <span className="text-[11px] text-slate-300">{label}</span>
                    <span className="text-[11px] text-slate-500">
                      {share}% • {formatEuro(amount)} of{" "}
                      {formatEuro(totalEssentialsEuro)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-20">
                      <ProgressBar
                        value={share}
                        colorClass="from-sky-400 to-sky-300"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Guilt-free subcategory breakdown */}
          <div className="rounded-3xl bg-slate-900/70 p-4 ring-1 ring-slate-800 space-y-3">
            <p className="text-xs font-medium text-slate-400">
              Guilt-free subcategories
            </p>
            {(
              [
                ["restaurants", "Restaurants"],
                ["clubs", "Clubs / nightlife"],
                ["shopping", "Shopping"],
                ["travel", "Travel"]
              ] as [GuiltSubKey, string][]
            ).map(([key, label]) => {
              const totalWeight = Object.values(guiltWeights).reduce(
                (acc, v) => acc + v,
                0
              );
              const share =
                totalWeight === 0
                  ? 0
                  : Math.round((guiltWeights[key] / totalWeight) * 100);
              const totalGuiltEuro = allocation.guiltFree;
              const amount = Math.round((totalGuiltEuro * share) / 100);
              return (
                <div key={key} className="flex items-center justify-between gap-3">
                  <div className="flex flex-col">
                    <span className="text-[11px] text-slate-300">{label}</span>
                    <span className="text-[11px] text-slate-500">
                      {share}% • {formatEuro(amount)} of{" "}
                      {formatEuro(totalGuiltEuro)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-20">
                      <ProgressBar
                        value={share}
                        colorClass="from-violet-400 to-violet-300"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="rounded-3xl bg-slate-900/70 p-4 ring-1 ring-slate-800">
            <p className="mb-2 text-xs font-medium text-slate-400">
              Final monthly split
            </p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <StatPill
                label="Rent (locked)"
                value={formatEuro(allocation.rent)}
              />
              <StatPill
                label="Essentials"
                value={formatEuro(allocation.essentials)}
              />
              <StatPill
                label="Guilt-free"
                value={formatEuro(allocation.guiltFree)}
              />
              <StatPill
                label="Savings"
                value={formatEuro(allocation.savings)}
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-1 pb-5">
            <SecondaryButton fullWidth={false} onClick={() => setStep(1)}>
              Back
            </SecondaryButton>
            <PrimaryButton fullWidth={false} onClick={onComplete}>
              Confirm setup
            </PrimaryButton>
          </div>
        </div>
      )}

    </ScreenLayout>
  );
};

const HomeScreen: React.FC<{
  allocation: AllocationResult;
  income: number;
  rent: number;
  transactions: Transaction[];
  onOpenEssentials: () => void;
  onOpenGuiltFree: () => void;
}> = ({
  allocation,
  income,
  rent,
  transactions,
  onOpenEssentials,
  onOpenGuiltFree
}) => {
  const daysInMonth = getDaysInCurrentMonth();
  const today = getTodayDayOfMonth();
  const daysLeft = Math.max(0, daysInMonth - today + 1);

  const essentialsSpent = transactions
    .filter((t) => t.category === "essentials")
    .reduce((sum, t) => sum + t.amount, 0);
  const guiltSpent = transactions
    .filter((t) => t.category === "guiltFree")
    .reduce((sum, t) => sum + t.amount, 0);

  const remainingGuiltFree = Math.max(
    0,
    allocation.guiltFree - guiltSpent
  );
  const safeMonthly = remainingGuiltFree;

  const remainingAfterRent = allocation.remainingAfterRent;

  const safeMessage =
    safeMonthly <= 0
      ? "You’ve fully used your guilt-free budget. Try to pause casual spending to protect rent and essentials."
      : `You can safely spend ${formatEuro(
          safeMonthly
        )} without touching your rent or essentials.`;

  const safeTone: "positive" | "warning" =
    remainingGuiltFree > allocation.guiltFree * 0.3 ? "positive" : "warning";

  return (
    <ScreenLayout
      title="Good evening, Alex"
      subtitle="Here’s your month at a glance."
      topRight={
        <span className="rounded-full bg-slate-900/80 px-2.5 py-1 text-[11px] text-slate-300 ring-1 ring-slate-800">
          Student mode
        </span>
      }
    >
      <div className="space-y-3">
        <div className="rounded-3xl bg-gradient-to-br from-emerald-500/20 via-emerald-500/5 to-sky-500/10 p-[1px] ring-1 ring-emerald-500/50 shadow-[0_0_40px_rgba(16,185,129,0.45)]">
          <div className="rounded-[1.4rem] bg-slate-950/95 p-4">
            <p className="text-[11px] font-medium uppercase tracking-wide text-emerald-200/90">
              Safe-to-spend
            </p>
            <p className="mt-1 text-3xl font-semibold text-emerald-100">
              {formatEuro(safeMonthly)}
            </p>
            <p className="mt-1 text-xs text-slate-300">{safeMessage}</p>

            <div className="mt-4 flex items-center justify-between text-[11px] text-slate-400">
              <span>
                Guilt-free left:{" "}
                <span className="font-semibold text-slate-100">
                  {formatEuro(remainingGuiltFree)}
                </span>
              </span>
              <span>
                {daysLeft} day{daysLeft !== 1 ? "s" : ""} left this month
              </span>
            </div>
          </div>
        </div>

        <AlertBanner
          tone={safeTone}
          title="Auto-split is on"
          body="Whenever new income hits, Costly will top up your Rent Vault, essentials, savings, and each subcategory, and refresh your safe-to-spend number."
        />

        <div className="grid grid-cols-2 gap-3">
          <BudgetCard
            label="Rent Vault"
            amount={allocation.rent}
            spent={0}
            locked
            accent="bg-emerald-500/20 ring-1 ring-emerald-400/60"
            icon={<span className="text-sm">🏠</span>}
          />
          <BudgetCard
            label="Essentials"
            amount={allocation.essentials}
            spent={essentialsSpent}
            accent="bg-sky-500/20 ring-1 ring-sky-400/60"
            icon={<span className="text-sm">🛒</span>}
            onClick={onOpenEssentials}
          />
          <BudgetCard
            label="Guilt-free"
            amount={allocation.guiltFree}
            spent={guiltSpent}
            accent="bg-violet-500/25 ring-1 ring-violet-400/60"
            icon={<span className="text-sm">🎉</span>}
            onClick={onOpenGuiltFree}
          />
          <BudgetCard
            label="Savings"
            amount={allocation.savings}
            spent={0}
            accent="bg-amber-500/20 ring-1 ring-amber-400/60"
            icon={<span className="text-sm">💰</span>}
          />
        </div>

        <div className="grid grid-cols-3 gap-2">
          <StatPill label="Income" value={formatEuro(income)} />
          <StatPill label="Rent (locked)" value={formatEuro(rent)} />
          <StatPill
            label="Remaining budget"
            value={formatEuro(remainingAfterRent)}
          />
        </div>

        <div className="rounded-3xl bg-slate-900/70 p-4 ring-1 ring-slate-800">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-xs font-medium text-slate-400">
              Recent expenses
            </p>
          </div>
          {transactions.length === 0 ? (
            <div className="py-2 text-[11px] text-slate-500">
              <p>No expenses logged yet.</p>
              <p className="mt-1">
                Add your first expense to start tracking your budget.
              </p>
            </div>
          ) : (
            <div className="space-y-1.5 text-xs text-slate-200">
              {transactions
                .slice(-5)
                .reverse()
                .map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between text-[11px]"
                  >
                    <div className="flex flex-col">
                      <span>{t.name}</span>
                      <span className="text-slate-500">
                        {t.category === "essentials" ? "Essentials" : "Guilt-free"}{" "}
                        · {t.subcategory}
                      </span>
                    </div>
                    <span className="text-slate-100">
                      -{formatEuro(t.amount)}
                    </span>
                  </div>
                ))}
            </div>
          )}
        </div>
      </div>
    </ScreenLayout>
  );
};

const RentVaultScreen: React.FC<{ rentAmount: number; onBack: () => void }> = ({
  rentAmount,
  onBack
}) => {
  const nextDueDate = "1 Apr";
  return (
    <ScreenLayout
      title="Rent Vault"
      subtitle="Your rent money is locked away from everyday spending."
      onBack={onBack}
    >
      <div className="space-y-4">
        <div className="rounded-3xl bg-gradient-to-br from-emerald-500/25 via-emerald-500/10 to-slate-900 p-[1px] ring-1 ring-emerald-400/60 shadow-[0_0_40px_rgba(16,185,129,0.45)]">
          <div className="rounded-[1.4rem] bg-slate-950 p-4">
            <div className="mb-2 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wide text-emerald-200/90">
                  Locked balance
                </p>
                <p className="mt-1 text-2xl font-semibold text-slate-50">
                  {formatEuro(rentAmount)}
                </p>
              </div>
              <div className="flex flex-col items-end gap-1">
                <span className="flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-emerald-200 ring-1 ring-emerald-400/60">
                  <span>🔒</span>
                  <span>Protected</span>
                </span>
                <span className="text-[11px] text-emerald-100/80">
                  Not available for casual spending
                </span>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between text-[11px] text-slate-400">
              <span>
                Next rent due on{" "}
                <span className="font-semibold text-slate-100">
                  {nextDueDate}
                </span>
              </span>
              <span className="rounded-full bg-slate-900 px-2 py-1">
                🏠 Rent secured
              </span>
            </div>
          </div>
        </div>

        <AlertBanner
          tone="info"
          title="How the Rent Vault works"
          body="Every time money lands, Costly sends your rent straight here. It stays locked, so swiping your card can never touch this money."
        />

        <div className="rounded-3xl bg-slate-900/70 p-4 ring-1 ring-slate-800 space-y-3 text-xs text-slate-200">
          <p className="font-medium text-slate-100">Why this matters</p>
          <ul className="list-disc space-y-1 pl-4 text-[11px] text-slate-400">
            <li>Your landlord is always paid on time.</li>
            <li>No more “oops, I spent my rent” moments.</li>
            <li>Guilt-free spending is adjusted before this pot is touched.</li>
          </ul>
        </div>
      </div>
    </ScreenLayout>
  );
};

const EssentialsDetailScreen: React.FC<{
  total: number;
  weights: Record<EssentialsSubKey, number>;
  transactions: Transaction[];
  onBack: () => void;
}> = ({ total, weights, transactions, onBack }) => {
  const subAlloc = distributeIntoSubcategories(total, weights);
  const totalAlloc = Object.values(subAlloc).reduce((acc, v) => acc + v, 0);

  const subSpending: SubcategorySpending<EssentialsSubKey> = {
    groceries: 0,
    subscriptions: 0,
    transport: 0,
    physical: 0
  };

  transactions
    .filter((t) => t.category === "essentials")
    .forEach((t) => {
      if (t.subcategory in subSpending) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (subSpending as any)[t.subcategory] += t.amount;
      }
    });

  return (
    <ScreenLayout
      title="Essentials breakdown"
      subtitle="See where core living costs go, at a glance."
      onBack={onBack}
    >
      <div className="space-y-4">
        <div className="rounded-3xl bg-slate-900/70 p-4 ring-1 ring-slate-800">
          <p className="text-xs font-medium text-slate-400">
            Total Essentials budget
          </p>
          <p className="mt-1 text-2xl font-semibold text-slate-50">
            {formatEuro(total)}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Groceries, subscriptions, transport and staying active—kept simple
            and predictable.
          </p>
        </div>

        <SubcategoryCard
          label="Groceries"
          icon="🛒"
          allocated={subAlloc.groceries}
          spent={subSpending.groceries}
          colorClass="from-sky-400 to-sky-300"
          transactions={transactions.filter(
            (t) => t.category === "essentials" && t.subcategory === "groceries"
          )}
          sharePercent={
            totalAlloc === 0
              ? 0
              : Math.round((subAlloc.groceries / totalAlloc) * 100)
          }
        />
        <SubcategoryCard
          label="Subscriptions"
          icon="📺"
          allocated={subAlloc.subscriptions}
          spent={subSpending.subscriptions}
          colorClass="from-emerald-400 to-emerald-300"
          transactions={transactions.filter(
            (t) =>
              t.category === "essentials" &&
              t.subcategory === "subscriptions"
          )}
          sharePercent={
            totalAlloc === 0
              ? 0
              : Math.round((subAlloc.subscriptions / totalAlloc) * 100)
          }
        />
        <SubcategoryCard
          label="Transport"
          icon="🚋"
          allocated={subAlloc.transport}
          spent={subSpending.transport}
          colorClass="from-cyan-400 to-cyan-300"
          transactions={transactions.filter(
            (t) => t.category === "essentials" && t.subcategory === "transport"
          )}
          sharePercent={
            totalAlloc === 0
              ? 0
              : Math.round((subAlloc.transport / totalAlloc) * 100)
          }
        />
        <SubcategoryCard
          label="Physical activities"
          icon="🏃‍♀️"
          allocated={subAlloc.physical}
          spent={subSpending.physical}
          colorClass="from-lime-400 to-lime-300"
          transactions={transactions.filter(
            (t) => t.category === "essentials" && t.subcategory === "physical"
          )}
          sharePercent={
            totalAlloc === 0
              ? 0
              : Math.round((subAlloc.physical / totalAlloc) * 100)
          }
        />
      </div>
    </ScreenLayout>
  );
};

const GuiltFreeDetailScreen: React.FC<{
  total: number;
  weights: Record<GuiltSubKey, number>;
  transactions: Transaction[];
  onBack: () => void;
}> = ({ total, weights, transactions, onBack }) => {
  const subAlloc = distributeIntoSubcategories(total, weights);
  const totalAlloc = Object.values(subAlloc).reduce((acc, v) => acc + v, 0);

  const subSpending: SubcategorySpending<GuiltSubKey> = {
    restaurants: 0,
    clubs: 0,
    shopping: 0,
    travel: 0
  };

  transactions
    .filter((t) => t.category === "guiltFree")
    .forEach((t) => {
      if (t.subcategory in subSpending) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (subSpending as any)[t.subcategory] += t.amount;
      }
    });

  return (
    <ScreenLayout
      title="Guilt-free breakdown"
      subtitle="Fun money, clearly separated from rent and essentials."
      topRight={
        <span className="rounded-full bg-violet-500/15 px-2.5 py-1 text-[11px] text-violet-200 ring-1 ring-violet-400/40">
          Play money
        </span>
      }
      onBack={onBack}
    >
      <div className="space-y-4">
        <div className="rounded-3xl bg-gradient-to-br from-violet-500/25 via-violet-500/10 to-fuchsia-500/15 p-[1px] ring-1 ring-violet-400/70 shadow-[0_0_40px_rgba(139,92,246,0.5)]">
          <div className="rounded-[1.4rem] bg-slate-950 p-4">
            <p className="text-[11px] font-medium uppercase tracking-wide text-violet-200/90">
              Total guilt-free budget
            </p>
            <p className="mt-1 text-2xl font-semibold text-slate-50">
              {formatEuro(total)}
            </p>
            <p className="mt-1 text-xs text-slate-300">
              Nights out, coffee dates, impulsive treats—this is money you can
              enjoy without stressing rent.
            </p>
          </div>
        </div>

        <SubcategoryCard
          label="Restaurants & cafés"
          icon="🍣"
          allocated={subAlloc.restaurants}
          spent={subSpending.restaurants}
          colorClass="from-orange-400 to-amber-300"
          lighter
          transactions={transactions.filter(
            (t) =>
              t.category === "guiltFree" &&
              t.subcategory === "restaurants"
          )}
          sharePercent={
            totalAlloc === 0
              ? 0
              : Math.round((subAlloc.restaurants / totalAlloc) * 100)
          }
        />
        <SubcategoryCard
          label="Clubs & nightlife"
          icon="🎧"
          allocated={subAlloc.clubs}
          spent={subSpending.clubs}
          colorClass="from-fuchsia-400 to-pink-400"
          lighter
          transactions={transactions.filter(
            (t) => t.category === "guiltFree" && t.subcategory === "clubs"
          )}
          sharePercent={
            totalAlloc === 0
              ? 0
              : Math.round((subAlloc.clubs / totalAlloc) * 100)
          }
        />
        <SubcategoryCard
          label="Shopping"
          icon="🛍️"
          allocated={subAlloc.shopping}
          spent={subSpending.shopping}
          colorClass="from-violet-400 to-indigo-300"
          lighter
          transactions={transactions.filter(
            (t) => t.category === "guiltFree" && t.subcategory === "shopping"
          )}
          sharePercent={
            totalAlloc === 0
              ? 0
              : Math.round((subAlloc.shopping / totalAlloc) * 100)
          }
        />
        <SubcategoryCard
          label="Travel"
          icon="✈️"
          allocated={subAlloc.travel}
          spent={subSpending.travel}
          colorClass="from-sky-400 to-teal-300"
          lighter
          transactions={transactions.filter(
            (t) => t.category === "guiltFree" && t.subcategory === "travel"
          )}
          sharePercent={
            totalAlloc === 0
              ? 0
              : Math.round((subAlloc.travel / totalAlloc) * 100)
          }
        />
      </div>
    </ScreenLayout>
  );
};

const SpendingInsightsScreen: React.FC<{
  allocation: AllocationResult;
  transactions: Transaction[];
  onBack: () => void;
}> = ({ allocation, transactions, onBack }) => {
  const categories: { key: CategoryKey; label: string; color: string }[] = [
    { key: "rent", label: "Rent", color: "from-emerald-400 to-emerald-300" },
    { key: "essentials", label: "Essentials", color: "from-sky-400 to-sky-300" },
    { key: "guiltFree", label: "Guilt-free", color: "from-violet-400 to-violet-300" },
    { key: "savings", label: "Savings", color: "from-amber-400 to-amber-300" }
  ];

  const totals: Record<CategoryKey, number> = {
    rent: 0,
    essentials: 0,
    guiltFree: 0,
    savings: 0
  };

  transactions.forEach((t) => {
    if (t.category === "essentials") {
      totals.essentials += t.amount;
    } else if (t.category === "guiltFree") {
      totals.guiltFree += t.amount;
    }
  });

  const guiltFreePct =
    allocation.guiltFree === 0
      ? 0
      : Math.round((totals.guiltFree / allocation.guiltFree) * 100);
  const guiltWarning =
    guiltFreePct >= 90
      ? "You’re right at the edge of your guilt-free budget. Try to avoid impulse buys for the rest of the month."
      : guiltFreePct >= 70
      ? "You’ve used most of your guilt-free budget. Plan bigger nights out carefully."
      : "You’re comfortably within your guilt-free budget. Enjoy small treats without stressing.";
  const guiltTone: "warning" | "positive" =
    guiltFreePct >= 70 ? "warning" : "positive";

  return (
    <ScreenLayout
      title="Spending insights"
      subtitle="Simple, human language instead of complicated charts."
      onBack={onBack}
    >
      <div className="space-y-4">
        <div className="rounded-3xl bg-slate-900/70 p-4 ring-1 ring-slate-800">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-400">
              This month so far
            </p>
            <span className="text-[11px] text-slate-500">
              {formatEuro(totals.rent + totals.essentials + totals.guiltFree + totals.savings)}{" "}
              spent
            </span>
          </div>
          <div className="mt-3 space-y-3">
            {categories.map(({ key, label, color }) => {
              const planned = allocation[key];
              const actual = totals[key];
              const pct = planned === 0 ? 0 : Math.round((actual / planned) * 100);
              return (
                <div key={key}>
                  <div className="mb-1 flex items-center justify-between text-[11px] text-slate-400">
                    <span>{label}</span>
                    <span>
                      {formatEuro(actual)} / {formatEuro(planned)} • {pct}%
                    </span>
                  </div>
                  <ProgressBar value={pct} colorClass={color} />
                </div>
              );
            })}
          </div>
        </div>

        <AlertBanner
          tone={guiltTone}
          title={
            guiltFreePct >= 70
              ? "Careful with guilt-free spending"
              : "You’re in a healthy range"
          }
          body={guiltWarning}
        />

        <div className="rounded-3xl bg-slate-900/70 p-4 ring-1 ring-slate-800 space-y-2 text-[11px] text-slate-300">
          <p className="font-medium text-slate-100">
            This week, your money went mainly to:
          </p>
          <ul className="list-disc space-y-1 pl-4">
            <li>Groceries and public transport (essentials)</li>
            <li>Coffee, takeaway, and 2 nights out (guilt-free)</li>
            <li>Automatic transfer to your savings pot</li>
          </ul>
          <p className="mt-2 text-slate-400">
            Costly doesn’t judge—its job is to show the story of your money, and
            protect what matters first.
          </p>
        </div>
      </div>
    </ScreenLayout>
  );
};

const SavingsScreen: React.FC<{
  allocation: AllocationResult;
  onBack: () => void;
}> = ({ allocation, onBack }) => {
  const goal = allocation.savings;
  const current = allocation.savings; // mock: on track
  const pct = goal === 0 ? 0 : Math.min(100, Math.round((current / goal) * 100));

  return (
    <ScreenLayout
      title="Savings"
      subtitle="Tiny amounts each month, big impact over time."
      onBack={onBack}
    >
      <div className="space-y-4">
        <div className="rounded-3xl bg-gradient-to-br from-amber-500/20 via-amber-500/10 to-slate-900 p-[1px] ring-1 ring-amber-400/60">
          <div className="rounded-[1.4rem] bg-slate-950 p-4">
            <p className="text-[11px] font-medium uppercase tracking-wide text-amber-200/90">
              Savings pot
            </p>
            <p className="mt-1 text-2xl font-semibold text-slate-50">
              {formatEuro(current)}
            </p>
            <p className="mt-1 text-xs text-slate-300">
              You&apos;re on track to hit your monthly savings goal.
            </p>

            <div className="mt-3 space-y-1 text-[11px] text-slate-400">
              <div className="flex items-center justify-between">
                <span>Goal this month</span>
                <span className="font-semibold text-slate-100">
                  {formatEuro(goal)}
                </span>
              </div>
              <ProgressBar value={pct} colorClass="from-amber-400 to-amber-300" />
            </div>
          </div>
        </div>

        <AlertBanner
          tone="positive"
          title="Your future self is winning"
          body="Costly quietly pays you first, before fun money. Even if it’s only €20–30 per month, that builds a real buffer over a year."
        />

        <div className="rounded-3xl bg-slate-900/70 p-4 ring-1 ring-slate-800 space-y-2 text-[11px] text-slate-300">
          <p className="font-medium text-slate-100">Example goals</p>
          <ul className="list-disc space-y-1 pl-4">
            <li>Emergency cushion for unexpected bills</li>
            <li>Flight home, summer trips, or study abroad</li>
            <li>Moving costs for your next flat</li>
          </ul>
          <p className="mt-2 text-slate-400">
            You choose what you’re saving for—Costly just makes sure the money
            gets there automatically.
          </p>
        </div>
      </div>
    </ScreenLayout>
  );
};

const SmartAdjustmentScreen: React.FC<{ onBack: () => void }> = ({
  onBack
}) => {
  const before = calculateAllocation({
    income: INITIAL_INCOME,
    rent: INITIAL_RENT,
    essentialsPct: INITIAL_ESSENTIALS_PCT,
    savingsPct: INITIAL_SAVINGS_PCT
  });

  const after = calculateAllocation(LOW_INCOME_EXAMPLE);

  return (
    <ScreenLayout
      title="Smart adjustments"
      subtitle="See how Vault reacts when income is low."
      onBack={onBack}
    >
      <div className="space-y-4">
        <div className="rounded-3xl bg-slate-900/70 p-4 ring-1 ring-slate-800">
          <p className="text-xs font-medium text-slate-400">
            Edge case example
          </p>
          <p className="mt-1 text-sm text-slate-100">
            Income drops from {formatEuro(1200)} to {formatEuro(900)}.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 text-[11px]">
          <div className="rounded-3xl bg-slate-900/80 p-3 ring-1 ring-slate-800">
            <p className="mb-2 text-[11px] font-semibold text-slate-200">
              Before (normal month)
            </p>
            <ul className="space-y-1 text-slate-400">
              <li>Income: {formatEuro(1200)}</li>
              <li>Rent: {formatEuro(before.rent)}</li>
              <li>Essentials: {formatEuro(before.essentials)}</li>
              <li>Guilt-free: {formatEuro(before.guiltFree)}</li>
              <li>Savings: {formatEuro(before.savings)}</li>
            </ul>
          </div>
          <div className="rounded-3xl bg-slate-900/80 p-3 ring-1 ring-slate-800">
            <p className="mb-2 text-[11px] font-semibold text-slate-200">
              After (tight month)
            </p>
            <ul className="space-y-1 text-slate-400">
              <li>Income: {formatEuro(900)}</li>
              <li>Rent: {formatEuro(after.rent)}</li>
              <li>Essentials: {formatEuro(after.essentials)}</li>
              <li className="text-amber-300">
                Guilt-free: {formatEuro(after.guiltFree)} (shrunk first)
              </li>
              <li>Savings: {formatEuro(after.savings)}</li>
            </ul>
          </div>
        </div>

        <AlertBanner
          tone="warning"
          title="Guilt-free shrinks first"
          body="When income is low, Costly protects your rent and essentials. Guilt-free spending is the first pot to shrink, so you can still cover the basics without stress."
        />

        <div className="rounded-3xl bg-slate-900/70 p-4 ring-1 ring-slate-800 text-[11px] text-slate-300 space-y-2">
          <p className="font-medium text-slate-100">
            Clear rules, no surprises
          </p>
          <ul className="list-disc space-y-1 pl-4">
            <li>Rent is never used for casual spending.</li>
            <li>Essentials stay as close to target as possible.</li>
            <li>Savings are kept if there’s room.</li>
            <li>Only then do we touch your guilt-free money.</li>
          </ul>
        </div>
      </div>
    </ScreenLayout>
  );
};

const NotificationsScreen: React.FC = () => {
  const sampleNotifications = [
    {
      title: "Income detected — your money has been split",
      body: "€1,200 hit your account. Rent, essentials, savings, and guilt-free pots are all updated.",
      time: "Just now"
    },
    {
      title: "Rent Vault secured",
      body: "€500 moved to your locked Rent Vault. This money is now protected from everyday spending.",
      time: "Today • 09:12"
    },
    {
      title: "Careful: you’re close to your guilt-free limit",
      body: "You’ve used 82% of your guilt-free budget. Try to avoid impulse purchases this week.",
      time: "Yesterday • 21:04"
    },
    {
      title: "You can safely spend €140 this month",
      body: "Based on your remaining guilt-free budget, €140 is safe to spend without touching rent or essentials.",
      time: "Mon • 08:30"
    }
  ];

  return (
    <ScreenLayout
      title="Notifications"
      subtitle="Short, clear updates—only when it matters."
    >
      <div className="space-y-3">
        {sampleNotifications.map((n, idx) => (
          <div
            key={idx}
            className="rounded-3xl bg-slate-900/70 p-4 ring-1 ring-slate-800"
          >
            <p className="text-xs font-medium text-slate-100">{n.title}</p>
            <p className="mt-1 text-[11px] text-slate-400">{n.body}</p>
            <p className="mt-2 text-[10px] text-slate-500">{n.time}</p>
          </div>
        ))}
      </div>
    </ScreenLayout>
  );
};

const AddExpenseScreen: React.FC<{
  allocation: AllocationResult;
  onSave: (tx: Transaction) => void;
  onCancel: () => void;
}> = ({ allocation, onSave, onCancel }) => {
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<MainExpenseCategory>("essentials");
  const [subcategory, setSubcategory] = useState<
    EssentialsSubKey | GuiltSubKey
  >("groceries");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");

  const handleCategoryChange = (value: MainExpenseCategory) => {
    setCategory(value);
    if (value === "essentials") {
      setSubcategory("groceries");
    } else {
      setSubcategory("restaurants");
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amount);
    if (!name || isNaN(amt) || amt <= 0) return;

    const tx: Transaction = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name,
      amount: amt,
      category,
      subcategory,
      date,
      notes: notes || undefined
    };
    onSave(tx);
  };

  return (
    <ScreenLayout
      title="Add expense"
      subtitle="Log a real-world purchase and see its impact."
      onBack={onCancel}
    >
      <form
        className="space-y-4"
        onSubmit={handleSubmit}
      >
        <div className="rounded-3xl bg-slate-900/70 p-4 ring-1 ring-slate-800 space-y-3">
          <div>
            <p className="text-xs font-medium text-slate-400">Expense name</p>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Carrefour groceries"
              className="mt-1 w-full rounded-2xl bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none ring-1 ring-slate-800 focus:ring-emerald-500"
            />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-400">Amount (€)</p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-base text-slate-500">€</span>
              <input
                type="number"
                step="0.01"
                min="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full bg-slate-950 text-sm font-semibold text-slate-50 outline-none ring-1 ring-slate-800 rounded-2xl px-3 py-2"
                placeholder="24"
              />
            </div>
          </div>
        </div>

        <div className="rounded-3xl bg-slate-900/70 p-4 ring-1 ring-slate-800 space-y-3">
          <div className="flex gap-3">
            <div className="flex-1">
              <p className="text-xs font-medium text-slate-400">
                Main category
              </p>
              <select
                value={category}
                onChange={(e) =>
                  handleCategoryChange(e.target.value as MainExpenseCategory)
                }
                className="mt-1 w-full rounded-2xl bg-slate-950 px-3 py-2 text-xs text-slate-100 outline-none ring-1 ring-slate-800"
              >
                <option value="essentials">Essentials</option>
                <option value="guiltFree">Guilt-free</option>
              </select>
            </div>
            <div className="flex-1">
              <p className="text-xs font-medium text-slate-400">
                Subcategory
              </p>
              <select
                value={subcategory}
                onChange={(e) =>
                  setSubcategory(e.target.value as EssentialsSubKey | GuiltSubKey)
                }
                className="mt-1 w-full rounded-2xl bg-slate-950 px-3 py-2 text-xs text-slate-100 outline-none ring-1 ring-slate-800"
              >
                {category === "essentials" ? (
                  <>
                    <option value="groceries">Groceries</option>
                    <option value="subscriptions">Subscriptions</option>
                    <option value="transport">Transport</option>
                    <option value="physical">Physical activities</option>
                  </>
                ) : (
                  <>
                    <option value="restaurants">Restaurants</option>
                    <option value="clubs">Clubs / nightlife</option>
                    <option value="shopping">Shopping</option>
                    <option value="travel">Travel</option>
                  </>
                )}
              </select>
            </div>
          </div>

          <div className="flex gap-3">
            <div className="flex-1">
              <p className="text-xs font-medium text-slate-400">Date</p>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1 w-full rounded-2xl bg-slate-950 px-3 py-2 text-xs text-slate-100 outline-none ring-1 ring-slate-800"
              />
            </div>
          </div>

          <div>
            <p className="text-xs font-medium text-slate-400">Notes (optional)</p>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. weekly groceries with flatmates"
              className="mt-1 w-full rounded-2xl bg-slate-950 px-3 py-2 text-xs text-slate-100 outline-none ring-1 ring-slate-800 resize-none h-16"
            />
          </div>
        </div>

        <div className="rounded-3xl bg-slate-900/70 p-4 ring-1 ring-slate-800 text-[11px] text-slate-300 space-y-1">
          <p className="font-medium text-slate-100">Impact preview</p>
          <p>
            Essentials pot: {formatEuro(allocation.essentials)} · Guilt-free pot:{" "}
            {formatEuro(allocation.guiltFree)}
          </p>
          <p className="text-slate-500">
            Expenses can’t be logged to Rent Vault or Savings in this prototype.
          </p>
        </div>

        <div className="flex items-center justify-between gap-3 pb-5">
          <SecondaryButton
            type="button"
            fullWidth={false}
            onClick={onCancel}
          >
            Cancel
          </SecondaryButton>
          <PrimaryButton
            type="submit"
            fullWidth={false}
          >
            Save expense
          </PrimaryButton>
        </div>
      </form>
    </ScreenLayout>
  );
};

// ---- Root App ----

export const App: React.FC = () => {
  const [screen, setScreen] = useState<ScreenId>("onboarding");

  const [income, setIncome] = useState(INITIAL_INCOME);
  const [rent, setRent] = useState(INITIAL_RENT);
  const [essentialsPct, setEssentialsPct] =
    useState<number>(INITIAL_ESSENTIALS_PCT);
  const [savingsPct, setSavingsPct] = useState<number>(INITIAL_SAVINGS_PCT);
  const [guiltFreePct, setGuiltFreePct] =
    useState<number>(INITIAL_GUILT_PCT);

  const [essentialsWeights, setEssentialsWeights] =
    useState<Record<EssentialsSubKey, number>>(DEFAULT_ESSENTIALS_WEIGHTS);
  const [guiltWeights, setGuiltWeights] =
    useState<Record<GuiltSubKey, number>>(DEFAULT_GUILT_WEIGHTS);

  const [transactions, setTransactions] = useState<Transaction[]>([]);

  const allocation = useMemo(
    () =>
      calculateAllocation({
        income,
        rent,
        essentialsPct,
        savingsPct,
        guiltFreePct
      }),
    [income, rent, essentialsPct, savingsPct, guiltFreePct]
  );

  const handleSetupChange = (values: {
    income: number;
    rent: number;
    essentialsPct: number;
    savingsPct: number;
    guiltFreePct: number;
    essentialsWeights: Record<EssentialsSubKey, number>;
    guiltWeights: Record<GuiltSubKey, number>;
  }) => {
    setIncome(values.income);
    setRent(values.rent);
    setEssentialsPct(values.essentialsPct);
    setSavingsPct(values.savingsPct);
    setGuiltFreePct(values.guiltFreePct);
    setEssentialsWeights(values.essentialsWeights);
    setGuiltWeights(values.guiltWeights);
  };

  const mainScreens: ScreenId[] = [
    "home",
    "rent",
    "essentialsDetail",
    "guiltDetail",
    "addExpense"
  ];

  const showBottomNav = mainScreens.includes(screen);

  return (
    <>
      {screen === "onboarding" && (
        <OnboardingScreen onGetStarted={() => setScreen("setup")} />
      )}

      {screen === "setup" && (
        <SetupScreen
          income={income}
          rent={rent}
          essentialsPct={essentialsPct}
          savingsPct={savingsPct}
           guiltFreePct={guiltFreePct}
          essentialsWeights={essentialsWeights}
          guiltWeights={guiltWeights}
          onChange={handleSetupChange}
          onComplete={() => setScreen("home")}
        />
      )}

      {screen === "home" && (
        <HomeScreen
          allocation={allocation}
          income={income}
          rent={rent}
          transactions={transactions}
          onOpenEssentials={() => setScreen("essentialsDetail")}
          onOpenGuiltFree={() => setScreen("guiltDetail")}
        />
      )}

      {screen === "rent" && (
        <RentVaultScreen
          rentAmount={allocation.rent}
          onBack={() => setScreen("home")}
        />
      )}

      {screen === "essentialsDetail" && (
        <EssentialsDetailScreen
          total={allocation.essentials}
          weights={essentialsWeights}
          transactions={transactions}
          onBack={() => setScreen("home")}
        />
      )}

      {screen === "guiltDetail" && (
        <GuiltFreeDetailScreen
          total={allocation.guiltFree}
          weights={guiltWeights}
          transactions={transactions}
          onBack={() => setScreen("home")}
        />
      )}

      {screen === "insights" && (
        <SpendingInsightsScreen
          allocation={allocation}
          transactions={transactions}
          onBack={() => setScreen("home")}
        />
      )}

      {screen === "savings" && (
        <SavingsScreen
          allocation={allocation}
          onBack={() => setScreen("home")}
        />
      )}

      {screen === "smart" && (
        <SmartAdjustmentScreen onBack={() => setScreen("home")} />
      )}

      {screen === "notifications" && <NotificationsScreen />}

      {screen === "addExpense" && (
        <AddExpenseScreen
          allocation={allocation}
          onSave={(tx) => {
            setTransactions((prev) => [...prev, tx]);
            setScreen("home");
          }}
          onCancel={() => setScreen("home")}
        />
      )}

      {showBottomNav && (
        <BottomNav
          active={screen}
          onChange={(target) => {
            setScreen(target);
          }}
        />
      )}
    </>
  );
};

export default App;

