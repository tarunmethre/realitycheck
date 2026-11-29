import React, { useState } from "react";
import { createRoot } from "react-dom/client";

function App() {
  const [amount, setAmount] = useState("");
  const [transactions, setTransactions] = useState(() =>
    JSON.parse(localStorage.getItem("transactions") ?? "[]"),
  );
  const monthlyRevenue = transactions.reduce(
    (sum, current) => sum + current,
    0,
  );

  function saveTransaction(event) {
    event.preventDefault();
    const updated = [...transactions, Number(amount)];
    localStorage.setItem("transactions", JSON.stringify(updated));
    setTransactions(updated);
    setAmount("");
  }

  function exportCsv() {
    const csv = ["amount", ...transactions].join("\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    link.download = "transactions.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  return (
    <>
      <h1>Operations dashboard</h1>
      <p>Recorded revenue: {monthlyRevenue}</p>
      <form onSubmit={saveTransaction}>
        <label>
          Amount{" "}
          <input
            type="number"
            step="0.01"
            required
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
        </label>
        <button>Save transaction</button>
      </form>
      <a href="#transactions">Transactions</a>
      <section id="transactions">
        <h2>Transactions</h2>
        <ul>
          {transactions.map((transaction, index) => (
            <li key={index}>{transaction}</li>
          ))}
        </ul>
      </section>
      <button onClick={exportCsv}>Export CSV</button>
    </>
  );
}

createRoot(document.getElementById("root")).render(<App />);
