# Dashboard

[Version française](../fr/09-dashboard.md)

The `/` page (built in `feature/core-architecture`) shows KPI cards and a recent-orders
table. **This data is static demo data**: it comes from no API call and must never be treated
as real business figures. A visible banner on the screen explicitly states that it is
demonstration data.

This is a deliberate scope choice: the API documented in this project exposes no aggregated
statistics operation (revenue over time, order counts, and so on); inventing such an endpoint
would fall outside the backend contract. If a future API change exposed such metrics, this
page would be the natural place to wire them in.

See also: [08-orders.md](./08-orders.md), [01-overview.md](./01-overview.md).
