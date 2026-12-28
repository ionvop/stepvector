import {
    EaseId,
    FIELD_LANE,
    Lane,
    Note,
    ParseResult,
    ParsedChart,
    PropertyName,
    TransformEvent
} from './types';

interface CharToken {
    ch: string;
    offset: number;
    line: number;
    column: number;
}

class ParseError extends Error {
    constructor (
        message: string,
        public readonly token: CharToken,
        public readonly command = ''
    )
    {
        super(message);
        this.name = 'ParseError';
    }
}

const NUMBER_PATTERN = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;
const INTEGER_PATTERN = /^[+-]?\d+$/;
const PROPERTY_KINDS = new Set(['x', 'y', 'a', 's', 'v', 'z']);

const tokenize = (code: string): CharToken[] => {
    const tokens: CharToken[] = [];
    let line = 1;
    let column = 1;

    for (let i = 0; i < code.length; i++)
    {
        const ch = code[i];

        if (ch === '\r')
        {
            if (code[i + 1] === '\n')
            {
                i++;
            }
            line++;
            column = 1;
            continue;
        }

        if (ch === '\n')
        {
            line++;
            column = 1;
            continue;
        }

        if (/\s/.test(ch))
        {
            column++;
            continue;
        }

        tokens.push({ ch, offset: i, line, column });
        column++;
    }

    return tokens;
};

const splitSteps = (tokens: CharToken[]): CharToken[][] => {
    const steps: CharToken[][] = [];
    let current: CharToken[] = [];

    for (const token of tokens)
    {
        if (token.ch === ',')
        {
            steps.push(current);
            current = [];
        }
        else
        {
            current.push(token);
        }
    }

    // A trailing comma terminates the last step; it must not create an extra one.
    if (current.length > 0)
    {
        steps.push(current);
    }

    return steps;
};

const splitCommands = (step: CharToken[]): CharToken[][] => {
    const commands: CharToken[][] = [];
    let current: CharToken[] = [];

    for (const token of step)
    {
        if (token.ch === '/')
        {
            if (current.length > 0)
            {
                commands.push(current);
            }
            current = [];
        }
        else
        {
            current.push(token);
        }
    }

    if (current.length > 0)
    {
        commands.push(current);
    }

    return commands;
};

const parseNumber = (text: string, token: CharToken, what: string): number => {
    if (text.length === 0)
    {
        throw new ParseError(`Missing ${what}`, token);
    }

    if (!NUMBER_PATTERN.test(text))
    {
        throw new ParseError(`Invalid ${what}: "${text}"`, token);
    }

    const value = Number(text);
    if (!Number.isFinite(value))
    {
        throw new ParseError(`Invalid ${what}: "${text}"`, token);
    }

    return value;
};

const parseInteger = (text: string, token: CharToken, what: string): number => {
    if (text.length === 0)
    {
        throw new ParseError(`Missing ${what}`, token);
    }

    if (!INTEGER_PATTERN.test(text))
    {
        throw new ParseError(`Invalid ${what}: "${text}"`, token);
    }

    const value = Number(text);
    if (!Number.isSafeInteger(value))
    {
        throw new ParseError(`Invalid ${what}: "${text}"`, token);
    }

    return value;
};

const parseLane = (text: string, token: CharToken, allowField: boolean): Lane => {
    if (allowField && text === '-1')
    {
        return FIELD_LANE;
    }

    if (text.length === 1 && text >= '0' && text <= '9')
    {
        return (text === '0' ? 10 : Number(text)) as Lane;
    }

    throw new ParseError(`Invalid lane: "${text}"`, token);
};

interface ParserState {
    bpm: number;
    div: number;
    time: number;
    lane: Lane;
}

