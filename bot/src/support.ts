// src/support.ts
// Answers common questions in the bot. Replies are fixed text (no AI, no personal data).
import { Bot } from 'grammy';

const FAQ: { match: RegExp; answer: string }[] = [
    {
        match: /apply|applied|application/i,
        answer: 'Tap "I applied" on an offer to send your profile to the agency. Your phone number is shared only after the agency accepts you.',
    },
    {
        match: /alert|notif|not getting|no offers/i,
        answer: 'Offer alerts follow your sub-city and grades. Check /settings for alerts and quiet hours. Offers are only sent when they match.',
    },
    {
        match: /quiet/i,
        answer: 'Quiet hours pause alerts for the hours you set in /settings. Offers still wait for you in the app.',
    },
    {
        match: /sefer|too far/i,
        answer: 'Tap "Too far" on an offer to stop seeing offers from that sefer. You can change your sefer in /settings.',
    },
    {
        match: /delete|leave|reset/i,
        answer: 'Use /leave to remove your account. Business and parent accounts follow the same steps in the app.',
    },
];


export function registerSupportHandlers(bot: Bot) {
    bot.command('support', async (ctx) => {
        const list = FAQ.map((f) => '• ' + f.answer).join('\n\n');
        return ctx.reply(`Common questions:\n\n${list}`);
    });

}
