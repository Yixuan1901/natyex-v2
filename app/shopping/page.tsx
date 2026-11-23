export default function ShoppingPage() {
  return (
    <main className="settings-page">
      <a className="back-link" href="/">← Back to Home</a>
      <p className="eyebrow">SHOPPING & HOUSEHOLD STOCK</p>
      <h1>Shopping</h1>
      <p className="settings-intro">
        Organise shopping lists and keep track of household supplies.
      </p>

      <section className="settings-card">
        <h2>Shopping Lists</h2>
        <p>Create and manage shared shopping lists.</p>
      </section>

      <section className="settings-card">
        <h2>Groceries Stock</h2>
        <p>Track items, quantities and stock conditions.</p>
      </section>

      <section className="settings-card">
        <h2>Shopping History</h2>
        <p>Review previous purchases.</p>
      </section>
    </main>
  );
}