const parseCommand = (
    cmd: CharToken[],
    state: ParserState,
    notes: Note[],
    events: TransformEvent[]
): void => {
    const text = cmd.map((token) => token.ch).join('');
    const first = cmd[0];
    const kind = first.ch;
    const args = text.slice(1);

    try
    {
        if (kind >= '0' && kind <= '9')
        {
            const parts = text.split(':');
            if (parts.length > 2)
            {
                throw new ParseError(`Too many fields in note: "${text}"`, first);
            }

            const lane = parseLane(parts[0], first, false);
            const lengthBeats = parts.length > 1
                ? parseNumber(parts[1], first, 'note length')
                : 0;

            if (lengthBeats < 0)
            {
                throw new ParseError('Note length must be >= 0', first);
            }

            notes.push({
                time: state.time,
                lane,
                length: (60 / state.bpm) * lengthBeats
            });
            return;
        }

        if (kind === 'b')
        {
            const bpm = parseNumber(args, first, 'bpm');
            if (bpm <= 0)
            {
                throw new ParseError('bpm must be > 0', first);
            }
            state.bpm = bpm;
            return;
        }

        if (kind === 'd')
        {
            const div = parseInteger(args, first, 'divisor');
            if (div < 1)
            {
                throw new ParseError('div must be >= 1', first);
            }
            state.div = div;
            return;
        }

        if (kind === 'o')
        {
            state.time += parseNumber(args, first, 'offset');
            return;
        }

        if (kind === 'l')
        {
            state.lane = parseLane(args, first, true);
            return;
        }

        if (PROPERTY_KINDS.has(kind))
        {
            const parts = args.split(':');
            if (parts.length > 3)
            {
                throw new ParseError(`Too many fields in event: "${text}"`, first);
            }

            const target = parseNumber(parts[0], first, 'event target');
            let lengthBeats = 0;
            let ease: EaseId = 0;

            if (parts.length >= 2)
            {
                if (parts[1].length === 0)
                {
                    throw new ParseError(`Missing event length: "${text}"`, first);
                }
                lengthBeats = parseNumber(parts[1], first, 'event length');
                if (lengthBeats < 0)
                {
                    throw new ParseError('Event length must be >= 0', first);
                }
            }

            if (parts.length === 3)
            {
                const easeValue = parseInteger(parts[2], first, 'ease');
                if (easeValue < 0 || easeValue > 3)
                {
                    throw new ParseError('ease must be between 0 and 3', first);
                }
                ease = easeValue as EaseId;
            }

            events.push({
                type: kind as PropertyName,
                time: state.time,
                lane: state.lane,
                target,
                length: (60 / state.bpm) * lengthBeats,
                ease
            });
            return;
        }

        throw new ParseError(`Unknown command: "${text}"`, first);
    }
    catch (error)
    {
        if (error instanceof ParseError)
        {
            throw new ParseError(error.message, error.token, text);
        }
        throw error;
    }
};

const stableSortByTime = <T extends { time: number }>(items: T[]): T[] => items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => (a.item.time - b.item.time) || (a.index - b.index))
    .map(({ item }) => item);

export const parseNotation = (code: string): ParseResult => {
    try
    {
        const tokens = tokenize(code);
        const steps = splitSteps(tokens);
        const notes: Note[] = [];
        const events: TransformEvent[] = [];
        const state: ParserState = {
            bpm: 120,
            div: 4,
            time: 0,
            lane: FIELD_LANE
        };

        for (const step of steps)
        {
            state.lane = FIELD_LANE;

            for (const command of splitCommands(step))
            {
                parseCommand(command, state, notes, events);
            }

            state.time += 240 / state.bpm / state.div;
        }

        const sortedNotes = stableSortByTime(notes);
        const sortedEvents = stableSortByTime(events);

        let duration = state.time;
        for (const note of sortedNotes)
        {
            duration = Math.max(duration, note.time + note.length);
        }
        for (const event of sortedEvents)
        {
            duration = Math.max(duration, event.time + event.length);
        }

        const chart: ParsedChart = {
            notes: sortedNotes,
            events: sortedEvents,
            duration
        };

        return { ok: true, chart };
    }
    catch (error)
    {
        if (error instanceof ParseError)
        {
            return {
                ok: false,
                diagnostic: {
                    message: error.message,
                    line: error.token.line,
                    column: error.token.column,
                    command: error.command,
                    offset: error.token.offset
                }
            };
        }
        throw error;
    }
};
