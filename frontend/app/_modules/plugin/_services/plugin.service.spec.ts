import { TestBed } from '@angular/core/testing';
import { PluginService } from './plugin.service';
import { LANGUAGE } from '../../../../environments/languages';
import { provideMockConfigService, provideMockPluginMessageService } from '../../../_utils/_mocks.spec';

describe('PluginService', () => {

    let service: PluginService;

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers:[
                {provide: LANGUAGE, useValue: {}},
                provideMockConfigService(),
                provideMockPluginMessageService(),
            ],
        });
        service = TestBed.inject(PluginService);
    });

    it('is created', () => {
        expect(service).toBeTruthy();
    });
});
