import { TestBed } from '@angular/core/testing';
import { PluginMessageService } from './plugin-message.service';
import { provideMockAuthService } from '../../../_utils/_mocks.spec';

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
