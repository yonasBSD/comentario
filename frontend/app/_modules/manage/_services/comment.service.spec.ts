import { TestBed } from '@angular/core/testing';
import { CommentService } from './comment.service';
import { provideMockApiGeneralService, provideMockDomainSelectorService } from '../../../_testing/_mocks';

describe('CommentService', () => {

    let service: CommentService;

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [
                provideMockApiGeneralService(),
                provideMockDomainSelectorService(),
            ],
        });
        service = TestBed.inject(CommentService);
    });

    it('is created', () => {
        expect(service).toBeTruthy();
    });
});
