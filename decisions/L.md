# L · Landing page

- Read the current desk snapshot with its existing reader. It already reads the
  same replay files as the replay endpoint, so the page needs neither an
  internal fetch nor a separate query for floor counts. The shared refresh
  component keeps the landing page current at the desk's configured interval.
- A replay comparison needs both Redah's result and the deliver-anyway
  baseline. If only Redah's result is available, show the resolution share
  and leave the comparison empty. The proof can be changed in
  `src/landing/proof.ts`.
- The compile roll uses the run's test totals and passed acceptance journal
  entries. It takes the approver's name from the playbook registry. A row is
  omitted when the source has yet to record that step. The roll can be
  changed in `app/(landing)/details.tsx`.
