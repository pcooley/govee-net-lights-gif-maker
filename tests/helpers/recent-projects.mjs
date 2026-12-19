export async function projectAction(page, action) {
  const dialog = page.locator('#recent-projects-dialog');
  if (!await dialog.isVisible()) await page.getByRole('button', { name: 'Recent projects' }).click();
  if (action === 'download' || action === 'legacy') {
    const details = dialog.locator('#project-backups');
    if (await details.getAttribute('open') === null) await details.locator('summary').click();
  } else if (action === 'delete') {
    const summary = dialog.getByText('Manage storage', { exact: true });
    if (await summary.locator('..').getAttribute('open') === null) await summary.click();
  }
  await dialog.locator('[data-project-action="' + action + '"]').click();
}
