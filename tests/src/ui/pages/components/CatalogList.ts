import type { Locator } from '@playwright/test';

/**
 * One list on the Settings page (specializations or patient groups): a field with an Add
 * button and the items, each with a Delete button. The root is the list's tab panel.
 */
export class CatalogList {
  readonly input: Locator;
  readonly addButton: Locator;
  readonly items: Locator;

  /** `itemLabel` is the word the page uses for one item: `specialization` or `group`. */
  constructor(
    private readonly root: Locator,
    itemLabel: string,
  ) {
    this.input = root.getByLabel(`New ${itemLabel}`);
    this.addButton = root.getByRole('button', { name: `Add ${itemLabel}` });
    this.items = root.getByRole('listitem');
  }

  /** The row of one item, by its exact text: `Sports medicine`, `Group 2`. */
  item(label: string): Locator {
    // The Delete button carries the item's exact text, so `Group 1` does not match `Group 12`.
    return this.items.filter({ has: this.deleteButton(label) });
  }

  private deleteButton(label: string): Locator {
    return this.root.page().getByRole('button', { name: `Delete ${label}`, exact: true });
  }

  async add(value: string): Promise<void> {
    await this.input.fill(value);
    await this.addButton.click();
  }

  /** Opens the confirmation dialog for one item. */
  async requestDelete(label: string): Promise<void> {
    await this.item(label).getByRole('button').click();
  }
}
