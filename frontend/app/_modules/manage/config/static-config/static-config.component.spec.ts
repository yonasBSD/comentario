import { ComponentFixture, TestBed } from '@angular/core/testing';
import { StaticConfigComponent } from './static-config.component';
import { provideMockConfigService } from '../../../../_utils/_mocks.spec';
import { provideLanguage } from '../../../../../environments/languages';

describe('StaticConfigComponent', () => {

    let component: StaticConfigComponent;
    let fixture: ComponentFixture<StaticConfigComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [StaticConfigComponent],
                providers: [
                    provideMockConfigService(),
                    provideLanguage(),
                ],
            })
            .compileComponents();
        fixture = TestBed.createComponent(StaticConfigComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});
