import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FooterComponent } from './footer.component';
import { provideMockActivatedRoute, provideMockConfigService, provideMockDocsService, provideMockPluginService, provideMockPrincipalService } from '../_utils/_mocks.spec';

describe('FooterComponent', () => {

    let component: FooterComponent;
    let fixture: ComponentFixture<FooterComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [FooterComponent],
                providers: [
                    provideMockDocsService(),
                    provideMockPluginService(),
                    provideMockPrincipalService(),
                    provideMockConfigService(),
                    provideMockActivatedRoute(),
                ],
            })
            .compileComponents();

        fixture = TestBed.createComponent(FooterComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});
