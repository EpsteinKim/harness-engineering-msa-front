import { describe, it, expect } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import NotFound from '../../pages/NotFound';

function renderNotFound() {
    cleanup();
    return render(
        <MemoryRouter>
            <NotFound />
        </MemoryRouter>,
    );
}

describe('NotFound', () => {
    it('한글 안내 메시지를 렌더한다', () => {
        renderNotFound();
        expect(screen.getByText('페이지를 찾을 수 없습니다')).toBeInTheDocument();
        expect(screen.getByText('요청하신 경로가 존재하지 않습니다. 주소를 확인해 주세요.')).toBeInTheDocument();
    });

    it('홈 링크를 포함한다', () => {
        renderNotFound();
        const link = screen.getByRole('link', { name: '공연 목록으로 돌아가기' });
        expect(link).toHaveAttribute('href', '/');
    });
});
