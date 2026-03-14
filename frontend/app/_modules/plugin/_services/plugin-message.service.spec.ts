import { TestBed } from '@angular/core/testing';
import { PluginMessageService } from './plugin-message.service';
import { provideMockAuthService } from '../../../_testing/_mocks';

describe('PluginMessageService', () => {

    let service: PluginMessageService;

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [
                provideMockAuthService(),
            ],
        });
        service = TestBed.inject(PluginMessageService);
    });

    it('is created', () => {
        expect(service).toBeTruthy();
    });
});
