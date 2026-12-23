export const readingEvent = "favorite-provider-usage:reading";

// A prompt-region script receives data through the command and the host's refreshed content.
export function mount(root) {
    for (const reading of root.querySelectorAll('input[type="hidden"]')) {
        window.dispatchEvent(new CustomEvent(readingEvent, {
            detail: { filter: reading.name, revision: reading.title, json: reading.value },
        }));
    }
}
