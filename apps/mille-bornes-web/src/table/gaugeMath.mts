// The gauge sweeps 240 degrees clockwise from the 8:00 position (240 degrees
// from the top) over the top to the 4:00 position, and has a notch for every
// 100 miles of the trip.
const sweepStartDeg = 240;
const sweepDeg = 240;
const notchMiles = 100;


/**
 * Gets how far along the trip a team is.
 * @param miles - The team's miles
 * @param trip - The trip distance in miles
 * @returns The share of the trip from 0 to 100, rounded to two decimals; 0
 * for a trip of no length
 */
export function gaugePercent(miles: number, trip: number): number {
    if (trip <= 0) {
        return 0;
    }
    const percent = Math.min(100, Math.max(0, (miles / trip) * 100));
    return Math.round(percent * 100) / 100;
}


/**
 * Gets where the notches go: one for every 100 miles below the trip, so none
 * at the start or the finish.
 * @param trip - The trip distance in miles
 * @returns The notches' angles in degrees, from 0 up to 360, clockwise from
 * the top of the dial, rounded to one decimal
 */
export function gaugeNotches(trip: number): ReadonlyArray<number> {
    const count = Math.max(0, Math.ceil(trip / notchMiles) - 1);
    return Array.from({ length: count }, (_, i) => {
        const angle = (sweepStartDeg + sweepDeg * (notchMiles * (i + 1)) / trip) % 360;
        return Math.round(angle * 10) / 10;
    });
}
