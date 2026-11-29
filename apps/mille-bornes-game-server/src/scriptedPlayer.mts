import { NoneOption, Option, SomeOption } from "@repo/depot/option";
import { type Result } from "@repo/depot/result";
import { discriminatedResultSchema } from "@repo/depot/schemaUtility";
import { chooseCommand } from "@repo/mille-bornes-core/bot";
import { type PlayerCommand } from "@repo/mille-bornes-core/commands";
import { type GameOptions } from "@repo/mille-bornes-core/gameOptions";
import { type GameId, PlayerId } from "@repo/mille-bornes-core/ids";
import { PlayerName } from "@repo/mille-bornes-core/playerName";
import { type PlayerView } from "@repo/mille-bornes-core/view";
import {
    createTRPCClient, httpBatchLink, httpSubscriptionLink, splitLink, type TRPCClient
} from "@trpc/client";
import { EventSource } from "eventsource";
import { z } from "zod";
import { type AppRouter } from "./router.mjs";
import { type Screen } from "./screens.mjs";


const voidResultSchema = discriminatedResultSchema(z.void(), z.string());
const credentialResultSchema = discriminatedResultSchema(
    z.object({ playerId: z.string(), token: z.string(), name: z.string() }),
    z.string()
);
const defaultTimeoutMs = 10_000;


/** Picks the command a scripted player sends for a view, if any. */
export type Chooser = (view: PlayerView, rand?: () => number) => Option<PlayerCommand>;


/**
 * A "text client": makes the same calls a phone makes, over real HTTP and
 * SSE, with its decisions taken from core's `chooseCommand()`.  For tests.
 */
export interface ScriptedPlayer {
    readonly playerId:      PlayerId;
    readonly name:          PlayerName;
    /** The `Authorization` header value; reuse it with `connectScriptedPlayer()`. */
    readonly authorization: string;
    /** Every screen received, in order. */
    readonly screens:       ReadonlyArray<Screen>;

    /**
     * @param options - The game's options; none leaves the defaults
     * @returns The outcome of `lobby.createGame`, or if that succeeded and
     * options were given, of `pending.setOptions`
     */
    createGame(options?: GameOptions): Promise<Result<void, string>>;

    /**
     * @param gameId - The game to join
     * @returns The outcome of `lobby.join`
     */
    join(gameId: GameId): Promise<Result<void, string>>;

    /** @returns The outcome of `pending.addRobot`. */
    addRobot(): Promise<Result<void, string>>;

    /** @returns The outcome of `pending.start`. */
    start(): Promise<Result<void, string>>;

    /** @returns The outcome of `game.end`. */
    endGame(): Promise<Result<void, string>>;

    /** @returns The outcome of `game.leave`. */
    leave(): Promise<Result<void, string>>;

    /**
     * Waits for the current screen, or a later one, to satisfy `pred`.
     * @param pred - The condition
     * @param timeoutMs - How long to wait (default 10 s)
     * @returns The first such screen; rejects on timeout with the last screen,
     * any subscription error and any refused play in the message
     */
    waitFor(pred: (s: Screen) => boolean, timeoutMs?: number): Promise<Screen>;

    /**
     * From now on, on every Playing screen where this player may act (its
     * turn, a Coup Fourre it holds, an Extension offer it decides), sends
     * the command `choose` picks (default `chooseCommand`), once per distinct
     * view.
     * @param choose - Picks the command for a view; receives the player's
     * `rand`
     */
    autoPlay(choose?: Chooser): void;

    /** Ends the subscription. */
    close(): void;
}


function clientFor(baseUrl: string, authorization: Option<string>): TRPCClient<AppRouter> {
    const url = new URL("trpc", baseUrl).toString();
    const auth = authorization.match((a) => ({ authorization: a }), () => ({}));
    // EventSource cannot set headers, so a subscription sends the credential
    // as a connection parameter.
    const subscriptions = httpSubscriptionLink({
        url,
        // eslint-disable-next-line @typescript-eslint/naming-convention -- tRPC's option name
        EventSource,
        connectionParams: () => auth
    });
    return createTRPCClient<AppRouter>({
        links: [splitLink({
            condition: (op) => op.type === "subscription",
            true:      subscriptions,
            false:     httpBatchLink({ url, headers: () => auth })
        })]
    });
}


/**
 * Signs up a new player and connects it.
 * @param baseUrl - The server, for example `http://127.0.0.1:3000/`
 * @param name - The player's name, or none for a whimsical one
 * @param rand - Breaks ties in `chooseCommand()` (default: its own)
 * @returns The connected player, once its first screen has arrived
 */
