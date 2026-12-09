/** The handler of a control value accessor until the form registers its own. */
export const noop = (): void => undefined;

/** Scrolls the list, and nothing else, just far enough to show the option. */
export function scrollOptionIntoView(listboxId: string, optionId: string): void {
  const listbox = document.getElementById(listboxId);
  const option = document.getElementById(optionId);
  if (!listbox || !option) return;
  if (option.offsetTop < listbox.scrollTop) {
    listbox.scrollTop = option.offsetTop;
  } else if (option.offsetTop + option.offsetHeight > listbox.scrollTop + listbox.clientHeight) {
    listbox.scrollTop = option.offsetTop + option.offsetHeight - listbox.clientHeight;
  }
}
