// src/documents-blob.ts
// Reads a tutor's private documents from Vercel Blob so the bot can attach them to the owner's card.
import { get } from '@vercel/blob';

export async function readPrivateDocument(blobPath: string): Promise<Buffer | null> {
    const token = process.env.BLOB_READ_WRITE_TOKEN;
    if (!token) return null;
    try {
        const result = await get(blobPath, { access: 'private', token });
        if (!result || result.statusCode !== 200 || !result.stream) return null;
        const chunks: Buffer[] = [];
        for await (const chunk of result.stream) chunks.push(Buffer.from(chunk));
        return Buffer.concat(chunks);
    } catch (err) {
        console.error(`Could not read document ${blobPath}:`, err);
        return null;
    }
}
