import { type GameConfig } from "./game.mjs";
import { playGame, seededRandom, simulationPolicySchema } from "./simulation.mjs";
import { fnv1a32, oneOnOne, threeByTwo, threeSolo, twoByTwo } from "./testHelpers.mjs";


const layouts: ReadonlyArray<readonly [string, () => GameConfig]> = [
    ["oneOnOne", oneOnOne],
    ["threeSolo", threeSolo],
    ["twoByTwo", twoByTwo],
    ["threeByTwo", threeByTwo],
];


// Keys that later tasks add to states and events; dropped so a classic run
// hashes the same before and after.
const newKeys = new Set(["outOfPlay", "reshuffles", "drawOptions", "cause"]);
const dropNew = (key: string, value: unknown): unknown => newKeys.has(key) ? undefined : value;


// [label, hash of every state, applied command and its events, step count]
type Pin = readonly [string, string, number];
const pinned: ReadonlyArray<Pin> = [
    ["oneOnOne Bot 1", "164bf928", 69],
    ["oneOnOne Bot 2", "107f14dc", 142],
    ["oneOnOne Bot 3", "c2b1b8e3", 140],
    ["oneOnOne Bot 4", "5965ab61", 139],
    ["oneOnOne Bot 5", "3efa972c", 83],
    ["oneOnOne Random 1", "4c076613", 385],
    ["oneOnOne Random 2", "3b85b289", 354],
    ["oneOnOne Random 3", "76ab67f5", 198],
    ["oneOnOne Random 4", "094ce201", 490],
    ["oneOnOne Random 5", "e85a685b", 402],
    ["threeSolo Bot 1", "00e4e094", 165],
    ["threeSolo Bot 2", "a47591dc", 122],
    ["threeSolo Bot 3", "d54d7b3c", 173],
    ["threeSolo Bot 4", "c819ed28", 244],
    ["threeSolo Bot 5", "433f6682", 182],
    ["threeSolo Random 1", "f4a0483f", 615],
    ["threeSolo Random 2", "5e8a7813", 410],
    ["threeSolo Random 3", "fab947d6", 593],
    ["threeSolo Random 4", "6ec12855", 1025],
    ["threeSolo Random 5", "78d4b67a", 405],
    ["twoByTwo Bot 1", "0ff71589", 129],
    ["twoByTwo Bot 2", "186450e6", 92],
    ["twoByTwo Bot 3", "f1d001f9", 62],
    ["twoByTwo Bot 4", "b389a5fb", 81],
    ["twoByTwo Bot 5", "fd56d326", 109],
    ["twoByTwo Random 1", "c59c4b31", 628],
    ["twoByTwo Random 2", "5b7e294f", 622],
    ["twoByTwo Random 3", "c808a761", 170],
    ["twoByTwo Random 4", "e22370a4", 211],
    ["twoByTwo Random 5", "4d10d4e5", 518],
    ["threeByTwo Bot 1", "15fa36e2", 156],
    ["threeByTwo Bot 2", "419fca65", 153],
    ["threeByTwo Bot 3", "9370798e", 132],
    ["threeByTwo Bot 4", "4f7a7d69", 137],
    ["threeByTwo Bot 5", "955d3a74", 109],
    ["threeByTwo Random 1", "7fe88793", 209],
    ["threeByTwo Random 2", "f86940c1", 632],
    ["threeByTwo Random 3", "5061e127", 927],
    ["threeByTwo Random 4", "16d85120", 707],
    ["threeByTwo Random 5", "41a34b60", 312],
];


describe("classic replay", () => {

    it("replays seeded classic games exactly as before", () => {
        const actual: Array<Pin> = [];
        for (const [layout, config] of layouts) {
            for (const policy of simulationPolicySchema.options) {
                for (let seed = 1; seed <= 5; seed++) {
                    let hash = "";
                    const fold = (value: unknown): void => {
                        hash = fnv1a32(hash + JSON.stringify(value, dropNew));
                    };
                    const result = playGame(
                        { ...config(), length: "Short" },
                        seededRandom(seed),
                        undefined,
                        {
                            policy,
                            onStep:    fold,
                            onApplied: (command, events) => fold([command, events]),
                        }
                    ).throwIfFailed();
                    actual.push([`${layout} ${policy} ${seed}`, hash, result.steps]);
                }
            }
        }
        expect(actual).toEqual(pinned);
    });

});
