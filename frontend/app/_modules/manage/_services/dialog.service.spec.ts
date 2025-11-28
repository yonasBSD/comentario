import { TestBed } from '@angular/core/testing';
import { DialogService } from './dialog.service';
import { provideMockNgbModal } from '../../../_utils/_mocks.spec';

describe('DialogService', () => {
    let service: DialogService;

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [
                provideMockNgbModal(),
            ],
        });
        service = TestBed.inject(DialogService);
    });

    it('is created', () => {
        expect(service).toBeTruthy();
    });
});
