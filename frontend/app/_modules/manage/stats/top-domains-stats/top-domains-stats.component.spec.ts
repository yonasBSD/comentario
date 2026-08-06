import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TopDomainsStatsComponent } from './top-domains-stats.component';

describe('TopDomainsStatsComponent', () => {

    let component: TopDomainsStatsComponent;
    let fixture: ComponentFixture<TopDomainsStatsComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [TopDomainsStatsComponent],
        })
            .compileComponents();

        fixture = TestBed.createComponent(TopDomainsStatsComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});
