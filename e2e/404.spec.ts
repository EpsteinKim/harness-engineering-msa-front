import { test, expect } from '@playwright/test';

test('존재하지 않는 경로는 404 페이지를 표시한다', async ({ page }) => {
    await page.goto('/this-path-does-not-exist');
    await expect(page.getByText('페이지를 찾을 수 없습니다')).toBeVisible();
    await expect(page.getByRole('link', { name: '공연 목록으로 돌아가기' })).toHaveAttribute('href', '/');
});
