import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ActLabComponent } from './actlab.component';

describe('ActLabComponent', () => {
  let component: ActLabComponent;
  let fixture: ComponentFixture<ActLabComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ActLabComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(ActLabComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
