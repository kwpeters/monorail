// A script, not part of the package's API: plays many seeded simulated games
// and reports every failure.
//
//     npm run soak -w @repo/mille-bornes-core -- <games> [draw-options]
//
// Game n uses seed n; the seed picks the seat count, the game length and the
// policy (Bot and Random alternate in blocks of 12 seeds), so every
// combination is played.  With `draw-options` every game has both draw options
// on, and the script also times `isDeadPosition()` at every Turn and Drawing
// state.  A failing game is replayed with
//
//     playGame({ ...config, length, drawOptions }, seededRandom(seed), undefined,
//         { policy })

import { isDeadPosition } from "./deadPosition.mjs";
import { classicDrawOptions, defaultDrawOptions } from "./drawOptions.mjs";
import { type Game, type GameConfig } from "./game.mjs";
import { type GameLength } from "./scoring.mjs";
import { playGame, seededRandom, simulationPolicySchema } from "./simulation.mjs";
import { oneOnOne, threeByTwo, threeSolo, twoByTwo } from "./testHelpers.mjs";


const configs: ReadonlyArray<() => GameConfig> = [oneOnOne, threeSolo, twoByTwo, threeByTwo];
const lengths: ReadonlyArray<GameLength> = ["Quick", "Short", "Full"];
const policies = simulationPolicySchema.options;


function soak(games: number, drawOptions: boolean): number {
    const started = performance.now();
    let failures = 0;
    let races = 0;
    let steps = 0;
    let checks = 0;
    let checkMs = 0;
    let maxCheckMs = 0;
    // Times the dead check at the moments the engine runs it: a turn's start.
    const timeDeadCheck = (g: Game): void => {
        if (g.phase.kind !== "Turn" && g.phase.kind !== "Drawing") {
            return;
        }
        const t0 = performance.now();
        isDeadPosition(g);
        const ms = performance.now() - t0;
        checks++;
        checkMs += ms;
        maxCheckMs = Math.max(maxCheckMs, ms);
    };
    for (let seed = 1; seed <= games; seed++) {
        const base = configs[seed % configs.length]!();
        const length = lengths[Math.floor(seed / configs.length) % lengths.length]!;
        const block = Math.floor(seed / (configs.length * lengths.length));
        const policy = policies[block % policies.length]!;
        const seats = base.teams.flat().length;
        const options = drawOptions ? defaultDrawOptions : classicDrawOptions;
        const label = `${policy} policy, ${seats} seats, ${length}, seed ${seed}` +
            (drawOptions ? ", draw options" : "");
        try {
            const rand = seededRandom(seed);
            const result = playGame(
                { ...base, length, drawOptions: options },
                rand,
                undefined,
                { label, policy, ...(drawOptions ? { onStep: timeDeadCheck } : {}) }
            );
            if (result.failed) {
                failures++;
                console.log(`FAILED ${result.error}`);
            }
            else {
                races += result.value.racesPlayed;
                steps += result.value.steps;
            }
        }
        catch (err) {
            // A throw is the crash the soak exists to find: report its seed.
            failures++;
            console.log(`FAILED ${label}: threw ${err instanceof Error ? err.stack : String(err)}`);
        }
    }
    const seconds = ((performance.now() - started) / 1000).toFixed(1);
    console.log(`${games} games, ${failures} failed; ${races} races, ${steps} steps; ${seconds} s`);
    if (drawOptions) {
        const us = (ms: number): string => `${(ms * 1000).toFixed(1)} µs`;
        console.log(
            `dead check: mean ${us(checkMs / Math.max(1, checks))}, max ${us(maxCheckMs)} ` +
            `over ${checks} states`
        );
    }
    return failures;
}


const games = Number(process.argv[2]);
const mode = process.argv[3];
if (!Number.isInteger(games) || games < 1 || (mode !== undefined && mode !== "draw-options")) {
    console.error(
        "Usage: npm run soak -w @repo/mille-bornes-core -- <games> [draw-options]  (games > 0)"
    );
    process.exitCode = 2;
}
else if (soak(games, mode === "draw-options") > 0) {
    // exitCode, not exit(), so the failure lines are flushed first.
    process.exitCode = 1;
}