export async function createScriptedPlayer(
    baseUrl: string,
    name:    Option<string>,
    rand?:   () => number
): Promise<ScriptedPlayer> {
    const client = clientFor(baseUrl, NoneOption.get());
    const wire = await client.session.create.mutate({ name: name.toNullable(null) });
    const { playerId, token } = credentialResultSchema.parse(wire).throwIfFailed();
    return connectScriptedPlayer(baseUrl, `Bearer ${playerId}.${token}`, rand);
}


/**
 * Connects an existing player, as a phone does after a restart or when it
 * wakes up.
 * @param baseUrl - The server, for example `http://127.0.0.1:3000/`
 * @param authorization - The player's `Authorization` header value
 * @param rand - Breaks ties in `chooseCommand()` (default: its own)
 * @returns The connected player, once its first screen has arrived
 */
export async function connectScriptedPlayer(
    baseUrl:       string,
    authorization: string,
    rand?:         () => number
): Promise<ScriptedPlayer> {
    const client = clientFor(baseUrl, new SomeOption(authorization));
    const me = await client.session.me.query();
    const playerId = PlayerId.tryCreate(me.playerId).throwIfFailed();
    const name = PlayerName.tryCreate(me.name).throwIfFailed();

    const screens: Array<Screen> = [];
    const problems: Array<string> = [];
    const listeners = new Set<() => void>();
    let playing = false;
    let lastPlayed: Option<string> = NoneOption.get();
    let choose: Chooser = chooseCommand;

    const act = (screen: Screen): void => {
        if (!playing || screen.kind !== "Playing") {
            return;
        }
        const key = JSON.stringify(screen.view);
        const repeated = lastPlayed.match((k) => k === key, () => false);
        const cmd = repeated ? NoneOption.get() : choose(screen.view, rand);
        if (cmd.isNone) {
            return;
        }
        const command = cmd.value;
        lastPlayed = new SomeOption(key);
        client.game.play.mutate(command)
        .then((wire) => {
            const played = voidResultSchema.parse(wire);
            if (played.failed) {
                problems.push(`play ${JSON.stringify(command)} refused: ${played.error}`);
            }
        })
        .catch((err: unknown) => { problems.push(`play threw: ${String(err)}`); });
    };

    const subscription = client.watch.subscribe(undefined, {
        onData: (screen) => {
            screens.push(screen);
            act(screen);
            listeners.forEach((l) => { l(); });
        },
        onError: (err) => { problems.push(`watch failed: ${err.message}`); }
    });

    const call = async (p: Promise<unknown>): Promise<Result<void, string>> => {
        return voidResultSchema.parse(await p);
    };

    const waitFor = (
        pred:      (s: Screen) => boolean,
        timeoutMs: number = defaultTimeoutMs
    ): Promise<Screen> => {
        let from = Math.max(0, screens.length - 1);
        return new Promise((resolve, reject) => {
            const check = (): void => {
                const found = Option.fromNullable(screens.slice(from).find(pred));
                from = Math.max(from, screens.length);
                if (found.isSome) {
                    done();
                    resolve(found.value);
                }
            };
            const timer = setTimeout(() => {
                done();
                reject(new Error(
                    `${name} timed out after ${timeoutMs.toString()} ms.  ` +
                    `Last screen: ${JSON.stringify(screens.at(-1) ?? null)}  ` +
                    `Problems: ${JSON.stringify(problems)}`
                ));
            }, timeoutMs);
            const done = (): void => {
                clearTimeout(timer);
                listeners.delete(check);
            };
            listeners.add(check);
            check();
        });
    };

    const createGame = async (options?: GameOptions): Promise<Result<void, string>> => {
        const created = await call(client.lobby.createGame.mutate());
        return created.failed || options === undefined ?
            created :
            call(client.pending.setOptions.mutate({ options }));
    };

    const player: ScriptedPlayer = {
        playerId,
        name,
        authorization,
        screens,
        createGame: async (o) => createGame(o),
        join:       async (gameId) => call(client.lobby.join.mutate({ gameId })),
        addRobot:   async () => call(client.pending.addRobot.mutate()),
        start:      async () => call(client.pending.start.mutate()),
        endGame:    async () => call(client.game.end.mutate()),
        leave:      async () => call(client.game.leave.mutate()),
        waitFor,
        autoPlay:   (chooser = chooseCommand) => {
            choose = chooser;
            playing = true;
            const current = Option.fromNullable(screens.at(-1));
            if (current.isSome) {
                act(current.value);
            }
        },
        close: () => { subscription.unsubscribe(); }
    };

    try {
        await waitFor(() => true);
    }
    catch (err) {
        player.close();
        throw err;
    }
    return player;
}
