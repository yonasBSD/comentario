import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DomainRssLinkComponent } from './domain-rss-link.component';
import { provideMockConfigService, provideMockDomainSelectorService } from '../../../../_utils/_mocks.spec';

describe('DomainRssLinkComponent', () => {

    let component: DomainRssLinkComponent;
    let fixture: ComponentFixture<DomainRssLinkComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [DomainRssLinkComponent],
                providers: [
                    provideMockConfigService(),
                    provideMockDomainSelectorService(),
                ],
            })
            .compileComponents();

        fixture = TestBed.createComponent(DomainRssLinkComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});
