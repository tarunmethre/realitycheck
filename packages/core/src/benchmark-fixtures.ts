import type { Framework } from "@realitycheck/shared";

type Fixture = {
  fixtureId: string;
  id: string;
  expected: boolean;
  expectedLine: number | null;
  name: string;
  source: string;
  rationale: string;
  framework: Framework;
  difficulty: "advanced";
};

export const advancedFixtures = [
  {
    fixtureId: "profile-aliased-save",
    id: "RC001",
    expected: true,
    expectedLine: 5,
    name: "Profile actions menu passes an aliased empty handler",
    source: `const disabledSave = () => {};
const internalSave = disabledSave;
const onSave = internalSave as () => void;
export function ProfileActions() {
  return <button onClick={onSave}>Save profile</button>;
}`,
    rationale: "Both immutable aliases resolve to an empty callback.",
    framework: "react",
    difficulty: "advanced",
  },
  {
    fixtureId: "profile-override",
    id: "RC001",
    expected: false,
    expectedLine: null,
    name: "Component props override an empty fallback",
    source: `const fallback = () => {};
export function ProfileActions() {
  const actions = { onClick: () => openProfileEditor() };
  return <button onClick={fallback} {...actions}>Edit profile</button>;
}`,
    rationale: "The later spread provides the effective callback.",
    framework: "react",
    difficulty: "advanced",
  },
  {
    fixtureId: "sales-literal-list",
    id: "RC002",
    expected: true,
    expectedLine: 4,
    name: "Revenue dashboard renders canned transaction records",
    source: `const transactions = [{ id: "seed-order", total: 34 }];
export function RevenueRows() {
  return <ul>
    {transactions.map(({ id, total }) => <li key={id}>{total}</li>)}
  </ul>;
}`,
    rationale: "A dashboard-like record list renders a local literal array.",
    framework: "react",
    difficulty: "advanced",
  },
  {
    fixtureId: "sales-state-defaults",
    id: "RC002",
    expected: false,
    expectedLine: null,
    name: "Analytics shows loaded network data after an initial default",
    source: `export function RevenuePanel() {
  const [revenue, setRevenue] = useState(0);
  useEffect(() => { loadRevenue().then(setRevenue); }, []);
  return <output>{revenue}</output>;
}`,
    rationale: "A state default is distinct from a static rendered metric.",
    framework: "react",
    difficulty: "advanced",
  },
  {
    fixtureId: "settings-aliased-route",
    id: "RC005",
    expected: true,
    expectedLine: 4,
    name: "Settings menu renders an aliased placeholder route",
    source: `const placeholder = "#";
const destination = placeholder;
export function PrivacyNav() {
  return <a href={destination}>Privacy</a>;
}`,
    rationale:
      "The href resolves to a bare fragment through immutable bindings.",
    framework: "react",
    difficulty: "advanced",
  },
  {
    fixtureId: "billing-modal-action",
    id: "RC005",
    expected: false,
    expectedLine: null,
    name: "Billing help opens a modal intentionally",
    source: `export function BillingHelp({ openHelp }) {
  return <a href="#" onClick={(event) => {
    event.preventDefault();
    openHelp();
  }}>Help with billing</a>;
}`,
    rationale: "A declared click handler intercepts the navigation.",
    framework: "react",
    difficulty: "advanced",
  },
  {
    fixtureId: "orders-swallowed-write",
    id: "RC008",
    expected: true,
    expectedLine: 4,
    name: "Order service swallows a write exception",
    source: `export async function saveOrder(order: Order) {
  try {
    await repository.write(order);
  } catch {}
  return { processed: true };
}`,
    rationale:
      "The catch body contains no recoverable action or suppression note.",
    framework: "vanilla",
    difficulty: "advanced",
  },
  {
    fixtureId: "orders-rethrows",
    id: "RC008",
    expected: false,
    expectedLine: null,
    name: "Order service wraps its write exception",
    source: `export async function saveOrder(order: Order) {
  try {
    await repository.write(order);
  } catch (cause) {
    throw new Error("Unable to save order", { cause });
  }
}`,
    rationale: "A wrapped error propagates failure to the caller.",
    framework: "vanilla",
    difficulty: "advanced",
  },
  {
    fixtureId: "inventory-export-stub",
    id: "RC010",
    expected: true,
    expectedLine: 3,
    name: "Export service has an explicit stub inside a factory",
    source: `export function makeInventoryExporter() {
  return async function exportInventory() {
    throw new Error("Not implemented: export inventory");
  };
}`,
    rationale: "The nested callback unconditionally throws the built-in Error.",
    framework: "vanilla",
    difficulty: "advanced",
  },
  {
    fixtureId: "inventory-conditional-guard",
    id: "RC010",
    expected: false,
    expectedLine: null,
    name: "Inventory export supports CSV and rejects an unsupported format",
    source: `export function exportInventory(format: string, items: Item[]) {
  if (format !== "csv") throw new Error("Not implemented: this format");
  return writeCSV(items);
}`,
    rationale:
      "The placeholder is a conditional guard with a working CSV path.",
    framework: "vanilla",
    difficulty: "advanced",
  },
] as const satisfies readonly Fixture[];
