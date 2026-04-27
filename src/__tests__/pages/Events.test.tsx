import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Events from '../../pages/Events';

vi.mock('../../api/api', () => ({
    eventsApi: {
        list: vi.fn(),
    },
}));

import { eventsApi } from '../../api/api';
const mockList = vi.mocked(eventsApi.list);

function renderEvents() {
    return render(
        <MemoryRouter>
            <Events />
        </MemoryRouter>,
    );
}

beforeEach(() => {
    mockList.mockReset();
});

describe('Events', () => {
    it('로딩 중 상태를 표시한다', () => {
        mockList.mockReturnValue(new Promise(() => {})); // never resolves
        renderEvents();
        expect(screen.getByText('불러오는 중...')).toBeInTheDocument();
    });

    it('이벤트 카드를 렌더한다', async () => {
        mockList.mockResolvedValueOnce([
            {
                id: 1,
                name: '봄 콘서트',
                eventTime: '2026-05-01T18:00:00',
                status: 'OPEN' as const,
                ticketOpenTime: '2026-04-20T10:00:00',
                ticketCloseTime: '2026-04-30T23:59:59',
                seatSelectionType: 'SEAT_PICK' as const,
                remainingSeats: 120,
            },
        ]);

        renderEvents();

        await waitFor(() => {
            expect(screen.getByText('봄 콘서트')).toBeInTheDocument();
        });
        expect(screen.getByText('진행 중인 공연')).toBeInTheDocument();
    });

    it('빈 목록일 때 안내 메시지를 표시한다', async () => {
        mockList.mockResolvedValueOnce([]);
        renderEvents();

        await waitFor(() => {
            expect(screen.getByText('예매 가능한 공연이 없습니다.')).toBeInTheDocument();
        });
    });

    it('에러 발생 시 에러 메시지를 표시한다', async () => {
        mockList.mockRejectedValueOnce(new Error('서버 오류'));
        renderEvents();

        await waitFor(() => {
            expect(screen.getByText('이벤트 목록을 불러오지 못했습니다')).toBeInTheDocument();
        });
    });

    it('잔여석 10 이하이면 마감 임박 뱃지를 표시한다', async () => {
        mockList.mockResolvedValueOnce([
            {
                id: 2,
                name: '여름 페스티벌',
                eventTime: '2026-07-15T19:00:00',
                status: 'OPEN' as const,
                ticketOpenTime: null,
                ticketCloseTime: null,
                seatSelectionType: 'SECTION_SELECT' as const,
                remainingSeats: 5,
            },
        ]);

        renderEvents();

        await waitFor(() => {
            expect(screen.getByText('마감 임박')).toBeInTheDocument();
        });
    });
});
