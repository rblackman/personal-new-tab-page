// Kept free of imports so `node --test` can run it directly.

/** Pressing this anywhere on the new tab page, outside a text field, puts the cursor in the search box. */
export const searchShortcutKey = "/";

export interface ShortcutPress {
	key: string;
	altKey: boolean;
	ctrlKey: boolean;
	metaKey: boolean;
	/** The page or another handler already used the key. */
	defaultPrevented: boolean;
	/** Focus is in something that takes typing: a field, a text area, a select or editable text. */
	typing: boolean;
	/** A modal dialog is open, so the search box behind it can't take focus. */
	dialogOpen: boolean;
}

/**
 * Whether a key press should focus the search box. A plain "/" only, so typing a slash in a field,
 * or a browser shortcut that uses one, keeps working as before.
 */
export function isSearchShortcut(press: ShortcutPress): boolean {
	return (
		press.key === searchShortcutKey &&
		!press.altKey &&
		!press.ctrlKey &&
		!press.metaKey &&
		!press.defaultPrevented &&
		!press.typing &&
		!press.dialogOpen
	);
}

/** Whether an element takes typing, so a "/" pressed there is text, not the shortcut. */
export function takesTyping(element: Element | null): boolean {
	if (element === null) {
		return false;
	}
	if (element instanceof HTMLElement && element.isContentEditable) {
		return true;
	}
	return element.matches("input, textarea, select");
}
