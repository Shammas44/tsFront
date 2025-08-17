// sfix-utils.ts

// --- Replicate C constants in JavaScript ---
export const SFIX_MAX_TAG_LEN = 16;
export const SFIX_MAX_VALUE_LEN = 64;
export const SFIX_TAGSNUM = 256; // Max number of tags/pairs

// SFIX_Pair:
//   SFIX_Tag key;     // 4 bytes (int)
//   char value[64];   // 64 bytes
// Total size = 4 + 64 = 68 bytes
export const SFIX_PAIR_SIZE = 4 + SFIX_MAX_VALUE_LEN; // 68 bytes

// SFIX_KeyValue:
//   char tag[SFIX_MAX_TAG_LEN];   // 16 bytes (string representation of tag)
//   char value[SFIX_MAX_VALUE_LEN]; // 64 bytes
// Total size = 16 + 64 = 80 bytes
export const SFIX_KEY_VALUE_SIZE = SFIX_MAX_TAG_LEN + SFIX_MAX_VALUE_LEN; // 80 bytes

// Helper to calculate message size (replicated from C macro)
export const SFIX_MSG_SIZE = (pairsLength: number): number => {
    return ((pairsLength + 3) * (SFIX_MAX_VALUE_LEN + SFIX_MAX_TAG_LEN + 2) + 2);
};

// --- Helper functions for string/char array manipulation ---
// These use Module.stringToUTF8 and Module.UTF8ToString which are provided by Emscripten

/**
 * Writes a JavaScript string to a C char array within the Wasm heap.
 * @param {object} Module - The Emscripten Module object.
 * @param {string} jsString - The JavaScript string to write.
 * @param {number} ptr - The pointer (memory address) in the Wasm heap.
 * @param {number} maxLen - The maximum length of the C char array (including null terminator).
 */
export function writeStringToCCharArray(Module: any, jsString: string, ptr: number, maxLen: number): void {
    const len = Math.min(jsString.length, maxLen - 1);
    Module.stringToUTF8(jsString.substring(0, len), ptr, maxLen);
}

/**
 * Reads a C char array from the Wasm heap into a JavaScript string.
 * @param {object} Module - The Emscripten Module object.
 * @param {number} ptr - The pointer (memory address) in the Wasm heap where the C string starts.
 * @param {number} maxLen - The maximum possible length of the C char array.
 * @returns {string} The JavaScript string.
 */
export function readStringFromCCharArray(Module: any, ptr: number, maxLen: number): string {
    return Module.UTF8ToString(ptr, maxLen);
}

// --- Enum for SFIX_Tag (replicated in JS) ---
export enum SFIX_Tag {
    UNKNOWN = 0,
    ID = 1,
    NAME = 2,
    VALUE = 3,
    STATUS = 4,
    DESCRIPTION = 5,
    // Add more tags as needed for your protocol
}
