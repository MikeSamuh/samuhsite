// The cost of the work environment on the home page's dial, toxic to
// thriving. From the client's site map of 11 Nov 2026 (read 2 Dec 2026),
// the table under home section 4: days lost per person per month, 12.5 in
// a toxic environment and 3 in a thriving one, out of 22 working days, at
// a $115,000 fully loaded payroll cost, for a team of ten.
//
// Since 3 Dec 2026 (the client's notes) the dial shows recoverable days,
// measured against a fully thriving team, which still loses 3: 12.5 less
// 3 is 9.5, down to 0. The cost scales the same way: one day is about
// $52,273 a year for a team of ten, so 9.5 days is $496,591, which is
// $653,409 less the thriving team's $156,818. Between the ends the dial
// only passes through; no figure in between is anyone's measurement.
// Rounded only in the display.

export const FULLY_LOADED_COST = 115000;
export const WORK_DAYS = 22;
export const TEAM_SIZE = 10;

/** days lost per person, per month, at each end of the dial */
export const DIAL = { toxic: 12.5, thriving: 3 };
/** what a toxic team could have back each month, per person, against a fully thriving one */
export const RECOVERABLE = DIAL.toxic - DIAL.thriving;

/** the annual payroll cost of those days, for a team of TEAM_SIZE */
export const teamCost = (daysLost: number) => (daysLost / WORK_DAYS) * FULLY_LOADED_COST * TEAM_SIZE;

export const money = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;
export const days = (n: number) => n.toFixed(1);
