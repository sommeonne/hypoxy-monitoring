import { expect, type Locator, type Page } from '@playwright/test';
import { CatalogList } from './components/CatalogList';
import { ConfirmDialog } from './components/ConfirmDialog';

export type SettingsSection = 'specializations' | 'groups';

/** Administrator: the lists that doctors and patients pick from, one sub-tab per list. */
export class SettingsPage {
  static readonly path = '/admin/settings';

  readonly heading: Locator;
  readonly specializationsTab: Locator;
  readonly groupsTab: Locator;
  readonly specializations: CatalogList;
  readonly groups: CatalogList;
  readonly confirmDialog: ConfirmDialog;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { name: 'Settings', level: 1 });
    this.specializationsTab = page.getByRole('tab', { name: 'Specializations' });
    this.groupsTab = page.getByRole('tab', { name: 'Patient groups' });
    this.specializations = new CatalogList(
      page.getByRole('tabpanel', { name: 'Specializations' }),
      'specialization',
    );
    this.groups = new CatalogList(page.getByRole('tabpanel', { name: 'Patient groups' }), 'group');
    this.confirmDialog = new ConfirmDialog(page);
  }

  /** Opens a sub-tab by its address. Without a section the page chooses the first list. */
  async open(section?: SettingsSection | (string & {})): Promise<void> {
    await this.page.goto(section ? `${SettingsPage.path}/${section}` : SettingsPage.path);
  }

  /** Checks the address. Without a section: the bare settings address. */
  async expectLoaded(section?: SettingsSection): Promise<void> {
    await expect(this.page).toHaveURL(
      section ? `${SettingsPage.path}/${section}` : SettingsPage.path,
    );
    await expect(this.heading).toBeVisible();
  }
}
