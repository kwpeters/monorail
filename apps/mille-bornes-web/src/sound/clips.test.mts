import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { clipManifest, clipNames, clipUrl } from "./clips.mjs";


const clipsDir = join(import.meta.dirname, "clips");


describe("clips", () => {

    it("has exactly the 27 clips named in clipNames", () => {
        expect(clipNames).toHaveLength(27);
        expect(new Set(clipNames).size).toBe(27);
        expect(Object.keys(clipManifest).sort()).toEqual([...clipNames].sort());
    });


    it("has a file with a size above zero for every clip", () => {
        for (const name of clipNames) {
            const size = statSync(join(clipsDir, clipManifest[name].file)).size;
            expect(size, name).toBeGreaterThan(0);
        }
    });


    it("credits every clip in CREDITS.md", () => {
        const credits = readFileSync(join(clipsDir, "CREDITS.md"), "utf8");
        for (const name of clipNames) {
            expect(credits, name).toContain(`${name}.mp3`);
        }
    });


    it("gives every clip a gain above 0 and at most 2", () => {
        for (const name of clipNames) {
            expect(clipManifest[name].gain, name).toBeGreaterThan(0);
            expect(clipManifest[name].gain, name).toBeLessThanOrEqual(2);
        }
    });


    it("clipUrl ends with the clip's file name", () => {
        for (const name of clipNames) {
            expect(clipUrl(name).endsWith(clipManifest[name].file), name).toBe(true);
        }
    });

});
