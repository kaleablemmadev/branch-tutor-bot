// Tutor registration rules shared by the Telegram bot and the web app.
// The web app keeps a copy in src/lib/tutor-rules.ts. Change both together; the app's test checks they match.

export const MAX_SUBJECTS = 12;
export const MAX_SUBJECT_LENGTH = 60;

// Monthly minimum salaries a tutor can choose (ETB). null in the bot means "any".
export const SALARY_VALUES = [2000, 2500, 3000, 3500, 4000, 4500, 5000, 5500, 6000] as const;

export function parseTutorSubjects(input: string): string[] {
    const values = input
        .split(/[,;\n]/)
        .map((value) => value.trim().replace(/\s+/g, ' '))
        .filter(Boolean);

    const unique = new Map<string, string>();
    for (const value of values) {
        const key = value.toLocaleLowerCase();
        if (!unique.has(key)) unique.set(key, value);
    }
    return [...unique.values()];
}
