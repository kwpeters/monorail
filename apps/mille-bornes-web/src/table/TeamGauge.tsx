import type { TeamIndex } from "@repo/mille-bornes-core/ids";
import { type CSSProperties, type ReactElement } from "react";
import { teamLabel } from "../text/teamName.mjs";
import { gaugeNotches, gaugePercent } from "./gaugeMath.mjs";


/** What `TeamGauge` shows. */
export interface TeamGaugeProps {
    team:    TeamIndex;
    /** The team's miles. */
    miles:   number;
    /** The trip distance in miles. */
    trip:    number;
    /** The id of the nameplate heading, which labels the team's lane. */
    titleId: string;
}


// The dial's fill and each notch's angle are CSS custom properties, which the
// naming rules do not allow as object keys.
/* eslint-disable @typescript-eslint/naming-convention */
function fillStyle(percent: number): CSSProperties {
    return { "--p": percent } as CSSProperties;
}


function notchStyle(angle: number): CSSProperties {
    return { "--a": `${angle}deg` } as CSSProperties;
}
/* eslint-enable @typescript-eslint/naming-convention */


/**
 * One team's gauge: a dial that sweeps 240 degrees from 8:00 over the top to
 * a checkered finish at 4:00, filling with the team's miles, with a notch for
 * every 100 miles, the miles and the trip in its middle, and a "TEAM N"
 * nameplate in the open gap at the bottom.  The dial is a progress bar for
 * assistive technology and the anchor the card flights land on; the nameplate
 * is a heading beside it, because a progress bar's children are presentational.
 * @param props - The team, its miles, the trip and the heading's id
 * @returns The gauge
 */
export function TeamGauge(props: TeamGaugeProps): ReactElement {
    const { team, miles, trip, titleId } = props;
    const tripText = trip.toLocaleString("en-US");

    return (
        <div className="gauge-box">
            <div
                className="gauge"
                role="progressbar"
                aria-label={`${teamLabel(team)} miles`}
                aria-valuemin={0}
                aria-valuemax={trip}
                aria-valuenow={miles}
                aria-valuetext={`${miles} of ${tripText} miles`}
                data-anim-anchor={`team-${team}-card`}
                style={fillStyle(gaugePercent(miles, trip))}
            >
                <div className="gauge-arc" />
                {gaugeNotches(trip).map((angle) => (
                    <i key={angle} className="gauge-tick" style={notchStyle(angle)} />
                ))}
                <i className="gauge-start" />
                <i className="gauge-finish" />
                <div className="gauge-read">
                    <span className="miles-number">{miles}</span>
                    <span className="miles-of">{`of ${tripText}`}</span>
                </div>
            </div>
            <h2 id={titleId} className="team-name">{teamLabel(team)}</h2>
        </div>
    );
}
