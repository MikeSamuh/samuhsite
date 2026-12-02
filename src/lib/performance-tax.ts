// The cost of the work environment at the two ends of the home page's
// dial, toxic and thriving. From the client's site map of 11 Nov 2026
// (read 2 Dec 2026), the table under home section 4: days lost per person
// per month, 12.5 and 3, out of 22 working days, and the annual cost for a
// team of ten, $653,409 and $156,818, which is that share of a $115,000
// fully loaded payroll cost for each of the ten. "Calculated for a typical
// Fortune 500 company and team size of 10. Based on a Sapien Labs data
// sample of 32K people." Between the ends the dial moves the days in
// proportion and the cost follows from them (the client's ask), so no
// figure in between is anyone's measurement. Rounded only in the display.
//
// The same cell of the site map also carries an earlier pair, 12 and 2
// days, $632,500 and $104,545. The table is the later working and agrees
// with itself, so it is the one used. TODO(content): confirm with Jake.
// Until 2 Dec 2026 this was six steps, one for each MHQ band, per person.

export const FULLY_LOADED_COST = 115000;
export const WORK_DAYS = 22;
export const TEAM_SIZE = 10;

/** days lost per person, per month, at each end of the dial */
export const DIAL = { toxic: 12.5, thriving: 3 };

/** the annual payroll cost of those days, for a team of TEAM_SIZE */
export const teamCost = (daysLost: number) => (daysLost / WORK_DAYS) * FULLY_LOADED_COST * TEAM_SIZE;

export const money = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;
export const days = (n: number) => n.toFixed(1);
